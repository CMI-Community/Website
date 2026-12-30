import { afterEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync } from "node:fs";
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
      get: (key: string) => (images.has(key) ? { body: images.get(key) } : undefined),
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
  return { db, call, submit, images };
}
afterEach(() => vi.useRealTimers());
describe("the live New Year edition", () => {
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
