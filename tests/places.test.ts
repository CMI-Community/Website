import { afterEach, describe, expect, it, vi } from "vitest";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { readNote } from "../app/modules/places/notes";
import { placesApi } from "../workers/places-api";
import { linkedPlaces, places, related, searchSite, thread } from "../app/modules/places/store.server";
import { filterPlaces, mapsFor } from "../app/modules/places/model";

function fixture() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations")
    .filter((s) => s.endsWith(".sql"))
    .sort())
    db.exec(readFileSync("migrations/" + f, "utf8"));
  class Statement {
    constructor(
      readonly query: string,
      readonly values: SQLInputValue[] = [],
    ) {}
    bind(...args: SQLInputValue[]) {
      return new Statement(this.query, args);
    }
    first() {
      return db.prepare(this.query).get(...this.values) ?? null;
    }
    all() {
      return { results: db.prepare(this.query).all(...this.values) };
    }
  }
  const env = {
    APP_ENV: "staging",
    PLACE_VOTE_SECRET: crypto.randomUUID(),
    PLACE_TRAFFIC: { limit: () => ({ success: true }) },
    DB: { prepare: (s: string) => new Statement(s), batch: (s: Statement[]) => s.map((x) => x.all()) },
  } as unknown as CloudflareEnv;
  const origin = "https://places.example";
  const call = (path: string, body?: unknown, ip = "192.0.2.1", from = origin) =>
    placesApi(
      new Request(origin + "/api/v1/" + path, {
        method: body === undefined ? "GET" : "POST",
        headers: { origin: from, "CF-Connecting-IP": ip, "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
      env,
      {} as ExecutionContext,
    );
  return { db, env, call };
}
afterEach(() => vi.unstubAllGlobals());
describe("community map", () => {
  it("preserves every legacy ID, bilingual feature and destination", async () => {
    const { db, env } = fixture();
    const list = await places(env.DB);
    const original = JSON.parse(readFileSync("app/modules/places/places.json", "utf8"));
    expect(list).toHaveLength(133);
    const all = list.flatMap((p) => p.tags);
    for (const [i, p] of list.entries()) {
      expect(p.id).toBe(original[i].id);
      expect(p.title).toBe(original[i].title);
      expect(p.note).toBe(original[i].note || "");
      expect(p.zh && p.en && p.tags.length && p.terms.length).toBeTruthy();
      expect(p.recommendation || p.met).toBe("");
      expect(p.tags.every((t) => t.includes("|") && all.filter((x) => x === t).length > 1)).toBe(true);
      const params = new URL(mapsFor(p).route).searchParams;
      expect(params.get("destination_place_id")).toBe(original[i].placeId ?? null);
      if (!p.placeId) expect(params.get("destination")).toBe(original[i].center);
    }
    expect(db.prepare("pragma foreign_key_check").all()).toHaveLength(0);
    db.close();
  });
  it("shares multilingual, ranked, intent-aware discovery with global search", async () => {
    const { db, env } = fixture();
    const list = await places(env.DB);
    for (const term of [
      "燕窝",
      "燕窩",
      "bird's nest",
      "BIRD’S NEST",
      "bird nest",
      "รังนก",
      "哪里有燕窝",
      "清邁哪裡能買到燕窩",
      "where can I get some bird’s nest",
      "我想买燕窝",
    ]) {
      expect(filterPlaces(list, term)[0].id).toBe(118);
      expect((await searchSite(env.DB, term, false)).matches[0].href).toBe("/map/118");
    }
    for (const term of ["洗发水", "conditioner", "精油", "护发素", "where can I buy shampoo"]) {
      expect(filterPlaces(list, term).map((p) => p.id)).toEqual(expect.arrayContaining([82, 92]));
    }
    expect(filterPlaces(list, "家电").map((p) => p.id)).toContain(5);
    expect(filterPlaces(list, "彩电").map((p) => p.id)).not.toContain(18);
    expect(filterPlaces(list, "艺术村", "shop").map((p) => p.id)).toEqual([34]);
    expect(filterPlaces(list, "艺术村", "life")).toHaveLength(0);
    expect(filterPlaces(list, "cmi STUDIO")[0].id).toBe(1);
    expect(filterPlaces(list, "L'Opera")[0].id).toBe(51);
    db.close();
  });
  it("links public activities in both directions and obeys the source publication state", async () => {
    const { db, env } = fixture();
    const id = "cmi-dinner-club-01-niulai-screening";
    expect(await linkedPlaces(env.DB, "event", id)).toEqual([{ id: 1, title: "CMI studio" }]);
    expect(await related(env.DB, 1)).toEqual([]);
    const media = "event-poster-" + id;
    db.prepare("UPDATE media_assets SET status='ready' WHERE id=?").run(media);
    db.prepare("UPDATE event_media SET verified_at=CURRENT_TIMESTAMP,storage='private' WHERE media_id=?").run(
      media,
    );
    expect(await related(env.DB, 1)).toMatchObject([{ key: "event:" + id }]);
    expect((await searchSite(env.DB, "牛来", false)).matches.map((x) => x.href)).toContain("/map/1");
    expect((await searchSite(env.DB, "3D", false)).others.map((x) => x.href)).toContain("/events/" + id);
    db.prepare("UPDATE content_entries SET status='archived' WHERE id=?").run(id);
    expect((await searchSite(env.DB, "牛来", false)).matches).toHaveLength(0);
    expect(await related(env.DB, 1)).toEqual([]);
    db.close();
  });
  it("imports only the matching nonempty personal note into the editor", () => {
    const p = { id: 118, title: "店" };
    const raw = {
      format: "cmi-place-notes/1",
      rows: [{ ...p, met: "2019", recommendation: "  第一次来。  ", recommendationEn: "", terms: ["extra"] }],
    };
    expect(readNote(raw, p)).toEqual({ met: "2019", recommendation: "第一次来。" });
    expect(readNote(raw, { ...p, id: 45 })).toBe(null);
    expect(readNote(raw, { ...p, title: "不同店" })).toBe(null);
    expect(readNote({ ...raw, rows: [...raw.rows, ...raw.rows] }, p)).toBe(null);
    expect(readNote({ ...raw, rows: [{ ...p, met: "a".repeat(81) }] }, p)).toBe(null);
    expect(readNote({ ...raw, rows: [{ ...p, recommendation: 123 }] }, p)).toBe(null);
  });
  it("deduplicates votes per network and place, including equivalent IPv6 representations", async () => {
    const { call, db } = fixture();
    for (const [ip, n] of [
      ["2001:db8::1", 1],
      ["2001:db8:0::1", 1],
      ["192.0.2.1", 2],
      ["::ffff:192.0.2.1", 2],
    ] as const)
      expect(await (await call("places/1/vote", {}, ip)).json()).toEqual({ votes: n, voted: true });
    expect(await (await call("places/2/vote", {})).json()).toEqual({ votes: 1, voted: true });
    const output = await (await call("places/1")).text();
    expect(output).not.toMatch(/terms|voter|192\.0\.2/);
    expect(JSON.parse(output).place.voted).toBe(true);
    expect(JSON.stringify(db.prepare("SELECT * FROM place_votes").all())).not.toContain("192.0.2");
    expect((await call("places/9999/vote", {})).status).toBe(404);
    expect((await call("places/1/vote", {}, "192.0.2.1", "https://evil.example")).status).toBe(403);
    db.close();
  });
  it("only returns visible plain messages and enforces length, origin, burst limits and pagination", async () => {
    const { call, db, env } = fixture();
    const path = "places/1/comments";
    for (const body of ["  ", "\u200b", "x".repeat(801), 123])
      expect((await call(path, { body })).status).toBe(422);
    expect((await call(path, { body: "hello", hidden: 1 })).status).toBe(422);
    expect((await call(path, { body: "ok", name: "x".repeat(33) })).status).toBe(422);
    const result = await call(path, { body: "  <b>A</b>  " });
    expect(await result.json()).toMatchObject({ comments: 1, message: { body: "<b>A</b>", name: "" } });
    for (let i = 0; i < 3; i++) expect((await call(path, { body: "ok" + i, name: "清迈" })).status).toBe(201);
    expect((await call(path, { body: "again" })).status).toBe(429);
    db.exec("UPDATE place_messages SET hidden=1 WHERE id=1");
    expect((await places(env.DB))[0].comments).toBe(3);
    for (let i = 0; i < 20; i++)
      db.prepare("INSERT INTO place_messages(place_id,body) VALUES(1,?)").run("row" + i);
    const first = await thread(env.DB, 1);
    expect(first.more).toBe(true);
    const last = await thread(env.DB, 1, first.messages.at(-1)!.id);
    expect(last.messages.map((x) => x.body)).toEqual(["ok2", "ok1", "ok0"]);
    expect(last.more).toBe(false);
    db.close();
  });
  it("keeps AI a non-writing admin suggestion with an isolated key", async () => {
    const { suggest } = await import("../workers/places-api");
    const { env, db } = fixture();
    const facts = { title: "A", category: "shop", facts: "A bookshop with a café" };
    await expect(suggest(env, facts)).rejects.toMatchObject({ status: 503 });
    const draft = {
      zh: "有咖啡的书店",
      en: "Bookshop with a café",
      terms: ["书", "books"],
      tags: ["书店|Bookshops"],
    };
    const fetcher = vi.fn(() =>
      Promise.resolve(
        Response.json({ output: [{ content: [{ type: "output_text", text: JSON.stringify(draft) }] }] }),
      ),
    );
    vi.stubGlobal("fetch", fetcher);
    expect(await (await suggest({ ...env, PLACE_AI_KEY: "synthetic" }, facts)).json()).toEqual(draft);
    expect(db.prepare("SELECT count(*) n FROM community_places WHERE version>1").get()).toMatchObject({
      n: 0,
    });
    db.close();
  });
});
