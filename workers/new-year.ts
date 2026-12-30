import { z } from "zod";
import { finish, night, service } from "../app/modules/new-year/live-model";
import { actorKey } from "../app/modules/places/store.server";
import { apiError, HttpError, isHttpError, json, methodNotAllowed } from "./lib/http";
import { requireEventAdmin, requireSameOrigin, sha256 } from "./integration-auth";
import { readBounded } from "./glass-pixels";
import { inspectImage } from "./event-media";

const limit = 1000000;
const collectionLimit = 3000000;
const collectionKind = z.enum(["memory", "logo"]);
async function servePicture(env: CloudflareEnv, key: string) {
  const file = await env.EVENT_MEDIA.get(key);
  if (!file) fail(404, "照片已撤下。");
  return new Response(file.body, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
function photoMeta(req: Request): unknown {
  try {
    return JSON.parse(decodeURIComponent(req.headers.get("X-NYE-Meta") || "")) as unknown;
  } catch {
    fail(400, "请检查图片信息。");
  }
}
const text = (n: number) =>
  z
    .string()
    .trim()
    .normalize()
    .max(n)
    .refine((v) => !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(v));
const required = (n: number) => text(n).refine((v) => !!v.replace(/[\s\p{Cf}]/gu, ""));
const author = text(24);
const submission = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("wish"), author, body: required(100) }),
  z.strictObject({ kind: z.literal("photo"), author, body: text(56) }),
  z.strictObject({
    kind: z.literal("grocery"),
    author,
    body: required(32),
    detail: text(24),
    price: z.number().int().min(0).max(99999999).nullable(),
    bought: z.union([z.literal(1), z.literal(0)]),
  }),
]);
const task = z.strictObject({
  id: z.number().int().positive().safe(),
  action: z.enum(["remove", "approve", "buy", "list"]),
});
function fail(status: number, msg: string): never {
  throw new HttpError(status, "NYE", msg);
}

async function data(req: Request) {
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json") fail(415, "请使用 JSON。");
  const bytes = await readBounded(req.body, 4096);
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as unknown;
  } catch {
    fail(400, "内容格式不正确。");
  }
}

// Canvas produces a single baseline JPEG. Discard application metadata, validate
// scan boundaries and dimensions, and reject progressive, compound or trailing data.
export function cleanPhoto(bytes: Uint8Array, collection = false): ArrayBuffer {
  const bad = (): never => fail(422, "照片无法识别，请换一张。");
  if (
    bytes.length < 32 ||
    bytes.length > (collection ? collectionLimit : limit) ||
    bytes[0] !== 255 ||
    bytes[1] !== 216
  )
    bad();
  const out = new Uint8Array(bytes.length);
  out.set([255, 216]);
  let p = 2,
    dest = 2,
    frame = false;
  while (p + 4 < bytes.length) {
    if (bytes[p] !== 255) bad();
    const tag = bytes[p + 1],
      len = bytes[p + 2] * 256 + bytes[p + 3],
      end = p + 2 + len;
    if (len < 2 || end > bytes.length) bad();
    if (tag === 0xc0) {
      if (frame || len < 11 || bytes[p + 4] !== 8) bad();
      frame = true;
    } else if (tag === 0xda) {
      if (!frame || len < 6 || end >= bytes.length - 2) bad();
      for (let i = end; i < bytes.length - 2; i++) {
        if (bytes[i] !== 255) continue;
        const b = bytes[++i];
        if (b !== 0 && !(b >= 208 && b <= 215)) bad();
      }
      if (bytes.at(-2) !== 255 || bytes.at(-1) !== 217) bad();
      out.set(bytes.subarray(p), dest);
      const result = out.buffer.slice(0, dest + bytes.length - p);
      const info = inspectImage(result);
      if (info.mimeType !== "image/jpeg" || Math.max(info.width, info.height) > (collection ? 2560 : 1600))
        bad();
      return result;
    } else if ((tag >= 224 && tag <= 239) || tag === 254) {
      p = end;
      continue;
    } else if (![0xdb, 0xc4, 0xdd].includes(tag)) bad();
    out.set(bytes.subarray(p, end), dest);
    dest += end - p;
    p = end;
  }
  return bad();
}

async function budget(db: D1Database, key: string, n: number) {
  const ok = await db
    .prepare(
      `INSERT INTO nye_budget VALUES(?,1,unixepoch()+60)
    ON CONFLICT(scope) DO UPDATE SET amount=iif(expires<=unixepoch(),1,amount+1),
    expires=iif(expires<=unixepoch(),unixepoch()+60,expires)
    WHERE amount<? OR expires<=unixepoch() RETURNING amount`,
    )
    .bind(key, n)
    .first();
  if (!ok) fail(429, "操作太快，稍等片刻再试。");
}
const uuid = /^[0-9a-f-]{36}$/;
function cookie(req: Request, name: string) {
  const token = req.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((p) => p.startsWith(name + "="))
    ?.slice(name.length + 1);
  return token && uuid.test(token) ? token : "";
}
const projection = "id,kind,author,body,detail,price,created,bought,visible,owner=? AS mine";
async function handle(req: Request, env: CloudflareEnv, ctx: ExecutionContext) {
  const url = new URL(req.url),
    path = url.pathname.slice(service.length);
  const db = env.DB,
    https = url.protocol === "https:",
    write = req.method === "POST";
  if (!write && req.method !== "GET") return methodNotAllowed(["GET", "POST"]);
  requireSameOrigin(req);
  const admin = url.searchParams.get("manage") === "1";
  if (admin) await requireEventAdmin(req, env, ctx);
  const name = (https ? "__Host-" : "") + "cmi_nye26";
  const existing = cookie(req, name);
  const token = existing || crypto.randomUUID(),
    owner = await sha256("nye/owner/" + token);
  const now = Date.now(),
    open = now >= night && now < finish;
  const reply = (payload: unknown, status = 200) =>
    json(payload, {
      status,
      headers: existing
        ? {}
        : {
            "Set-Cookie":
              name +
              "=" +
              token +
              "; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000" +
              (https ? "; Secure" : ""),
          },
    });
  const photo = /^\/photo\/([1-9]\d{0,12})$/.exec(path);
  if (photo && !write) {
    const item = await db
      .prepare(
        "SELECT object_key FROM nye_wall WHERE kind='photo' AND id=? AND (visible=1 OR owner=? OR ?=1)",
      )
      .bind(+photo[1], owner, +admin)
      .first<{ object_key: string }>();
    if (!item) fail(404, "照片不存在。");
    return servePicture(env, item.object_key);
  }
  const ip = await actorKey(req, env, "limit");
  // Year-long memories and glass creations never compete with the finite day wall.
  // Cursor pages cover the whole collection, including older submissions in moderation.
  const picture = /^\/gallery\/([1-9]\d{0,12})$/.exec(path);
  if (picture && !write) {
    const item = await db
      .prepare("SELECT object_key FROM nye_pictures WHERE id=? AND (state='public' OR owner=? OR ?=1)")
      .bind(+picture[1], owner, +admin)
      .first<{ object_key: string }>();
    if (!item) fail(404, "作品不存在或未公开。");
    return servePicture(env, item.object_key);
  }
  if (path === "/gallery" && !write) {
    if (!(await env.PLACE_TRAFFIC.limit({ key: "nye/gallery/" + ip + "/" + owner })).success)
      fail(429, "请稍后再试。");
    const kind = collectionKind.parse(url.searchParams.get("kind"));
    const filter = z
      .enum(["public", "pending", "hidden", "mine", "all"])
      .parse(url.searchParams.get("filter") ?? "public");
    if (filter !== "public" && filter !== "mine" && !admin) fail(403, "需要活动管理员。");
    const before = z.coerce
      .number()
      .int()
      .positive()
      .safe()
      .parse(url.searchParams.get("before") ?? Number.MAX_SAFE_INTEGER);
    const access = filter === "all" ? "1=1" : filter === "mine" ? "owner=?" : "state=?";
    const binding = filter === "all" ? [] : [filter === "mine" ? owner : filter];
    const [status, count, rows] = await db.batch<Record<string, unknown>>([
      db.prepare("SELECT accepting FROM nye_collections WHERE kind=?").bind(kind),
      db
        .prepare("SELECT count(*) AS total FROM nye_pictures WHERE kind=? AND " + access)
        .bind(kind, ...binding),
      db
        .prepare(
          "SELECT id,author,body,created,state,owner=? AS mine FROM nye_pictures WHERE kind=? AND " +
            access +
            " AND id<? ORDER BY id DESC LIMIT 13",
        )
        .bind(owner, kind, ...binding, before),
    ]);
    return reply({
      accepting: now >= night && !!status.results[0]?.accepting,
      total: count.results[0]?.total,
      entries: rows.results.slice(0, 12),
      more: rows.results.length > 12,
    });
  }
  if (write && path.startsWith("/gallery")) {
    if (req.headers.get("x-nye-share") !== "public") fail(400, "请确认公开展示。");
    await budget(db, "collection/net/" + ip, 480);
    await budget(db, "collection/device/" + owner, 60);
    ctx.waitUntil(db.prepare("DELETE FROM nye_budget WHERE expires<unixepoch()").run());
    if (path === "/gallery/settings") {
      if (!admin) fail(403, "需要活动管理员。");
      const { kind, accepting } = z
        .strictObject({ kind: collectionKind, accepting: z.boolean() })
        .parse(await data(req));
      await db.prepare("UPDATE nye_collections SET accepting=? WHERE kind=?").bind(+accepting, kind).run();
      return reply({ ok: true });
    }
    if (path === "/gallery/edit") {
      const { id, action } = z
        .strictObject({
          id: z.number().int().safe().positive(),
          action: z.enum(["hide", "approve", "remove"]),
        })
        .parse(await data(req));
      if (action === "remove") {
        const row = await db
          .prepare("DELETE FROM nye_pictures WHERE id=? AND (owner=? OR ?=1) RETURNING object_key")
          .bind(id, owner, +admin)
          .first<{ object_key: string }>();
        if (!row) fail(403, "仅可撤回自己的投稿。");
        await env.EVENT_MEDIA.delete(row.object_key);
      } else {
        if (!admin) fail(403, "需要活动管理员。");
        const row = await db
          .prepare("UPDATE nye_pictures SET state=? WHERE id=? RETURNING id")
          .bind(action === "approve" ? "public" : "hidden", id)
          .first();
        if (!row) fail(404, "作品已被撤回。");
      }
      return reply({ ok: true });
    }
    if (path !== "/gallery") fail(404, "没有此入口。");
    if (req.headers.get("content-type") !== "image/jpeg") fail(415, "请上传图片。");
    const value = z
      .strictObject({ kind: collectionKind, author, body: text(180), submission: z.string().uuid() })
      .parse(photoMeta(req));
    const { kind, submission } = value;
    const find = () =>
      db
        .prepare("SELECT id,state FROM nye_pictures WHERE owner=? AND submission=?")
        .bind(owner, submission)
        .first();
    const existingPicture = await find();
    if (existingPicture) return reply(existingPicture);
    if (
      now < night ||
      !(await db.prepare("SELECT 1 FROM nye_collections WHERE kind=? AND accepting=1").bind(kind).first())
    )
      fail(409, "本次征集已暂停。");
    const image = cleanPhoto(await readBounded(req.body, collectionLimit), true);
    const key = "nye-2026/" + kind + "/" + crypto.randomUUID() + ".jpg";
    await env.EVENT_MEDIA.put(key, image, { httpMetadata: { contentType: "image/jpeg" } });
    try {
      const row = await db
        .prepare(
          "INSERT INTO nye_pictures(kind,owner,submission,object_key,author,body,state) SELECT ?,?,?,?,?,?,CASE WHEN ?=1 OR (?=1 AND EXISTS(SELECT 1 FROM nye_pass WHERE key_hash=? AND expires>unixepoch())) THEN 'public' ELSE 'pending' END FROM nye_collections WHERE kind=? AND accepting=1 ON CONFLICT(owner,submission) DO NOTHING RETURNING id,state",
        )
        .bind(kind, owner, submission, key, value.author, value.body, +admin, +open, owner, kind)
        .first();
      if (row) return reply(row, 201);
    } catch (error) {
      await env.EVENT_MEDIA.delete(key);
      throw error;
    }
    await env.EVENT_MEDIA.delete(key);
    const prior = await find();
    if (prior) return reply(prior);
    fail(409, "本次征集已暂停。");
  }
  if (!write && !path) {
    if (!(await env.PLACE_TRAFFIC.limit({ key: "nye/read/" + ip + "/" + owner })).success)
      fail(429, "刷新太频繁。");
    const direct =
      open &&
      !!(await db
        .prepare("SELECT 1 FROM nye_pass WHERE key_hash=? AND expires>unixepoch()")
        .bind(owner)
        .first());
    const rows = await db
      .prepare(
        "SELECT " +
          projection +
          " FROM nye_wall WHERE visible=1 OR owner=? OR ?=1 ORDER BY id DESC LIMIT 1500",
      )
      .bind(owner, owner, +admin)
      .all();
    return reply({ entries: rows.results, open, direct: direct || admin });
  }
  if (!write) fail(404, "没有此入口。");
  await budget(db, "net/" + ip, 180);
  await budget(db, "device/" + owner, 24);
  ctx.waitUntil(
    db.batch([
      db.prepare("DELETE FROM nye_budget WHERE expires<unixepoch()"),
      db.prepare("DELETE FROM nye_pass WHERE expires<unixepoch()"),
    ]),
  );
  if (path === "/edit") {
    const { id, action } = task.parse(await data(req));
    if (action === "remove") {
      const deleted = await db
        .prepare("DELETE FROM nye_wall WHERE id=? AND (owner=? OR ?=1) RETURNING object_key")
        .bind(id, owner, +admin)
        .first<{ object_key: string | null }>();
      if (!deleted) fail(403, "只可撤回自己发布的内容。");
      if (deleted.object_key) await env.EVENT_MEDIA.delete(deleted.object_key);
    } else if (action === "approve") {
      if (!admin) fail(403, "需要活动管理员。");
      await db.prepare("UPDATE nye_wall SET visible=1 WHERE id=?").bind(id).run();
    } else {
      if (!open) fail(409, "本次采购已结束。");
      const updated = await db
        .prepare(
          "UPDATE nye_wall SET bought=? WHERE id=? AND kind='grocery' AND (owner=? OR ?=1 OR (visible=1 AND EXISTS(SELECT 1 FROM nye_pass WHERE key_hash=? AND expires>unixepoch()))) RETURNING id",
        )
        .bind(+(action === "buy"), id, owner, +admin, owner)
        .first();
      if (!updated) fail(403, "请使用现场二维码参加采购。");
    }
    return reply({ ok: true });
  }
  if (!open) fail(409, "本次现场互动未开放。");
  if (path === "/ticket") {
    if (!admin) fail(403, "需要活动管理员。");
    const code = crypto.randomUUID();
    await db
      .prepare("INSERT INTO nye_pass VALUES (?,unixepoch()+150)")
      .bind(await sha256("nye/qr/" + code))
      .run();
    return reply({ code });
  }
  if (path === "/scan") {
    const { code } = z.strictObject({ code: z.string().uuid() }).parse(await data(req));
    const key = await sha256("nye/qr/" + code);
    const match = await db
      .prepare(
        "INSERT OR REPLACE INTO nye_pass SELECT ?,? WHERE EXISTS (SELECT 1 FROM nye_pass WHERE key_hash=? AND expires>unixepoch()) RETURNING expires",
      )
      .bind(owner, finish / 1000, key)
      .first();
    if (!match) fail(410, "现场码已刷新，请再扫一次。");
    return reply({ ok: true });
  }
  if (path) fail(404, "没有此入口。");
  const file = req.headers.get("content-type") === "image/jpeg";
  const input = submission.parse(file ? photoMeta(req) : await data(req));
  if (file !== (input.kind === "photo") || req.headers.get("x-nye-share") !== "public")
    fail(400, "请确认公开展示。");
  const direct =
    admin ||
    !!(await db
      .prepare("SELECT 1 FROM nye_pass WHERE key_hash=? AND expires>unixepoch()")
      .bind(owner)
      .first());
  const grocery = input.kind === "grocery" ? input : null;
  const key = file ? "nye-2026/" + crypto.randomUUID() + ".jpg" : null;
  if (key) {
    await budget(db, "photos/" + owner, 8);
    const image = cleanPhoto(await readBounded(req.body, limit));
    await env.EVENT_MEDIA.put(key, image, { httpMetadata: { contentType: "image/jpeg" } });
  }
  try {
    const added = await db
      .prepare(
        `INSERT INTO nye_wall (kind,author,body,detail,price,bought,owner,object_key,visible)
      SELECT ?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM nye_wall WHERE visible=?) < ?
      RETURNING id,visible`,
      )
      .bind(
        input.kind,
        input.author,
        input.body,
        grocery?.detail ?? "",
        grocery?.price ?? null,
        grocery?.bought ?? 1,
        owner,
        key,
        +direct,
        +direct,
        direct ? 1200 : 300,
      )
      .first();
    if (!added) fail(409, "现场墙已满，请联系管理员。");
    return reply(added, 201);
  } catch (error) {
    if (key) await env.EVENT_MEDIA.delete(key);
    throw error;
  }
}

export async function newYearApi(req: Request, env: CloudflareEnv, ctx: ExecutionContext) {
  try {
    return await handle(req, env, ctx);
  } catch (error) {
    if (error instanceof z.ZodError) return apiError(422, "INVALID", "请检查字段长度和格式。");
    if (isHttpError(error)) return apiError(error.status, error.code, error.message);
    return apiError(503, "UNAVAILABLE", "暂时无法同步，请稍后再试。");
  }
}
