import { afterEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync } from "node:fs";
import { packVoice, validVoice, rate } from "../app/modules/new-year/audio";
import { centre, fresh, toast, thread, tint, fireAt } from "../app/modules/new-year/sugar";
import { words } from "../app/modules/new-year/words";
import { cueSheet, radioStart, stamp } from "../app/modules/new-year/timeline";
import { stats, promptLabel } from "../app/modules/new-year/participation-log";
import type { Entry } from "../app/modules/new-year/live-model";
import { cleanPhoto, newYearApi } from "../workers/new-year";
import {
  bells,
  finish,
  films,
  topics,
  followUps,
  moment,
  night,
  remaining,
  schedule,
  service,
  videoUrl,
} from "../app/modules/new-year/live-model";

function testWall() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("migrations/0017_new_year_2026.sql", "utf8"));
  db.exec(readFileSync("migrations/0018_new_year_collections.sql", "utf8"));
  const images = new Map<string, ArrayBuffer>();
  class Statement {
    constructor(
      readonly sql: string,
      readonly args: SQLInputValue[] = [],
    ) {}
    bind(...args: SQLInputValue[]) {
      return new Statement(this.sql, args);
    }
    first() {
      return db.prepare(this.sql).get(...this.args) ?? null;
    }
    run() {
      return db.prepare(this.sql).run(...this.args);
    }
    all() {
      return { results: db.prepare(this.sql).all(...this.args) };
    }
  }
  const env = {
    APP_ENV: "development",
    BETTER_AUTH_SECRET: crypto.randomUUID(),
    EVENT_MEDIA: {
      put: (key: string, b: ArrayBuffer) => images.set(key, b),
      get: (key: string) =>
        images.has(key)
          ? {
              body: images.get(key),
              size: images.get(key)!.byteLength,
              arrayBuffer: () => Promise.resolve(images.get(key)!),
            }
          : undefined,
      delete: (key: string) => images.delete(key),
    },
    PLACE_TRAFFIC: { limit: () => ({ success: true }) },
    DB: {
      prepare: (s: string) => new Statement(s),
      batch: (list: Statement[]) =>
        Promise.resolve(list.map((x) => (x.sql.trim().startsWith("SELECT") ? x.all() : x.run()))),
    },
  } as unknown as CloudflareEnv;
  const origin = "http://localhost:5173";
  function call(cookie: string, path = "", body?: unknown, from = origin) {
    return newYearApi(
      new Request(origin + service + path, {
        method: body ? "POST" : "GET",
        headers: { origin: from, cookie, "content-type": "application/json", "X-NYE-Share": "public" },
        body: body ? JSON.stringify(body) : undefined,
      }),
      env,
      { waitUntil() {} } as unknown as ExecutionContext,
    );
  }
  async function submit(cookie: string, photo: ArrayBuffer, submission: string) {
    return newYearApi(
      new Request(origin + service + "/gallery", {
        method: "POST",
        headers: {
          origin,
          cookie,
          "content-type": "image/jpeg",
          "X-NYE-Share": "public",
          "X-NYE-Meta": encodeURIComponent(
            JSON.stringify({ kind: "memory", author: "", body: "一起吃饭", submission }),
          ),
        },
        body: photo,
      }),
      env,
      { waitUntil() {} } as unknown as ExecutionContext,
    );
  }
  function voice(cookie: string, bytes?: ArrayBuffer, id = 1, range = "") {
    return newYearApi(
      new Request(origin + service + (bytes ? "" : "/voice/" + id), {
        method: bytes ? "POST" : "GET",
        headers: {
          origin,
          cookie,
          "Content-Type": "audio/wav",
          "X-NYE-Share": "public",
          "X-NYE-Meta": encodeURIComponent(
            JSON.stringify({ kind: "voice", author: "CMI", body: "hi", detail: "word-table" }),
          ),
          ...(range ? { Range: range } : {}),
        },
        body: bytes,
      }),
      env,
      { waitUntil() {} } as unknown as ExecutionContext,
    );
  }
  return { db, call, submit, images, voice };
}
afterEach(() => vi.useRealTimers());
describe("the live New Year edition", () => {
  it("roasts by distance and gives the player a longer window when moving between heat zones", () => {
    const cold = { x: 525, y: 60 },
      edge = { x: 450, y: 300 };
    function simulate(points: (typeof centre)[], hz = 60) {
      const state = fresh();
      let ready = 0;
      for (let i = 0; i < 60 * hz; i++) {
        const result = toast(state, points[Math.floor(i / hz) % points.length], 1 / hz);
        if (result === "ready" && !ready) ready = (i + 1) / hz;
        if (result === "burnt") return { ready, window: (i + 1) / hz - ready };
      }
      throw Error("Never browned");
    }
    expect(fireAt(cold)).toBe(0);
    const state = fresh();
    for (let i = 0; i < 600; i++) toast(state, cold, 1 / 30);
    expect(state.gold).toBe(0);
    const fast = simulate([centre]),
      slow = simulate([edge]),
      mixed = simulate([edge, centre]);
    expect(fast.ready).toBeGreaterThan(6);
    expect(fast.ready).toBeLessThan(7);
    expect(fast.window).toBeCloseTo(1.52, 1);
    expect(fast.ready).toBeCloseTo(simulate([centre], 30).ready, 1);
    expect(slow.ready).toBeGreaterThan(mixed.ready);
    expect(mixed.ready).toBeGreaterThan(fast.ready);
    expect(mixed.window).toBeGreaterThan(fast.window);
    expect(toast({ ...state, gold: 1, lit: true }, cold, 0.01)).toBe("perfect");
    expect(thread(0, [9, 2, 7])).toEqual([tint(9), tint(2), tint(7)]);
    expect(thread(1, [9])).toHaveLength(3);
    expect(new Set(thread(1, [])).size).toBe(3);
  });
  it("deduplicates game receipts across retries without posting names or candies to the public wall", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(night + 1000);
    const { db, call } = testWall();
    const endpoint = "/roast",
      reward = { receipt: crypto.randomUUID() };
    expect((await call("", endpoint, { ...reward, author: "name" })).status).toBe(422);
    expect((await call("", endpoint, reward, "https://example.com")).status).toBe(403);
    for (let i = 0; i < 2; i++)
      expect(await (await call("", endpoint, reward)).json()).toEqual({ roasts: 1 });
    expect(await (await call("", endpoint, { receipt: crypto.randomUUID() })).json()).toEqual({ roasts: 2 });
    const feed = await (await call("")).json();
    expect(feed).toMatchObject({ roasts: 2, entries: [] });
    expect(JSON.stringify(feed)).not.toContain(reward.receipt);
    expect(await (await call("", "/roster")).json()).toEqual({ names: [], total: 0 });
    expect(stats([{ kind: "roast" }])).toMatchObject({ total: 0, roasts: 1 });
    vi.setSystemTime(finish);
    expect((await call("", endpoint, reward)).status).toBe(409);
    expect(await (await call("")).json()).toMatchObject({ roasts: 2 });
    db.close();
  });
  it("checks precise arrival, release time, typed messages, recording alignment and local counts", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(night + 4123);
    const { call, db } = testWall();
    const token = (await call("")).headers.get("set-cookie")!.split(";")[0];
    expect(
      (await call(token, "", { kind: "chat", body: "hi", detail: "word-school", author: "CMI" })).status,
    ).toBe(201);
    expect((await call(token, "", { kind: "keyword", body: "晚饭", detail: "", author: "CMI" })).status).toBe(
      201,
    );
    expect((await call(token, "", { kind: "chat", body: "hi", detail: "fire-9-8", author: "" })).status).toBe(
      422,
    );
    expect((await call(token, "/air", { topic: "fire-0" })).status).toBe(403);
    expect((await call(token, "/markers")).status).toBe(403);
    expect(await (await call("", "/history")).json()).toMatchObject({ entries: [] });
    expect(await (await call("", "/roster")).json()).toEqual({ total: 0, names: [] });
    db.prepare("UPDATE nye_wall SET visible=1,published_ms=?").run(night + 7913);
    expect(await (await call("", "/roster")).json()).toEqual({ total: 1, names: ["CMI"] });
    const rows = ((await (await call("", "/history")).json()) as { entries: Entry[] }).entries;
    expect(rows).toHaveLength(1);
    expect(rows[0].created_ms).toBe(night + 4123);
    expect(
      cueSheet(rows, [{ at: night + 7654, topic: "word-school" }], night, 1050, []).map((x) => x.offsetMs),
    ).toEqual([3073, 7654]);
    expect(cueSheet(rows, [], night, 0, [], true)[0].offsetMs).toBe(7913);
    expect(radioStart(night / 1000 - 978307200, true)).toBe(night);
    expect(radioStart(night)).toBe(night);
    expect(stamp(7913)).toBe("00:00:07.913");
    expect(
      stats([
        { kind: "photo" },
        { kind: "memory" },
        { kind: "voice" },
        { kind: "past", voices: 2 },
        { kind: "event" },
      ]),
    ).toMatchObject({ total: 4, photos: 2, memories: 1, voices: 3, past: 1, events: 1 });
    for (const w of words) {
      expect(w.prompts).toHaveLength(3);
      expect(promptLabel("word-" + w.id, true)).toBe(w.title[0]);
    }
    db.close();
  });
  it("allows only canonical audio and rechecks privacy even for byte ranges", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(night + 1000);
    const { call, db, voice, images } = testWall();
    const token = (await call("")).headers.get("set-cookie")!.split(";")[0];
    const bytes = packVoice(new Float32Array(rate));
    expect(validVoice(bytes)).toBe(true);
    expect(validVoice(packVoice(new Float32Array(21 * rate)))).toBe(false);
    const bad = bytes.slice();
    bad[25] = 0;
    expect((await voice(token, bad.buffer)).status).toBe(422);
    expect(images.size).toBe(0);
    expect((await voice(token, bytes.buffer)).status).toBe(201);
    expect((await voice("")).status).toBe(404);
    expect((await call(token, "/photo/1")).status).toBe(404);
    expect((await voice(token)).headers.get("Content-Type")).toBe("audio/wav");
    db.prepare("UPDATE nye_wall SET visible=1,published_ms=?").run(night + 2000);
    const piece = await voice("", undefined, 1, "bytes=0-1");
    expect(piece.status).toBe(206);
    expect(piece.headers.get("content-range")).toBe("bytes 0-1/32044");
    expect(await piece.text()).toBe("RI");
    expect((await voice("", undefined, 1, "bytes=33000-")).status).toBe(416);
    expect((await call(token, "/edit", { id: 1, action: "remove" })).status).toBe(200);
    expect(images.size).toBe(0);
    expect((await voice("")).status).toBe(404);
    db.close();
  });
  it("serves older public messages beyond the display window with no device info", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(night + 4100);
    const { db, call } = testWall();
    const insert = db.prepare(
      "INSERT INTO nye_wall(kind,body,owner,visible,created_ms,published_ms) VALUES ('chat','hello','qa',1,?,?)",
    );
    for (let i = 0; i < 120; i++) insert.run(night + i, night + i);
    const board = (await (await call("")).json()) as { entries: Entry[] };
    expect(board.entries).toHaveLength(60);
    const older = (await (await call("", "/history?before=21")).json()) as { entries: Entry[] };
    expect(older.entries).toHaveLength(20);
    expect(older.entries.at(-1)?.id).toBe(1);
    expect(JSON.stringify(older)).not.toMatch(/owner|object_key/);
    expect(await (await call("", "/roster")).json()).toEqual({ total: 1, names: [] });
    db.close();
  });
  it("keeps all six programme boundaries on Chiang Mai time", () => {
    expect(schedule.map((s) => s.time)).toEqual(["10:00", "13:00", "16:00", "18:00", "20:26", "00:00"]);
    for (const [i, s] of schedule.entries()) {
      expect(moment(s.at - 1)).toBe(i - 1);
      expect(moment(s.at)).toBe(i);
    }
    expect(remaining(bells - 1000)).toBe("00:00:01");
    expect(remaining(finish)).toBe("00:00:00");
  });
  it("gives every fireside prompt three bilingual follow-ups", () => {
    expect(followUps).toHaveLength(topics.length);
    for (const choices of followUps) {
      expect(choices).toHaveLength(3);
      expect(new Set(choices.map((pair) => pair[0])).size).toBe(3);
      expect(choices.every((pair) => pair[0] && pair[1])).toBe(true);
    }
  });
  it("selects seven explicit platform videos and loads them only on demand", () => {
    expect(new Set(films.map((x) => x.id)).size).toBe(7);
    for (const { id } of films) {
      const u = new URL(videoUrl(id, true));
      expect(["player.bilibili.com", "www.youtube-nocookie.com"]).toContain(u.hostname);
      expect(u.searchParams.get("autoplay")).not.toBe("1");
      expect(videoUrl(id, false)).toContain(id);
    }
  });
  it("keeps private fields and pending visitors apart, including withdrawal", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(night + 10000);
    const { db, call } = testWall();
    const value = { kind: "wish", body: "你好，2027", author: "" };
    const r = await call("", "", value);
    expect(r.status).toBe(201);
    const mine = r.headers.get("set-cookie")!.split(";")[0];
    expect(await r.json()).toEqual({ id: 1, visible: 0 });
    const first = await (await call(mine)).json();
    expect(first).toMatchObject({ entries: [{ body: value.body, mine: 1, visible: 0 }] });
    expect(JSON.stringify(first)).not.toMatch(/owner|object_key/);
    expect(await (await call("")).json()).toMatchObject({ entries: [], direct: false });
    expect((await call(mine, "/edit", { id: 1, action: "approve" })).status).toBe(403);
    expect((await call("", "/edit", { id: 1, action: "remove" })).status).toBe(403);
    expect((await call("", "/ticket", {})).status).toBe(403);
    expect((await call("", "/scan", { code: crypto.randomUUID() })).status).toBe(410);
    expect((await call("", "", { ...value, visible: 1 })).status).toBe(422);
    expect((await call("", "", value, "https://example.com")).status).toBe(403);
    expect((await call("", "", { kind: "letter", body: "private" })).status).toBe(422);
    vi.setSystemTime(finish);
    expect((await call(mine, "", value)).status).toBe(409);
    expect((await call(mine, "/edit", { id: 1, action: "remove" })).status).toBe(200);
    expect(db.prepare("SELECT id FROM nye_wall").all()).toEqual([]);
    db.close();
  });
  it("accepts repeated batches without a total limit and protects both galleries", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(night + 5000);
    const { db, call, images, submit } = testWall();
    const s = "/gallery?kind=memory";
    const response = await call("", s);
    const owner = response.headers.get("set-cookie")!.split(";")[0];
    const bytes = cleanPhoto(
      await sharp({ create: { width: 20, height: 20, channels: 3, background: "#fff" } })
        .jpeg()
        .toBuffer(),
    );
    const key = crypto.randomUUID();
    expect((await submit(owner, bytes, key)).status).toBe(201);
    expect((await submit(owner, bytes, key)).status).toBe(200);
    expect(images.size).toBe(1);
    for (let k = 0; k < 13; k++) expect((await submit(owner, bytes, crypto.randomUUID())).status).toBe(201);
    expect(await (await call("", s)).json()).toMatchObject({ total: 0, entries: [] });
    expect((await call("", s + "&filter=all")).status).toBe(403);
    expect((await call("", "/gallery/1")).status).toBe(404);
    expect((await call(owner, "/gallery/1")).status).toBe(200);
    expect((await call(owner, "/gallery/edit", { action: "approve", id: 1 })).status).toBe(403);
    expect((await call("", "/gallery/edit", { action: "remove", id: 1 })).status).toBe(403);
    expect((await call(owner, "/gallery/settings", { kind: "logo", accepting: false })).status).toBe(403);
    const mine = (await (await call(owner, s + "&filter=mine")).json()) as {
      entries: { id: number }[];
      more: boolean;
      total: number;
    };
    expect(mine.entries).toHaveLength(12);
    expect(mine.more).toBe(true);
    expect(mine.total).toBe(14);
    expect(JSON.stringify(mine)).not.toMatch(/owner|submission|object_key/);
    expect(
      await (await call(owner, s + "&filter=mine&before=" + mine.entries.at(-1)!.id)).json(),
    ).toMatchObject({ more: false, entries: [{ id: 2 }, { id: 1 }] });
    db.exec("UPDATE nye_pictures SET state='public' WHERE id=1");
    expect((await call("", "/gallery/1")).status).toBe(200);
    expect(await (await call("", "/gallery?kind=logo")).json()).toMatchObject({ total: 0 });
    expect(await (await call("")).json()).toMatchObject({ entries: [] });
    db.exec("UPDATE nye_pictures SET state='hidden' WHERE id=1; UPDATE nye_collections SET accepting=0");
    expect((await call("", "/gallery/1")).status).toBe(404);
    expect((await submit(owner, bytes, crypto.randomUUID())).status).toBe(409);
    expect((await call(owner, "/gallery/edit", { action: "remove", id: 1 })).status).toBe(200);
    expect(images.size).toBe(13);
    db.close();
  });
  it("strips camera metadata and rejects other formats and trailing data", async () => {
    const photo = await sharp({ create: { width: 80, height: 80, channels: 3, background: "#fff" } })
      .jpeg({ progressive: false })
      .toBuffer();
    const clean = cleanPhoto(photo);
    const gps = Buffer.from([255, 225, 0, 8, 69, 120, 105, 102, 0, 0]);
    expect(Buffer.from(cleanPhoto(Buffer.concat([photo.subarray(0, 2), gps, photo.subarray(2)])))).toEqual(
      Buffer.from(clean),
    );
    expect(() => cleanPhoto(Buffer.from("<svg/>"))).toThrow();
    expect(() => cleanPhoto(Buffer.concat([photo, Buffer.from([1, 2])]))).toThrow();
  });
});
