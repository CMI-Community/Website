import { z } from "zod";
import { author, fireTopic, message, room, text } from "./new-year-chat";
import { chatFloor, type Change } from "../app/modules/new-year/room";
import { steps } from "../app/modules/new-year/sugar";
import { fuel, firePage, fireState, trayState } from "./new-year-fire";
import { validVoice, maxVoiceBytes } from "../app/modules/new-year/audio";
import { loadPublicPosterCatalog } from "../app/modules/activities/event-public";
import { finish, night, service } from "../app/modules/new-year/live-model";
import { actorKey } from "../app/modules/places/store.server";
import { apiError, HttpError, isHttpError, json, methodNotAllowed } from "./lib/http";
import { requireEventAdmin, requireSameOrigin, sha256 } from "./integration-auth";
import { readBounded } from "./glass-pixels";
import { inspectImage } from "./event-media";

const limit = 500_000;
const collectionKind = z.enum(["memory", "logo"]);
async function serveMedia(env: CloudflareEnv, key: string, voiceRequest?: Request) {
  const file = await env.EVENT_MEDIA.get(key);
  if (!file) fail(404, "内容已撤下。");
  const headers = new Headers({
    "Content-Type": voiceRequest ? "audio/wav" : "image/jpeg",
    "Cache-Control": "private, no-store",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff",
  });
  if (voiceRequest) {
    headers.set("Accept-Ranges", "bytes");
    headers.set("Content-Length", String(file.size));
    // Safari probes the beginning of the recording before playing it.
    const range = voiceRequest.headers.get("Range")?.match(/^bytes=(\d*)-(\d*)$/);
    if (range && (range[1] || range[2])) {
      const start = range[1] ? Number(range[1]) : Math.max(0, file.size - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(file.size - 1, Number(range[2])) : file.size - 1;
      if (start > end) {
        headers.set("Content-Range", "bytes */" + file.size);
        headers.delete("Content-Length");
        return new Response(null, { status: 416, headers });
      }
      const data = (await file.arrayBuffer()).slice(start, end + 1);
      headers.set("Content-Length", String(data.byteLength));
      headers.set("Content-Range", "bytes " + start + "-" + end + "/" + file.size);
      return new Response(data, { status: 206, headers });
    }
  }
  return new Response(file.body, { headers });
}
function photoMeta(req: Request): unknown {
  try {
    return JSON.parse(decodeURIComponent(req.headers.get("X-NYE-Meta") || "")) as unknown;
  } catch {
    fail(400, "请检查图片信息。");
  }
}
const required = (n: number) => text(n).refine((v) => !!v.replace(/[\s\p{Cf}]/gu, ""));
const captureDate = z
  .string()
  .max(16)
  .refine(
    (value) =>
      /^\d{4}-\d\d-\d\d(?:T(?:[01]\d|2[0-3]):[0-5]\d)?$/.test(value) &&
      z.iso.date().safeParse(value.slice(0, 10)).success &&
      !value.startsWith("0000-"),
  )
  .optional();
const roastSubmission = z.union([
  z.strictObject({ receipt: z.string().uuid() }),
  z.strictObject({
    receipt: z.string().uuid(),
    author,
    recipe: z
      .strictObject({
        start: z
          .number()
          .int()
          .min(night - 86400000)
          .max(finish + 86400000),
        chat: z.boolean(),
        colors: z.array(z.string().regex(/^#[a-f0-9]{6}$/i)).length(3),
        result: z.enum(["gold", "burnt", "back"]),
        steps: z
          .array(z.tuple([z.enum(steps), z.number().int().min(0).max(172800000)]))
          .min(2)
          .max(192),
      })
      .refine((r) => {
        if (r.steps[0][0] !== "take" || r.steps[0][1] !== 0 || r.steps.at(-1)?.[0] !== r.result) return false;
        let hot = false,
          ready: number | undefined;
        for (let i = 1; i < r.steps.length - 1; i++) {
          const [key, t] = r.steps[i];
          if (t < r.steps[i - 1][1]) return false;
          if (key === "ready") {
            if (!hot || ready !== undefined || t < 6200) return false;
            ready = t;
          } else if (key === "in") hot = true;
          else if (key === "out") hot = false;
          else if (key !== "turn") return false;
        }
        const end = r.steps.at(-1)![1];
        if (end < r.steps.at(-2)![1]) return false;
        return r.result === "back"
          ? ready === undefined
          : ready !== undefined && (r.result === "gold" || end - ready >= 1400);
      }),
  }),
]);
const publicLetter = z.strictObject({
  receipt: z.string().uuid(),
  publish: z.literal(true),
  author,
  year: z.enum(["2026", "2027"]),
  body: z
    .string()
    .max(10000)
    .trim()
    .refine(
      (v) =>
        !!v.replace(/[\s\p{Cf}]/gu, "") &&
        !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(v.replace(/[\n\t]/g, "")),
    ),
});
const submission = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("voice"), author, body: message, detail: room }),
  z.strictObject({ kind: z.literal("keyword"), author, body: required(24), detail: text(64) }),
  z.strictObject({ kind: z.literal("sign"), author: required(24), body: z.literal("") }),
  z.strictObject({ kind: z.literal("wish"), author, body: required(100) }),
  z.strictObject({ kind: z.literal("photo"), author, body: text(56), taken_at: captureDate }),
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

async function data(req: Request, size = 4096) {
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json") fail(415, "请使用 JSON。");
  const bytes = await readBounded(req.body, size);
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
  if (bytes.length < 32 || bytes.length > limit || bytes[0] !== 255 || bytes[1] !== 216) bad();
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
const projection =
  "id,kind,author,body,detail,price,created,created_ms,published_ms,taken_at,bought,visible,owner=? AS mine";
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
  const channel = () => env.NYE_ROOM.getByName("cmi-2026");
  if (path === "/live") {
    if (write || req.headers.get("Upgrade")?.toLowerCase() !== "websocket") fail(426, "请连接实时频道。");
    if (req.headers.get("Origin") !== url.origin) fail(403, "请从活动页进入。");
    const key = await actorKey(req, env, "limit");
    if (!(await env.PLACE_TRAFFIC.limit({ key: "nye/socket/" + key + "/" + owner })).success)
      fail(429, "请稍后再试。");
    return channel().fetch(
      new Request("https://room.internal/live", { headers: { Upgrade: "websocket", "X-Room-Owner": owner } }),
    );
  }
  const photo = /^\/(photo|voice)\/([1-9]\d{0,12})$/.exec(path);
  if (photo && !write) {
    const item = await db
      .prepare("SELECT object_key FROM nye_wall WHERE kind=? AND id=? AND (visible=1 OR owner=? OR ?=1)")
      .bind(photo[1], +photo[2], owner, +admin)
      .first<{ object_key: string }>();
    if (!item) fail(404, "照片不存在。");
    return serveMedia(env, item.object_key, photo[1] === "voice" ? req : undefined);
  }
  const ip = await actorKey(req, env, "limit");
  if (!write && path === "/markers") {
    if (!admin) fail(403, "需要活动管理员。");
    return reply({
      markers: (await db.prepare("SELECT topic,at FROM nye_air ORDER BY at,id").all()).results,
    });
  }
  if (!write && path === "/letters") {
    if (!(await env.PLACE_TRAFFIC.limit({ key: "nye/letters/" + ip + "/" + owner })).success)
      fail(429, "请稍后再试。");
    const before = z.coerce
      .number()
      .int()
      .positive()
      .safe()
      .parse(url.searchParams.get("before") ?? Number.MAX_SAFE_INTEGER);
    const { results } = await db
      .prepare(
        "SELECT id,author,letter_body AS body,letter_year AS year,at_ms AS at,owner=? AS mine FROM nye_fire WHERE visible=1 AND letter_body IS NOT NULL AND id<? ORDER BY id DESC LIMIT 7",
      )
      .bind(owner, before)
      .all();
    return reply({ entries: results.slice(0, 6), more: results.length > 6 });
  }
  if (!write && path === "/stream") {
    if (!(await env.PLACE_TRAFFIC.limit({ key: "nye/stream/" + ip + "/" + owner })).success)
      fail(429, "请稍后再试。");
    const before = z.coerce
      .number()
      .int()
      .positive()
      .safe()
      .parse(url.searchParams.get("before") ?? Number.MAX_SAFE_INTEGER);
    return reply(await firePage(db, owner, before));
  }
  if (!write && path === "/chat") {
    if (!(await env.PLACE_TRAFFIC.limit({ key: "nye/history/" + ip + "/" + owner })).success)
      fail(429, "请稍后再试。");
    const before = z.coerce
      .number()
      .int()
      .positive()
      .safe()
      .parse(url.searchParams.get("before") ?? Number.MAX_SAFE_INTEGER);
    return reply(await channel().page(owner, before));
  }
  if (!write && path === "/history") {
    if (!(await env.PLACE_TRAFFIC.limit({ key: "nye/history/" + ip + "/" + owner })).success)
      fail(429, "请稍后再试。");
    const before = z.coerce
      .number()
      .int()
      .positive()
      .safe()
      .parse(url.searchParams.get("before") ?? Number.MAX_SAFE_INTEGER);
    const rows = await db
      .prepare(
        "SELECT " +
          projection +
          " FROM nye_wall WHERE visible=1 AND kind='voice' AND id<? ORDER BY id DESC LIMIT 101",
      )
      .bind(owner, before)
      .all();
    return reply({ entries: rows.results.slice(0, 100), more: rows.results.length > 100 });
  }
  if (!write && (path === "/roster" || path === "/past")) {
    if (!(await env.PLACE_TRAFFIC.limit({ key: "nye/lists/" + ip + "/" + owner })).success)
      fail(429, "请稍后再试。");
    if (path === "/past") {
      const { posters, unavailable } = await loadPublicPosterCatalog(env);
      const events = posters
        .flatMap(({ id, title, eventTime, publishedDate }) => {
          const parts = eventTime?.match(/(20\d\d)[.\-/年](\d{1,2})[.\-/月](\d{1,2})/);
          const date = parts
            ? [parts[1], parts[2].padStart(2, "0"), parts[3].padStart(2, "0")].join("-")
            : publishedDate;
          if (!date || date >= "2026-12-31") return [];
          return [{ id, title, date, known: !!parts && !eventTime.includes("补录") }];
        })
        .sort((a, b) => b.date.localeCompare(a.date));
      return reply({ events, unavailable });
    }
    // Only public credits. An unsigned contribution cannot reveal the owner's other names.
    const [list, chat] = await Promise.all([
      db
        .prepare(
          `
      SELECT owner,author FROM nye_wall WHERE visible=1 AND kind<>'chat'
      UNION SELECT owner,author FROM nye_pictures WHERE state='public'
      UNION SELECT owner,author FROM nye_fire WHERE owner IS NOT NULL AND visible=1
      UNION SELECT r.participant,f.author FROM nye_roasts r JOIN nye_fire f ON f.receipt='roast:'||r.receipt WHERE r.participant IS NOT NULL AND f.visible=1 AND r.result<>'back'
    `,
        )
        .all<{ owner: string; author: string }>(),
      channel().credits(),
    ]);
    const named = new Set<string>(),
      anonymous = new Set<string>(),
      labels = new Map<string, string>();
    for (const { owner, author } of [...list.results, ...chat]) {
      if (author) {
        named.add(owner);
        labels.set(author.toLowerCase(), author);
      } else anonymous.add(owner);
    }
    for (const id of named) anonymous.delete(id);
    const names = [...labels.values()];
    return reply({ names, total: names.length + anonymous.size });
  }
  // Year-long memories and glass creations never compete with the finite day wall.
  // Cursor pages cover the whole collection, including older submissions in moderation.
  const picture = /^\/gallery\/([1-9]\d{0,12})$/.exec(path);
  if (picture && !write) {
    const item = await db
      .prepare("SELECT object_key FROM nye_pictures WHERE id=? AND (state='public' OR owner=? OR ?=1)")
      .bind(+picture[1], owner, +admin)
      .first<{ object_key: string }>();
    if (!item) fail(404, "作品不存在或未公开。");
    return serveMedia(env, item.object_key);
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
          "SELECT id,author,body,created,taken_at,state,owner=? AS mine FROM nye_pictures WHERE kind=? AND " +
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
      .strictObject({
        kind: collectionKind,
        author,
        body: text(180),
        submission: z.string().uuid(),
        taken_at: captureDate,
      })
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
    const image = cleanPhoto(await readBounded(req.body, limit), true);
    const key = "nye-2026/" + kind + "/" + crypto.randomUUID() + ".jpg";
    await env.EVENT_MEDIA.put(key, image, { httpMetadata: { contentType: "image/jpeg" } });
    try {
      const [inserted] = await db.batch([
        db
          .prepare(
            "INSERT INTO nye_pictures(kind,owner,submission,object_key,author,body,taken_at,state) SELECT ?,?,?,?,?,?,?,'public' FROM nye_collections WHERE kind=? AND accepting=1 ON CONFLICT(owner,submission) DO NOTHING RETURNING id,state",
          )
          .bind(
            kind,
            owner,
            submission,
            key,
            value.author,
            value.body,
            kind === "memory" ? (value.taken_at ?? null) : null,
            kind,
          ),
        fuel(db, now, kind, key),
      ]);
      const row = inserted.results[0];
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
    const onsite =
      open &&
      !!(await db
        .prepare("SELECT 1 FROM nye_pass WHERE key_hash=? AND expires>unixepoch()")
        .bind(owner)
        .first());
    const rows = await db
      .prepare(
        "SELECT " +
          projection +
          " FROM nye_wall WHERE (visible=1 OR owner=? OR ?=1) AND kind<>'chat' AND (kind<>'voice' OR visible=0 OR id IN (SELECT id FROM nye_wall WHERE kind='voice' AND visible=1 ORDER BY published_ms DESC,id DESC LIMIT 60)) ORDER BY id DESC",
      )
      .bind(owner, owner, +admin)
      .all();
    const air = await db
      .prepare("SELECT topic FROM nye_air ORDER BY id DESC LIMIT 1")
      .first<{ topic: string | null }>();
    const tray = await trayState(db);
    const keyword = air?.topic?.match(/^word-(\d+)/);
    const retired =
      keyword && !rows.results.some((r) => r.kind === "keyword" && r.visible && r.id === Number(keyword[1]));
    return reply({
      entries: rows.results,
      open,
      direct: true,
      onsite: onsite || admin,
      fire: await fireState(db, now),
      topic: retired ? undefined : (air?.topic ?? undefined),
      roasts: tray.roasts,
      tray,
    });
  }
  if (!write) fail(404, "没有此入口。");
  if (path === "/roast") {
    if (!open) fail(409, "本次现场互动未开放。");
    const input = roastSubmission.parse(await data(req, 8192));
    const { receipt } = input;
    const recipe = "recipe" in input ? input.recipe : null;
    await budget(db, "fire/net/" + ip, 960);
    await budget(db, "fire/" + owner, 12);
    const [insert] = await db.batch([
      db
        .prepare(
          "INSERT OR IGNORE INTO nye_roasts(receipt,result,recipe,participant) VALUES(?,?,?,?) RETURNING result",
        )
        .bind(
          receipt,
          recipe?.result ?? "plain",
          recipe ? JSON.stringify(recipe) : null,
          recipe ? owner : null,
        ),
      fuel(
        db,
        now,
        "roast",
        "roast:" + receipt,
        { author: "author" in input ? input.author : "" },
        recipe?.result === "back",
      ),
    ]);
    if (!recipe)
      return reply(
        await db.prepare("SELECT COUNT(*) AS roasts FROM nye_roasts WHERE result<>'back'").first(),
      );
    const tray = await trayState(db);
    const { now: at, until, sticks, kindling, total } = await fireState(db, now);
    const update = { tray, fire: { now: at, until, sticks, kindling, total } };
    if (insert.results.length)
      ctx.waitUntil(
        channel()
          .serveTray(update)
          .catch(() => undefined),
      );
    const response = reply(update);
    response.headers.set("X-Room-Ack", "1");
    return response;
  }
  // Text chat is socket-only. Validate the old POST path before touching D1.
  const fields =
    !path && req.headers.get("content-type")?.split(";")[0] === "application/json"
      ? submission.parse(await data(req))
      : undefined;
  const mutation = path === "/edit" ? task.parse(await data(req)) : undefined;
  if (mutation && mutation.id >= chatFloor) {
    if (mutation.action !== "remove" || !(await channel().withdraw(mutation.id, owner, admin)))
      fail(403, "只可撤回自己发布的内容。");
    return json({ ok: true }, { headers: { "X-Room-Ack": "1" } });
  }
  await budget(db, "net/" + ip, 180);
  await budget(db, "device/" + owner, 24);
  ctx.waitUntil(
    db.batch([
      db.prepare("DELETE FROM nye_budget WHERE expires<unixepoch()"),
      db.prepare("DELETE FROM nye_pass WHERE expires<unixepoch()"),
    ]),
  );
  if (path === "/signal/hide") {
    const { id } = z.strictObject({ id: z.number().int().positive().safe() }).parse(await data(req));
    const row = await db
      .prepare(
        "UPDATE nye_fire SET visible=0,author='' WHERE id=? AND (owner IS NOT NULL OR kind='roast') AND (coalesce(owner,(SELECT participant FROM nye_roasts WHERE receipt=substr(nye_fire.receipt,7)))=? OR ?=1) RETURNING id",
      )
      .bind(id, owner, +admin)
      .first();
    if (!row) fail(403, "只可撤回自己的动态。");
    return reply({ ok: true });
  }
  if (mutation) {
    const { id, action } = mutation;
    if (action === "remove") {
      const deleted = await db
        .prepare("DELETE FROM nye_wall WHERE id=? AND (owner=? OR ?=1) RETURNING object_key")
        .bind(id, owner, +admin)
        .first<{ object_key: string | null }>();
      if (!deleted) fail(403, "只可撤回自己发布的内容。");
      if (deleted.object_key) await env.EVENT_MEDIA.delete(deleted.object_key);
    } else if (action === "approve") {
      if (!admin) fail(403, "需要活动管理员。");
      await db
        .prepare("UPDATE nye_wall SET visible=1,published_ms=COALESCE(published_ms,?) WHERE id=?")
        .bind(now, id)
        .run();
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
  if (path === "/letters") {
    if (req.headers.get("x-nye-share") !== "public") fail(400, "请确认公开信件。");
    const letter = publicLetter.parse(await data(req, 65536));
    const key = await sha256("letter/" + owner + "/" + letter.receipt);
    const [, result] = await db.batch<{ id: number; visible: number }>([
      fuel(db, now, "letter", key, { owner, author: letter.author, body: letter.body, year: letter.year }),
      db.prepare("SELECT id,visible FROM nye_fire WHERE receipt=? AND owner=?").bind(key, owner),
    ]);
    const row = result.results[0];
    if (!row?.visible) fail(409, "这封公开信已经撤回。");
    return reply({ id: row.id });
  }
  if (path === "/signal") {
    if (req.headers.get("x-nye-share") !== "public") fail(400, "请确认公开展示。");
    const {
      kind,
      author: name,
      receipt,
    } = z
      .strictObject({ kind: z.enum(["letter", "footprint"]), author, receipt: z.string().uuid() })
      .parse(await data(req));
    const key = await sha256("signal/" + owner + "/" + kind + "/" + receipt);
    await fuel(db, now, kind, key, { author: name, owner }).run();
    return reply({ ok: true });
  }
  if (path === "/air") {
    if (!admin) fail(403, "需要活动管理员。");
    const { topic } = z.strictObject({ topic: fireTopic }).parse(await data(req));
    const custom = topic.match(/^word-(\d+)/);
    if (
      custom &&
      !(await db
        .prepare("SELECT 1 FROM nye_wall WHERE kind='keyword' AND visible=1 AND id=?")
        .bind(Number(custom[1]))
        .first())
    )
      fail(409, "该关键词不可用。");
    await db.prepare("INSERT INTO nye_air(topic,at) VALUES (?,?)").bind(topic, now).run();
    return reply({ ok: true });
  }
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
  const voice = req.headers.get("content-type") === "audio/wav";
  const input = fields ?? submission.parse(file || voice ? photoMeta(req) : await data(req));
  if (
    voice !== (input.kind === "voice") ||
    file !== (input.kind === "photo") ||
    req.headers.get("x-nye-share") !== "public"
  )
    fail(400, "请确认公开展示。");
  const grocery = input.kind === "grocery" ? input : null;
  if (input.kind === "sign") {
    const prior = await db
      .prepare("SELECT id,visible FROM nye_wall WHERE owner=? AND kind='sign' AND author=?")
      .bind(owner, input.author)
      .first();
    if (prior) return reply(prior);
  }
  const key = file || voice ? "nye-2026/" + crypto.randomUUID() + (voice ? ".wav" : ".jpg") : null;
  if (key && voice) {
    await budget(db, "voices/" + owner, 12);
    const bytes = await readBounded(req.body, maxVoiceBytes);
    if (!validVoice(bytes)) fail(422, "请选择 20 秒以内的语音。");
    await env.EVENT_MEDIA.put(key, bytes.slice().buffer, { httpMetadata: { contentType: "audio/wav" } });
  } else if (key) {
    await budget(db, "photos/" + owner, 8);
    const image = cleanPhoto(await readBounded(req.body, limit));
    await env.EVENT_MEDIA.put(key, image, { httpMetadata: { contentType: "image/jpeg" } });
  }
  try {
    const link = crypto.randomUUID();
    const [record] = await db.batch([
      db
        .prepare(
          `INSERT INTO nye_wall (kind,author,body,detail,price,bought,owner,object_key,visible,created_ms,published_ms,created,fire_key,taken_at)
       VALUES (?,?,?,?,?,?,?,?,1,?,?,?,?,?) RETURNING id,visible`,
        )
        .bind(
          input.kind,
          input.author,
          input.body,
          "detail" in input ? input.detail : "",
          grocery?.price ?? null,
          grocery?.bought ?? 1,
          owner,
          key,
          now,
          now,
          Math.floor(now / 1000),
          link,
          input.kind === "photo" ? (input.taken_at ?? null) : null,
        ),
      fuel(db, now, input.kind, link),
    ]);
    const added = record.results[0];
    if (!added) fail(409, "暂时无法保存，请重试。");
    return reply(added, 201);
  } catch (error) {
    if (key) await env.EVENT_MEDIA.delete(key);
    throw error;
  }
}

export async function newYearApi(req: Request, env: CloudflareEnv, ctx: ExecutionContext) {
  try {
    const response = await handle(req, env, ctx);
    if (req.method === "POST" && response.ok && !response.headers.has("X-Room-Ack")) {
      const path = new URL(req.url).pathname.slice(service.length);
      if (!["/scan", "/ticket"].includes(path)) {
        const area: Change =
          path === "/letters" || path === "/signal/hide"
            ? "letters"
            : path.startsWith("/gallery")
              ? "gallery"
              : path === "/air"
                ? "air"
                : path === "/edit" || req.headers.get("content-type") === "audio/wav"
                  ? "voice"
                  : "board";
        ctx.waitUntil(
          env.NYE_ROOM.getByName("cmi-2026")
            .changed(area)
            .catch(() => undefined),
        );
      }
    }
    return response;
  } catch (error) {
    if (error instanceof z.ZodError) return apiError(422, "INVALID", "请检查字段长度和格式。");
    if (isHttpError(error)) return apiError(error.status, error.code, error.message);
    return apiError(503, "UNAVAILABLE", "暂时无法同步，请稍后再试。");
  }
}
