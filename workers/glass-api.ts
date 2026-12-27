import { z } from "zod";
import { isStyle } from "../app/modules/welcome/poem/looks";
import { apiError, HttpError, json, methodNotAllowed } from "./lib/http";
import { picture, readBounded } from "./glass-pixels";
import { icon, styleGlass } from "./glass-ai";
import { externalId, sections, type Entry, type Position } from "../app/modules/welcome/poem/share";

const utf = new TextEncoder();
const hex = (data: ArrayBuffer) =>
  Array.from(new Uint8Array(data), (v) => v.toString(16).padStart(2, "0")).join("");
function fail(status: number, code: string, message: string): never {
  throw new HttpError(status, code, message);
}
function tooMany(): never {
  fail(429, "SLOW_DOWN", "操作太频繁，请稍后再试。");
}
function localSite(env: CloudflareEnv, url: URL) {
  return env.APP_ENV === "development" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
}
export function address(request: Request, env: CloudflareEnv) {
  const url = new URL(request.url);
  // The loopback emulator represents one network, including private windows.
  if (localSite(env, url)) return "127.0.0.1";
  const ip = request.headers.get("CF-Connecting-IP") || "";
  if (z.ipv4().safeParse(ip).success) return ip;
  if (z.ipv6().safeParse(ip).success && !ip.includes("%")) {
    const normalized = new URL("http://[" + ip + "]/").hostname.slice(1, -1);
    const mapped = /^::ffff:([0-9a-f]+):([0-9a-f]+)$/.exec(normalized);
    if (mapped)
      return mapped
        .slice(1)
        .flatMap((v) => [parseInt(v, 16) >> 8, parseInt(v, 16) & 255])
        .join(".");
    return normalized;
  }
  fail(403, "ADDRESS", "无法识别访客网络。");
}
async function identity(env: CloudflareEnv, ip: string) {
  const secret = env.GLASS_VOTE_SECRET || env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 24) fail(503, "CONFIG", "作品墙暂未开放。");
  const key = await crypto.subtle.importKey(
    "raw",
    utf.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return async (scope: string) =>
    hex(await crypto.subtle.sign("HMAC", key, utf.encode("cmi/glass/v1/" + scope + "/" + ip)));
}
function field(v: unknown, max: number, required = false) {
  if (v === undefined || v === null) v = "";
  if (typeof v !== "string") fail(400, "TEXT", "请使用纯文字。");
  const t = v.trim().normalize("NFC");
  if (
    (required && !t) ||
    [...t].length > max ||
    /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(t.replace(/[\n\r\t]/g, ""))
  )
    fail(400, "TEXT", "请检查文字内容和长度。");
  return t;
}
function parse(raw: string): Record<string, unknown> {
  try {
    const result = JSON.parse(raw);
    if (result && typeof result === "object" && !Array.isArray(result)) return result;
  } catch {
    /* report below */
  }
  fail(400, "INPUT", "请求格式无效。");
}

// The edge counters absorb bursts. These storage-backed budgets cap sustained
// traffic across locations and simultaneous isolates, including model costs.
async function budget(
  db: D1Database,
  actor: string,
  scope: string,
  perMinute: number,
  daily: number,
  total: number,
) {
  const now = Math.floor(Date.now() / 1000);
  const specs: [[string, number, number], [string, number, number], [string, number, number]] = [
    [actor + ":m", 60, perMinute],
    [actor + ":d", 86400, daily],
    ["all", 86400, total],
  ];
  for (const [key, period, limit] of specs) {
    const row = await db
      .prepare(
        `INSERT INTO glass_quotas(bucket,expires,used) VALUES(?,?,1)
      ON CONFLICT(bucket) DO UPDATE SET used=CASE WHEN expires<=? THEN 1 ELSE used+1 END,
        expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END
      WHERE expires<=? OR used<? RETURNING used`,
      )
      .bind(scope + ":" + key, now + period, now, now, now, limit)
      .first();
    if (!row && period === 86400) fail(429, "DAY_LIMIT", "今天的使用次数已达上限，请明天再试。");
    if (!row) tooMany();
  }
  await db
    .prepare(
      "DELETE FROM glass_quotas WHERE bucket IN (SELECT bucket FROM glass_quotas WHERE expires<? LIMIT 16)",
    )
    .bind(now)
    .run();
}
type Info = { name: string; note: string; slot: string; kind: "ai" | "prop" | "work" };
// MEDIA also serves public photos. Never make the storage path inferable
// from a published ID. The creator token stays in D1 even on key rotation.
async function mediaKey(actor: string, id: string) {
  return "glass/v1/" + hex(await crypto.subtle.digest("SHA-256", utf.encode(actor + ":" + id)));
}
async function record(env: CloudflareEnv, actor: string, info: Info, image: ArrayBuffer) {
  const prints = hex(await crypto.subtle.digest("SHA-256", image));
  const fingerprint = hex(await crypto.subtle.digest("SHA-256", utf.encode(prints + JSON.stringify(info))));
  const db = env.DB;
  const lookup = () =>
    db
      .prepare("SELECT id,status FROM glass_items WHERE creator=? AND kind=? AND fingerprint=?")
      .bind(actor, info.kind, fingerprint)
      .first<{ id: string; status: string }>();
  const old = await lookup();
  if (old?.status === "public") return old.id;
  if (old) fail(409, "HIDDEN", "这项内容已下架。");
  const id = crypto.randomUUID();
  const key = await mediaKey(actor, id);
  await env.MEDIA.put(key, image, {
    httpMetadata: { contentType: info.kind === "ai" ? "image/svg+xml" : "image/png" },
  });
  try {
    await db
      .prepare(
        "INSERT INTO glass_items(id,kind,name,note,slot,creator,fingerprint,created) VALUES(?,?,?,?,?,?,?,?)",
      )
      .bind(id, info.kind, info.name, info.note, info.slot, actor, fingerprint, Date.now())
      .run();
    return id;
  } catch {
    await env.MEDIA.delete(key);
    const found = await lookup();
    if (found?.status === "public") return found.id;
    fail(409, "CONFLICT", "素材刚刚更新，请刷新查看。");
  }
}
async function media(env: CloudflareEnv, id: string, request: Request) {
  const cache = typeof caches === "undefined" ? undefined : await caches.open("glass-images-v1");
  const key = new URL(request.url);
  key.search = "";
  const hit = await cache?.match(key.href);
  if (hit) return hit;
  const row = await env.DB.prepare("SELECT kind,creator FROM glass_items WHERE id=? AND status='public'")
    .bind(id)
    .first<{ kind: string; creator: string }>();
  const object =
    row &&
    ((await env.MEDIA.get(await mediaKey(row.creator, id))) ??
      (localSite(env, key) ? await env.MEDIA.get("glass/v1/" + id) : null));
  if (!row || !object) fail(404, "NOT_FOUND", "找不到图片。");
  const response = new Response(object.body, {
    headers: {
      "Content-Type": row.kind === "ai" ? "image/svg+xml" : "image/png",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "public, max-age=180",
      ETag: object.httpEtag,
    },
  });
  if (cache) await cache.put(key.href, response.clone()).catch(() => {});
  return response;
}

async function handle(req: Request, env: CloudflareEnv) {
  const url = new URL(req.url);
  const path = url.pathname.slice("/api/glass/".length);
  const [part, id, extra, ...tail] = path.split("/");
  if (tail.length || url.search.length > 96 || !["works", "image", "props", "style"].includes(part))
    return apiError(404, "PATH", "页面不存在。");
  const img = part === "image" && externalId.test(id) && extra === undefined;
  const vote = part === "works" && externalId.test(id) && extra === "up";
  if ((part === "image" && !img) || (!img && !vote && id !== undefined))
    return apiError(404, "PATH", "页面不存在。");
  const post = req.method === "POST";
  const allowed = img ? ["GET"] : vote || part === "style" ? ["POST"] : ["GET", "POST"];
  if (!allowed.includes(req.method)) return methodNotAllowed(allowed);
  if (
    post &&
    (req.headers.get("Origin") !== url.origin ||
      req.headers.get("X-Glass") !== "1" ||
      req.headers.get("Sec-Fetch-Site") === "cross-site")
  )
    fail(403, "ORIGIN", "请从官网页面操作。");
  const ip = address(req, env);
  if (!(await env.GLASS_TRAFFIC.limit({ key: "glass" })).success) tooMany();
  const limiter = post ? (part === "style" ? env.GLASS_STYLE : env.GLASS_CHANGE) : env.GLASS_READ;
  if (!(await limiter.limit({ key: ip })).success) tooMany();
  if (img) return media(env, id, req);
  const tag = await identity(env, ip);
  const db = env.DB;
  if (!post) {
    const cursor = url.searchParams.get("before");
    if (cursor !== null && !/^[1-9]\d{0,14}$/.test(cursor)) fail(400, "CURSOR", "无效页码。");
    const before = cursor ? Number(cursor) : Number.MAX_SAFE_INTEGER;
    const work = part === "works",
      limit = work ? 12 : 24;
    const query = work
      ? db
          .prepare(
            `SELECT seq,id,name,note,created,votes,
      EXISTS(SELECT 1 FROM glass_upvotes v WHERE v.work=i.id AND v.voter=?) AS voted
      FROM glass_items i WHERE status='public' AND kind='work' AND seq<? ORDER BY seq DESC LIMIT ?`,
          )
          .bind(await tag("vote"), before, limit + 1)
      : db
          .prepare(
            "SELECT seq,id,name,slot,kind FROM glass_items WHERE status='public' AND kind<>'work' AND seq<? ORDER BY seq DESC LIMIT ?",
          )
          .bind(before, limit + 1);
    const data = await query.all<{ seq: number; voted?: number }>();
    const rows = data.results.slice(0, limit);
    return json({
      items: rows.map((r) => (work ? { ...r, voted: !!r.voted } : r)),
      next: data.results.length > limit ? rows.at(-1)?.seq : null,
    });
  }
  const actor = await tag("creator");
  if (vote) {
    await readBounded(req.body, 0);
    await budget(db, actor, "up", 18, 160, 20000);
    const voter = await tag("vote");
    const result = await db.batch<{ votes: number }>([
      db
        .prepare(
          `INSERT OR IGNORE INTO glass_upvotes(work,voter)
        SELECT id,? FROM glass_items WHERE id=? AND status='public' AND kind='work'`,
        )
        .bind(voter, id),
      db.prepare("SELECT votes FROM glass_items WHERE id=? AND kind='work' AND status='public'").bind(id),
    ]);
    const row = result[1].results[0];
    if (!row) fail(404, "NOT_FOUND", "作品已经下架。");
    return json({ votes: row.votes, voted: true, added: result[0].meta.changes > 0 });
  }
  if (part === "style") {
    const payload = parse(new TextDecoder().decode(await readBounded(req.body, 2500)));
    const prompt = field(payload.prompt, 400, true);
    const theme = payload.style;
    if (theme !== undefined && !isStyle(theme)) fail(400, "STYLE", "请选择支持的画风。");
    const local = localSite(env, url);
    const cfg = { local, key: env.GLASS_OPENAI_API_KEY };
    await budget(db, actor, "style", 3, 12, 120);
    const { results } = await db
      .prepare(
        "SELECT id,name,slot,kind FROM glass_items WHERE kind<>'work' AND status='public' ORDER BY seq DESC LIMIT 72",
      )
      .all<Entry>();
    const styled = await styleGlass(
      cfg,
      prompt,
      results,
      async (name, slot, symbol) => {
        const find = () =>
          db
            .prepare(
              "SELECT id,name,slot,kind FROM glass_items WHERE name=? AND slot=? AND kind<>'work' AND status='public' ORDER BY seq DESC LIMIT 1",
            )
            .bind(name, slot)
            .first<Entry>();
        const found = await find();
        if (found) return found;
        await budget(db, actor, "generate", 5, 12, 90);
        const bytes = utf.encode(await icon(cfg, name, slot, symbol));
        try {
          const id = await record(env, actor, { kind: "ai", name, note: "", slot }, bytes.buffer);
          return { id, name, kind: "ai", slot };
        } catch (err) {
          const saved = await find();
          if (saved) return saved;
          throw err;
        }
      },
      theme,
    );
    return json(styled);
  }
  const raw = req.headers.get("x-glass-meta") ?? "";
  if (raw.length > 3200) fail(413, "META", "文字太长。");
  let decoded = "";
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    fail(400, "META", "输入无效。");
  }
  const meta = parse(decoded);
  const work = part === "works";
  const name = field(meta.name, 22, !work);
  const note = work ? field(meta.note, 140) : "";
  const slot = work ? "" : (field(meta.slot, 10, true) as Position);
  if (!work && !Object.hasOwn(sections, slot)) fail(400, "SLOT", "请选择素材位置。");
  await budget(db, actor, part, 4, 24, work ? 600 : 260);
  const image = await picture(req, work);
  const item = await record(env, actor, { kind: work ? "work" : "prop", name, note, slot }, image);
  return json({ id: item, name, note, slot, kind: work ? "work" : "prop" }, { status: 201 });
}
export async function glassApi(request: Request, env: CloudflareEnv) {
  try {
    return await handle(request, env);
  } catch (e) {
    if (e instanceof HttpError) {
      const r = apiError(e.status, e.code, e.message);
      if (e.code === "SLOW_DOWN") r.headers.set("Retry-After", "60");
      return r;
    }
    console.warn(
      JSON.stringify({ event: "glass_request_failed", kind: e instanceof Error ? e.name : "unknown" }),
    );
    return apiError(503, "BUSY", "暂时无法访问，请稍后再试。");
  }
}
