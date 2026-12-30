import { afterEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync } from "node:fs";
import { cleanPhoto, newYearApi } from "../workers/new-year";
import {
  bells,
  finish,
  films,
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
    PLACE_TRAFFIC: { limit: () => ({ success: true }) },
    DB: {
      prepare: (s: string) => new Statement(s),
      batch: (list: Statement[]) => Promise.resolve(list.map((x) => x.run())),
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
  return { db, call };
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
