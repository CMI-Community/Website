import { afterEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync } from "node:fs";
import { packVoice, validVoice, rate } from "../app/modules/new-year/audio";
import { centre, fresh, toast, thread, tint, fireAt, roastStep } from "../app/modules/new-year/sugar";
import { playerUrl, filmEnded } from "../app/modules/new-year/film-events";
import { linesOf } from "../app/modules/new-year/letterpress";
import { drawStory, stories } from "../app/modules/new-year/fireside-deck";
import { ChatStore, fireTopic } from "../workers/new-year-chat";
import { chatHistory, liveWindow, withChat } from "../app/modules/new-year/room";
import { words } from "../app/modules/new-year/words";
import { cueSheet, radioStart, stamp } from "../app/modules/new-year/timeline";
import { stats, promptLabel } from "../app/modules/new-year/participation-log";
import type { Entry,TrayUpdate, FireItem } from "../app/modules/new-year/live-model";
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
  partyClock,
  eventClock,
  schedule,
  service,
  videoUrl,
} from "../app/modules/new-year/live-model";

function testRoom() {
  const db = new DatabaseSync(":memory:");
  const sql = {
    exec(statement: string, ...args: SQLInputValue[]) {
      if (statement.startsWith("CREATE")) {
        db.exec(statement);
        return;
      }
      const query = db.prepare(statement);
      if (!query.columns().length) return { rowsWritten: Number(query.run(...args).changes) };
      const rows = query.all(...args);
      return { toArray: () => rows, one: () => rows[0] };
    },
  } as unknown as SqlStorage;
  const reopen = () => new ChatStore(sql);
  return { db, room: reopen(), reopen };
}
function testWall() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("migrations/0017_new_year_2026.sql", "utf8"));
  db.exec(readFileSync("migrations/0018_new_year_collections.sql", "utf8"));
  db.exec(readFileSync("migrations/0019_new_year_fire.sql", "utf8"));
  db.exec(readFileSync("migrations/0020_new_year_keepsakes.sql", "utf8"));
  db.exec(readFileSync("migrations/0021_new_year_skewers.sql", "utf8"));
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
    NYE_ROOM: {
      getByName: () => ({ serveTray: async () => {}, changed: async () => {}, credits: async () => [] }),
    },
    PLACE_TRAFFIC: { limit: () => ({ success: true }) },
    DB: {
      prepare: (s: string) => new Statement(s),
      batch: (list: Statement[]) =>
        Promise.resolve(list.map((x) => (/^(SELECT)|\bRETURNING\b/i.test(x.sql.trim()) ? x.all() : x.run()))),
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
  async function submit(
    cookie: string,
    photo: ArrayBuffer,
    submission: string,
    taken_at?: string,
    day = false,
  ) {
    return newYearApi(
      new Request(origin + service + (day ? "" : "/gallery"), {
        method: "POST",
        headers: {
          origin,
          cookie,
          "content-type": "image/jpeg",
          "X-NYE-Share": "public",
          "X-NYE-Meta": encodeURIComponent(
            JSON.stringify({
              kind: day ? "photo" : "memory",
              author: "",
              body: "一起吃饭",
              submission: day ? undefined : submission,
              taken_at,
            }),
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
  it("waits for all three sweets, then distinguishes lifting, cooling and overcooking", () => {
    const b = [fresh(), fresh(), fresh()];
    for (let i = 0; i < 70; i++) expect(roastStep(b, 0.358, 0.566, 0.05)).toBe("raw");
    for (let i = 0; i < 30; i++) expect(roastStep(b, 0.84, 0.29, 0.05)).toBe("raw");
    let n = 0;
    while (n++ < 200 && roastStep(b, 0.358, 0.566, 0.05) === "raw") expect(b.every((v) => v.lit)).toBe(false);
    expect(b.every((v) => v.lit)).toBe(true);
    expect(n).toBeGreaterThan(55);
    expect(
      roastStep(
        b.map((v) => ({ ...v })),
        0.84,
        0.29,
        0.05,
      ),
    ).toBe("gold");
    let m = 0;
    while (m++ < 60 && roastStep(b, 0.358, 0.566, 0.05) !== "burnt") continue;
    expect(m).toBeGreaterThan(29);
    expect(m).toBeLessThan(45);
  });
  it("shares skewer results and timed actions once, separates returns, and keeps the device key private", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(night + 50000);
    const { db, call } = testWall();
    const owner = "cmi_nye26=" + crypto.randomUUID();
    const one = {
      receipt: crypto.randomUUID(),
      author: "小木",
      recipe: {
        start: night + 1100,
        colors: thread(0, [1, 2, 3]),
        chat: true,
        result: "gold",
        steps: [
          ["take", 0],
          ["in", 80],
          ["out", 4012],
          ["in", 4235],
          ["ready", 8265],
          ["out", 8902],
          ["gold", 8902],
        ],
      },
    };
    const give = (result: string, steps: unknown[]) =>
      call(owner, "/roast", {
        ...one,
        receipt: crypto.randomUUID(),
        recipe: { ...one.recipe, result, steps },
      });
    expect(
      (
        await give("gold", [
          ["take", 0],
          ["gold", 100],
        ])
      ).status,
    ).toBe(422);
    for (let i = 0; i < 2; i++) {
      const saved = await call(owner, "/roast", one);
      expect(saved.status).toBe(200);
      const report = await saved.json() as TrayUpdate;
      expect(report.tray).toMatchObject({ gold: 1, burnt: 0, roasts: 1 });
      expect(JSON.stringify(report)).not.toContain(one.receipt);
    }
    const first = await (await call(owner)).json() as TrayUpdate;
    expect(
      (
        await give("back", [
          ["take", 0],
          ["in", 80],
          ["back", 850],
        ])
      ).status,
    ).toBe(200);
    const after = await (await call(owner)).json() as TrayUpdate&{roasts:number};
    expect(after.fire.until).toBe(first.fire.until);
    expect(after.roasts).toBe(1);
    expect(
      (
        await give("burnt", [
          ["take", 0],
          ["in", 70],
          ["ready", 8042],
          ["burnt", 9920],
        ])
      ).status,
    ).toBe(200);
    const board = await (await call("")).json() as TrayUpdate & {fire:{recent:FireItem[]}};
    expect(board.tray).toMatchObject({ roasts: 2, gold: 1, burnt: 1 });
    expect(board.tray.recent).toHaveLength(3);
    expect(board.fire.recent).toHaveLength(0);
    expect(await (await call("", "/roster")).json()).toMatchObject({names:["小木"]});
    const list = await (await call("", "/stream")).json() as {entries:FireItem[]};
    expect(list.entries).toHaveLength(3);
    const row = list.entries[2];
    expect(row).toMatchObject({ recipe: one.recipe, author: "小木", mine: 0 });
    expect(JSON.stringify(list)).not.toMatch(/receipt|participant|owner/);
    expect((await call("", "/signal/hide", { id: row.id })).status).toBe(403);
    expect((await call(owner, "/signal/hide", { id: row.id })).status).toBe(200);
    expect(await (await call("", "/stream")).json()).toMatchObject({entries:[{kind:"roast"},{kind:"roast"}]});
    db.close();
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
    const { call, db, voice } = testWall();
    const token = (await call("")).headers.get("set-cookie")!.split(";")[0];
    expect(
      (await call(token, "", { kind: "chat", body: "hi", detail: "word-school", author: "CMI" })).status,
    ).toBe(422);
    expect(db.prepare("SELECT * FROM nye_wall").all()).toHaveLength(0);
    expect(db.prepare("SELECT * FROM nye_fire").all()).toHaveLength(0);
    expect(db.prepare("SELECT * FROM nye_budget").all()).toHaveLength(0);
    const bytes = packVoice(new Float32Array(rate));
    expect((await voice(token, bytes.buffer as ArrayBuffer)).status).toBe(201);
    expect((await call(token, "", { kind: "keyword", body: "晚饭", detail: "", author: "CMI" })).status).toBe(
      201,
    );
    expect((await call(token, "", { kind: "chat", body: "hi", detail: "fire-9-8", author: "" })).status).toBe(
      422,
    );
    expect((await call(token, "/air", { topic: "fire-0" })).status).toBe(403);
    expect((await call(token, "/markers")).status).toBe(403);
    expect(await (await call("", "/history")).json()).toMatchObject({
      entries: [{ body: "hi", visible: 1 }],
    });
    expect(await (await call("", "/roster")).json()).toEqual({ total: 1, names: ["CMI"] });
    const rows = ((await (await call("", "/history")).json()) as { entries: Entry[] }).entries;
    expect(rows).toHaveLength(1);
    expect(rows[0].created_ms).toBe(night + 4123);
    expect(
      cueSheet(rows, [{ at: night + 7654, topic: "word-school" }], night, 1050, []).map((x) => x.offsetMs),
    ).toEqual([3073, 7654]);
    expect(cueSheet(rows, [], night, 0, [], true)[0].offsetMs).toBe(4123);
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
    expect((await voice("")).status).toBe(200);
    expect((await call(token, "/photo/1")).status).toBe(404);
    expect((await voice(token)).headers.get("Content-Type")).toBe("audio/wav");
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
      "INSERT INTO nye_wall(kind,body,owner,visible,created_ms,published_ms,object_key) VALUES ('voice','hello','qa',1,?,?,?)",
    );
    for (let i = 0; i < 120; i++) insert.run(night + i, night + i, i + ".wav");
    const board = (await (await call("")).json()) as { entries: Entry[] };
    expect(board.entries).toHaveLength(60);
    const older = (await (await call("", "/history?before=21")).json()) as { entries: Entry[] };
    expect(older.entries).toHaveLength(20);
    expect(older.entries.at(-1)?.id).toBe(1);
    expect(JSON.stringify(older)).not.toMatch(/owner|object_key/);
    expect(await (await call("", "/roster")).json()).toEqual({ total: 1, names: [] });
    db.close();
  });
  it("keeps all seven programme boundaries on Chiang Mai time in both zones", () => {
    expect(schedule.map((s) => s.time)).toEqual([
      "10:00",
      "13:00",
      "16:00",
      "18:00",
      "19:00",
      "19:30",
      "00:00",
    ]);
    expect(schedule.map((s) => eventClock(s.at, true))).toEqual([
      "11:00",
      "14:00",
      "17:00",
      "19:00",
      "20:00",
      "20:30",
      "01:00",
    ]);
    for (const [i, s] of schedule.entries()) {
      expect(moment(s.at - 1)).toBe(i - 1);
      expect(moment(s.at)).toBe(i);
    }
    expect(remaining(bells - 1000)).toBe("00:00:01");
    expect(remaining(finish)).toBe("00:00:00");
    expect(partyClock(bells - 1)).toBe("00:00:01");
    expect(partyClock(bells)).toBe("+00:00:00");
    expect(partyClock(bells + 3661999)).toBe("+01:01:01");
    expect(partyClock(finish)).toBe("+24:00:00");
  });
  it("keeps photo capture dates separate from the server clock on both walls and in the public timeline", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const t = night + 3600000;
    vi.setSystemTime(t);
    const { call, submit, images, db } = testWall();
    const owner = (await call("")).headers.get("set-cookie")!.split(";")[0];
    const jpg = cleanPhoto(
      await sharp({ create: { width: 20, height: 20, channels: 3, background: "#eee" } })
        .jpeg()
        .toBuffer(),
    );
    for (const value of ["2026-02-29", "2026-01-31T24:12", "2026-08-30T04:20Z", "07/10/26"]) {
      expect((await submit(owner, jpg, crypto.randomUUID(), value)).status).toBe(422);
    }
    expect(images.size).toBe(0);
    const old = "2026-07-10T16:37";
    expect((await submit(owner, jpg, crypto.randomUUID(), old, true)).status).toBe(201);
    expect((await submit(owner, jpg, crypto.randomUUID(), "2025-12-31")).status).toBe(201);
    expect(await (await call("")).json()).toMatchObject({ entries: [{ taken_at: old, created_ms: t }] });
    expect(await (await call("", "/gallery?kind=memory")).json()).toMatchObject({
      entries: [{ taken_at: "2025-12-31" }],
    });
    expect(await (await call("", "/stream")).json()).toMatchObject({
      entries: [
        { kind: "memory", taken_at: "2025-12-31", at: t },
        { kind: "photo", taken_at: old, at: t },
      ],
    });
    db.close();
  });
  it("requires explicit publication, preserves the full text once, and withdraws it from both audiences", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(night + 60000);
    const { call, db } = testWall();
    const owner = (await call("")).headers.get("set-cookie")!.split(";")[0];
    const body = "明年见！\n\n" + "团聚".repeat(3000);
    const letter = { receipt: crypto.randomUUID(), author: "CMI", year: "2027", body, publish: true };
    for (const patch of [
      { publish: false },
      { publish: undefined },
      { year: "2028" },
      { body: "   " },
      { body: "a".repeat(10001) },
      { clips: [] },
    ]) {
      expect((await call(owner, "/letters", { ...letter, ...patch })).status).toBe(422);
    }
    expect(await (await call("", "/letters")).json()).toMatchObject({ entries: [] });
    for (let i = 0; i < 2; i++)
      expect(await (await call(owner, "/letters", letter)).json()).toEqual({ id: 1 });
    expect(await (await call(owner, "/letters")).json()).toMatchObject({
      more: false,
      entries: [{ mine: 1, body, author: "CMI", year: "2027" }],
    });
    expect(await (await call("", "/stream")).json()).toMatchObject({
      entries: [{ mine: 0, body, kind: "letter", detail: "2027" }],
    });
    expect((await call("", "/signal/hide", { id: 1 })).status).toBe(403);
    expect((await call(owner, "/signal/hide", { id: 1 })).status).toBe(200);
    for (const endpoint of ["/letters", "/stream"])
      expect(await (await call("", endpoint)).json()).toMatchObject({ entries: [] });
    expect((await call(owner, "/letters", letter)).status).toBe(409);
    db.close();
  });
  it("preserves words, paragraph breaks and emoji in letter images", () => {
    const measure = (s: string) => Array.from(s).length;
    expect(linesOf("你好👋🏽\n\nCMI Friends", measure, 7)).toEqual(["你好👋🏽", "", "CMI ", "Friends"]);
    expect(linesOf("🌏🤝共同在场", measure, 2).join("")).toBe("🌏🤝共同在场");
  });
  it("keeps one chronological fire without storing private letter contents, caps the burn and relights after a pause", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const t = night + 1170 * 60000;
    vi.setSystemTime(t);
    const { call, db } = testWall();
    const home = await call("");
    const cookie = home.headers.get("set-cookie")!.split(";")[0];
    expect(await home.json()).toMatchObject({ fire: { total: 0, sticks: 0, until: t + 900000 } });
    const letter = { kind: "letter", author: "Sky", receipt: crypto.randomUUID() };
    expect((await call(cookie, "/signal", { ...letter, body: "only mine" })).status).toBe(422);
    for (let n = 0; n < 2; n++) expect((await call(cookie, "/signal", letter)).status).toBe(200);
    await call(cookie, "", { kind: "wish", author: "Sky", body: "灯火" });
    await call(cookie, "", { kind: "sign", author: "Sky", body: "" });
    const board = (await (await call("")).json()) as {
      fire: import("../app/modules/new-year/live-model").FireState;
    };
    expect(board.fire).toMatchObject({ total: 3, sticks: 1, until: t + 1500000 });
    expect(board.fire.recent.map((a: { kind: string }) => a.kind)).toEqual(["sign", "wish", "letter"]);
    expect(JSON.stringify(board.fire)).not.toMatch(/owner|receipt|points|only mine|fire_key/);
    expect(
      ((await (await call("", "/stream?before=2")).json()) as { entries: unknown[] }).entries,
    ).toMatchObject([{ id: 1, kind: "letter", mine: 0, body: "" }]);
    expect((await call("", "/signal/hide", { id: 1 })).status).toBe(403);
    expect((await call(cookie, "/signal/hide", { id: 1 })).status).toBe(200);
    expect((await call(cookie, "/edit", { id: 1, action: "remove" })).status).toBe(200);
    expect(await (await call("")).json()).toMatchObject({ fire: { total: 1, recent: [{ kind: "sign" }] } });
    for (let i = 0; i < 7; i++) await call(cookie, "", { kind: "wish", author: "", body: "hello" });
    expect(await (await call("")).json()).toMatchObject({ fire: { until: t + 1800000 } });
    vi.setSystemTime(t + 2400000);
    await call(cookie, "", { kind: "wish", author: "Sky", body: "hi" });
    expect(await (await call("")).json()).toMatchObject({ fire: { until: t + 2700000 } });
    db.close();
  });

  it("reserves autoplay for a selected playlist and only accepts completion for its current film", () => {
    const origin = "https://cmi.community";
    const [youtube, bili] = films.map((f) => f.id);
    const url = new URL(playerUrl(youtube, origin, true));
    expect(url.searchParams.get("origin")).toBe(origin);
    expect(url.searchParams.get("enablejsapi")).toBe("1");
    expect(new URL(playerUrl(bili, origin, true)).searchParams.get("autoplay")).toBe("1");
    expect(playerUrl(bili, origin, false)).toBe(videoUrl(bili, true));
    for (const info of [-1, 1, 2, 3, 5, "0", null])
      expect(filmEnded(youtube, { event: "onStateChange", info })).toBe(false);
    expect(filmEnded(youtube, JSON.stringify({ event: "onStateChange", info: 0 }))).toBe(true);
    expect(
      filmEnded(youtube, {
        event: "infoDelivery",
        info: { playerState: 0, videoData: { video_id: "other" } },
      }),
    ).toBe(false);
    expect(filmEnded(youtube, { event: "infoDelivery", info: { playerState: 0 } })).toBe(true);
    expect(filmEnded(bili, { type: "ended", bvid: bili })).toBe(true);
    expect(filmEnded(bili, { type: "ended", bvid: "other" })).toBe(false);
    for (const raw of ["bad", null, { event: "onStateChange", info: 0 }, { type: "pause" }])
      expect(filmEnded(bili, raw)).toBe(false);
  });
  it("persists repeated applause separately from messages and deduplicates retried batches", () => {
    const { db, room, reopen } = testRoom();
    const batch = { type: "cheer", count: 100, receipt: crypto.randomUUID() };
    for (const count of [0, 0.5, 101, "2", -1])
      expect(room.cheer({ ...batch, count }, night)).toBeUndefined();
    expect(room.cheer({ ...batch, receipt: "bad" }, night)).toBeUndefined();
    expect(room.cheer(batch, night)).toMatchObject({ added: true, hearts: 100 });
    const next = reopen();
    expect(next.cheer(batch, night + 1000)).toMatchObject({ added: false, hearts: 100 });
    expect(next.cheer({ ...batch, count: 1, receipt: crypto.randomUUID() }, night + 2000)?.hearts).toBe(101);
    expect(reopen().page("guest")).toMatchObject({ total: 0, hearts: 101, entries: [] });
    db.close();
  });
  it("recovers multiline room history across restarts, hides owner keys and deduplicates retries", () => {
    const { db, room, reopen } = testRoom();
    const body = "清迈，晚安。\n明天见！";
    const notes = words.filter((w) => w.souvenir);
    expect(notes.map((w) => w.id)).toEqual(["nomads", "wildfire", "nomaday", "supper"]);
    function say(b = body, detail = "word-supper-1") {
      return JSON.stringify({
        type: "say",
        receipt: crypto.randomUUID(),
        share: true,
        body: b,
        author: "CMI",
        detail,
      });
    }
    const t = night + 1099;
    for (const value of ["a\u0002b", "x".repeat(501), "\n "])
      expect(room.send(say(value), "abc", t)).toBeUndefined();
    for (const wrong of [finish, night - 1]) expect(room.send(say(), "abc", wrong)).toBeUndefined();
    expect(room.send(say(body, "fire-9-8"), "abc", t)).toBeUndefined();
    expect(room.send(say().replace("true", "false"), "abc", t)).toBeUndefined();
    for (const note of notes)
      expect(room.send(say(body, "word-" + note.id + "-2"), "abc", t)?.duplicate).toBe(false);
    const last = say();
    const id = room.send(last, "abc", t)!.row.id;
    const next = reopen();
    expect(next.send(last, "abc", t + 60000)).toMatchObject({
      duplicate: true,
      row: { id, body, created_ms: t, published_ms: t },
    });
    const page = next.page("b");
    expect(page.entries[0].mine).toBe(0);
    expect(page.total).toBe(5);
    expect(JSON.stringify(page)).not.toMatch(/owner|receipt|abc/);
    expect(
      withChat(
        {
          entries: [],
          open: true,
          direct: true,
          fire: { now: t, total: 0, sticks: 0, until: null, recent: [] },
        },
        page.entries,
      ).fire,
    ).toMatchObject({ total: 5, sticks: 1, until: t + 780000 });
    expect(next.remove(id, "other", false)).toBe(false);
    expect(next.remove(id, "abc", false)).toBe(true);
    expect(next.send(last, "abc", t)).toBeUndefined();
    expect(next.remove(id - 1, "other", true)).toBe(true);
    for (let i = 0; i < 120; i++) next.send(say(), "abc", t + i);
    const first = reopen().page("abc");
    expect(first).toMatchObject({ more: true, total: 123 });
    expect(first.entries).toHaveLength(60);
    let sky: typeof first.entries = [];
    for (const row of first.entries.slice().reverse()) {
      sky = chatHistory(sky, { type: "post", row, total: first.total }, 12);
    }
    expect(sky).toEqual(first.entries.slice(0, 12));
    expect(liveWindow).toBeLessThan(first.total);
    expect(
      withChat(
        {
          entries: [],
          open: true,
          direct: true,
          fire: { now: t, total: 1, sticks: 0, kindling: 3, until: null, recent: [] },
        },
        sky.slice(0, 2),
      ).fire?.sticks,
    ).toBe(1);
    const rest = reopen().page("abc", first.entries.at(-1)!.id, 100);
    expect(rest.entries).toHaveLength(63);
    expect(rest.entries[0].mine).toBe(1);
    expect(rest.entries.every((row) => row.id !== id && row.id !== id - 1)).toBe(true);
    db.close();
  });
  it("keeps every story and its follow-ups identifiable through broadcast, chat and replay", () => {
    const { db, room, reopen } = testRoom();
    const prompts = [new Set<string>(), new Set<string>()];
    expect(stories).toHaveLength(50);
    expect(new Set(stories.map((s) => s.theme))).toEqual(new Set(topics.keys()));
    for (const { id, title, questions } of stories) {
      expect(questions).toHaveLength(3);
      for (const [k, pair] of [title, ...questions].entries()) {
        const key = k === 0 ? id : id + "-" + (k - 1);
        expect(fireTopic.parse(key)).toBe(key);
        pair.forEach((label, i) => {
          expect(label.trim()).toBeTruthy();
          expect(promptLabel(key, i === 0)).toBe(label);
          prompts[i].add(label);
        });
      }
    }
    expect(prompts.map((set) => set.size)).toEqual([200, 200]);
    for (const invalid of ["story-00", "story-51", "story-9", "story-10-3", "story-01-0-1"])
      expect(fireTopic.safeParse(invalid).success).toBe(false);
    const say = JSON.stringify({
      type: "say",
      receipt: crypto.randomUUID(),
      share: true,
      author: "CMI",
      body: "一起",
      detail: "story-50-2",
    });
    expect(room.send(say, "abc", night)?.duplicate).toBe(false);
    expect(reopen().page("abc").entries[0].detail).toBe("story-50-2");
    db.close();
  });
  it("draws a full deck before repeating, including across resets and invalid saved state", () => {
    let saved = '["invalid","story-00"]';
    vi.stubGlobal("sessionStorage", {
      getItem: () => saved,
      setItem: (_: string, value: string) => {
        saved = value;
      },
    });
    try {
      let last = "fire-0";
      for (let cycle = 0; cycle < 3; cycle++) {
        const ids = new Set<string>();
        for (let i = 0; i < 50; i++) {
          const next = drawStory(last);
          expect(next).not.toEqual(last);
          ids.add(next);
          last = next;
        }
        expect(ids).toEqual(new Set(stories.map((s) => s.id)));
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("gives every fireside prompt three bilingual follow-ups", () => {
    expect(topics).toHaveLength(6);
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
  it("publishes remotely without review while protecting private fields and withdrawal", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(night + 10000);
    const { db, call } = testWall();
    const value = { kind: "wish", body: "你好，2027", author: "" };
    const r = await call("", "", value);
    expect(r.status).toBe(201);
    const mine = r.headers.get("set-cookie")!.split(";")[0];
    expect(await r.json()).toEqual({ id: 1, visible: 1 });
    const first = await (await call(mine)).json();
    expect(first).toMatchObject({ entries: [{ body: value.body, mine: 1, visible: 1 }] });
    expect(JSON.stringify(first)).not.toMatch(/owner|object_key/);
    expect(await (await call("")).json()).toMatchObject({
      entries: [{ body: value.body, mine: 0, visible: 1 }],
      direct: true,
      onsite: false,
    });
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
    expect(await (await call("", s)).json()).toMatchObject({ total: 14, more: true });
    expect(await (await call("")).json()).toMatchObject({ fire: { total: 14, sticks: 8 } });
    expect((await call("", s + "&filter=all")).status).toBe(403);
    expect((await call("", "/gallery/1")).status).toBe(200);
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
    expect(((await (await call("", "/stream")).json()) as { entries: unknown[] }).entries).toHaveLength(14);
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
