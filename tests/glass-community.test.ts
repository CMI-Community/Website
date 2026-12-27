import { afterEach, describe, expect, it, vi } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { defaultLook } from "../app/modules/welcome/poem/share";
import { propUrl } from "../app/modules/welcome/poem/objects";
import {
  asPiece,
  looks,
  matchDesign,
  resolveDesign,
  styles,
  suggestDesigns,
} from "../app/modules/welcome/poem/looks";
import { existsSync, readFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { knitCap } from "../workers/glass-knit";
import { address, glassApi } from "../workers/glass-api";
import { picture } from "../workers/glass-pixels";
import { icon, styleGlass } from "../workers/glass-ai";

const origin = "https://glass.example";
const request = (ip: string, url = "", post = false) =>
  new Request(origin + "/api/glass/" + url, {
    method: post ? "POST" : "GET",
    headers: { origin, "X-Glass": "1", "CF-Connecting-IP": ip },
  });
function environment() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("migrations/0010_glass_community.sql", "utf8"));
  const ok = { limit: () => ({ success: true }) };
  const env = {
    GLASS_READ: ok,
    GLASS_CHANGE: ok,
    GLASS_STYLE: ok,
    GLASS_TRAFFIC: ok,
    GLASS_VOTE_SECRET: crypto.randomUUID(),
    APP_ENV: "staging",
    DB: {
      prepare: (sql: string) => ({
        bind: (...values: (number | string)[]) => {
          const statement = db.prepare(sql);
          return {
            first: () => statement.get(...values),
            run: () => statement.run(...values),
            all: () => ({ results: statement.all(...values) }),
            batch: () => {
              const results = statement.all(...values);
              const meta = db.prepare("SELECT changes() AS changes").get();
              return { results, meta };
            },
          };
        },
      }),
      batch: (queries: { batch: () => unknown }[]) => queries.map((q) => q.batch()),
    },
  } as unknown as CloudflareEnv;
  return { db, env };
}

describe("anonymous glass studio", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("normalizes addresses, ignores forwarded headers and requires an edge address outside local development", () => {
    const { env, db } = environment();
    expect(address(request("2001:db8:0:0::a"), env)).toBe("2001:db8::a");
    expect(address(request("::ffff:192.0.2.5"), env)).toBe("192.0.2.5");
    expect(() =>
      address(new Request(origin, { headers: { "X-Forwarded-For": "192.0.2.5" } }), env),
    ).toThrow();
    db.close();
  });
  it("stores one vote per work and address across clients and refuses unavailable items", async () => {
    const { db, env } = environment();
    const [a, b, c] = Array.from({ length: 3 }, () => crypto.randomUUID());
    for (const id of [a, b, c])
      db.prepare("INSERT INTO glass_items(id,kind,creator,fingerprint,created) VALUES(?,?,'author',?,1)").run(
        id,
        id === c ? "prop" : "work",
        id,
      );
    const cast = async (id: string, ip = "192.0.2.1") =>
      glassApi(request(ip, "works/" + id + "/up", true), env);
    expect(await (await cast(a)).json()).toEqual({ votes: 1, voted: true, added: true });
    expect(await (await cast(a, "::ffff:192.0.2.1")).json()).toEqual({ votes: 1, voted: true, added: false });
    expect(await (await cast(a, "192.0.2.2")).json()).toMatchObject({ votes: 2, added: true });
    expect(await (await cast(b)).json()).toMatchObject({ votes: 1, added: true });
    expect((await cast(c)).status).toBe(404);
    db.prepare("UPDATE glass_items SET status='hidden' WHERE id=?").run(a);
    expect((await cast(a)).status).toBe(404);
    const list = await glassApi(request("192.0.2.1", "works"), env);
    const body = await list.text();
    expect(JSON.parse(body)).toMatchObject({ items: [{ id: b, voted: true, votes: 1 }], next: null });
    expect(body).not.toMatch(/192\.0|creator|fingerprint/);
    db.prepare("UPDATE glass_quotas SET used=18 WHERE bucket LIKE 'up:%:m'").run();
    expect((await cast(b)).status).toBe(429);
    const alien = request("192.0.2.1", "works/" + b + "/up", true);
    alien.headers.set("Origin", "https://another.example");
    expect((await glassApi(alien, env)).status).toBe(403);
    db.close();
  });
  it("accepts only a fixed-size nonempty canvas, producing a fresh PNG", async () => {
    const size = 320 * 256 * 4;
    const read = (n: number, value = 250) =>
      picture(
        new Request(origin, {
          method: "POST",
          headers: { "Content-Type": "application/octet-stream" },
          body: new Uint8Array(deflateSync(new Uint8Array(n).fill(value))),
        }),
        false,
      );
    const bytes = await read(size);
    expect([...new Uint8Array(bytes, 0, 4)]).toEqual([137, 80, 78, 71]);
    expect(new DataView(bytes).getUint32(16)).toBe(320);
    expect(new DataView(bytes).getUint32(20)).toBe(256);
    await expect(read(size + 1)).rejects.toMatchObject({ status: 400 });
    await expect(read(size - 1)).rejects.toMatchObject({ status: 400 });
    await expect(read(size, 0)).rejects.toMatchObject({ status: 400 });
  });
  it("keeps only constrained model colors and numeric hat geometry", () => {
    const svg = knitCap({
      wool: "#60bea6",
      trim: '" onload="alert(1)',
      lining: "#ffffff",
      ears: "pointed",
      detail: "flower",
      earHeight: 110,
      earSpread: 90,
      angle: 210,
    });
    expect(svg).toContain("#60bea6");
    expect(svg).toContain("rotate(9 200 184)");
    expect(svg).not.toContain("onload");
  });
  it("resolves the four local variants of 410 designs without trusting IDs or saved dimensions", () => {
    expect(new Set(looks.map((l) => l.code)).size).toBe(410);
    expect(looks.filter((l) => l.section === "face")).toHaveLength(160);
    expect(looks.filter((l) => l.section === "decor")).toHaveLength(250);
    for (const look of looks) {
      const urls = new Set<string>();
      for (const s of styles) {
        const piece = asPiece(look, s.id);
        const url = propUrl(piece.id);
        urls.add(url);
        expect(resolveDesign(piece.id)).toEqual(piece);
        expect(existsSync("public" + url)).toBe(true);
      }
      expect(urls.size).toBe(4);
    }
    expect(resolveDesign("lib-ink-000")).toBeUndefined();
    expect(resolveDesign("lib-../-1f604")).toBeUndefined();
    expect(matchDesign("国宝", "face", "", "pop")?.id).toBe("lib-pop-1f43c");
    expect(matchDesign("violin", "object", "")?.id).toBe("lib-soft-1f3bb");
    expect(matchDesign("红色的小提琴", "object", "🎻")).toBeUndefined();
    expect(suggestDesigns("🎸和望远镜")).toEqual(
      expect.arrayContaining([
        ["吉他", "object"],
        ["望远镜", "object"],
      ]),
    );
  });
  it("uses only the library when cloud styling has no dedicated key", async () => {
    const network = vi.fn();
    vi.stubGlobal("fetch", network);
    const generate = vi.fn();
    const cfg = { local: false };
    const demo = await styleGlass(cfg, defaultLook, [], generate);
    expect(demo.matches.map(({ head, item }) => head + ":" + item.id).sort()).toEqual(
      ["0:chef", "0:wok", "0:😄", "1:beret", "1:bow", "1:brush", "2:laptop", "2:shades"].sort(),
    );
    const external = {
      id: crypto.randomUUID(),
      name: "榕树灯",
      slot: "object" as const,
      kind: "prop" as const,
    };
    const example = await styleGlass(
      cfg,
      "左边拿吉他，中间是熊猫，右边拿榕树灯。",
      [external],
      generate,
      "paint",
    );
    expect(example.matches.map(({ head, item }) => head + ":" + item.id)).toEqual([
      "0:lib-paint-1f3b8",
      "1:lib-paint-1f43c",
      "2:" + external.id,
    ]);
    const all = await styleGlass(cfg, "三个人都戴墨镜", [], generate);
    expect(all.matches.map((m) => m.head)).toEqual([0, 1, 2]);
    await expect(styleGlass(cfg, "没有这样的道具", [], generate)).rejects.toMatchObject({ status: 422 });
    expect(generate).not.toHaveBeenCalled();
    expect(network).not.toHaveBeenCalled();
  });
  it("styles supported faces and instruments without generating or publishing duplicates", async () => {
    const choices = [
      { head: "middle", name: "熊猫", slot: "face", symbol: "🐼" },
      { head: "right", name: "小提琴", slot: "object", symbol: "🎻" },
    ];
    vi.stubGlobal("fetch", async () => Response.json({ message: { content: JSON.stringify({ choices }) } }));
    const generate = vi.fn();
    const auto = await styleGlass({ local: true }, "线描风，中间熊猫，右边拿小提琴", [], generate);
    expect(auto.matches.map((m) => [m.head, m.item.id])).toEqual([
      [1, "lib-ink-1f43c"],
      [2, "lib-ink-1f3bb"],
    ]);
    const explicit = await styleGlass({ local: true }, "中间熊猫，右边拿小提琴", [], generate, "paint");
    expect(explicit.matches.map((m) => m.item.id)).toEqual(["lib-paint-1f43c", "lib-paint-1f3bb"]);
    expect(generate).not.toHaveBeenCalled();
  });
  it("reuses shared props, resolves a missing item once and constrains its drawing", async () => {
    const fresh = { id: crypto.randomUUID(), slot: "object" as const, name: "榕树灯", kind: "ai" as const };
    const library = { ...fresh, id: crypto.randomUUID(), name: "纸鹤", kind: "prop" as const };
    const resolve = vi.fn(async () => fresh);
    const choices = ["left", "middle", "right"].map((head, i) => ({
      head,
      name: i ? "榕树灯" : "纸鹤",
      symbol: "",
      slot: "object",
    }));
    vi.stubGlobal("fetch", async () => Response.json({ message: { content: JSON.stringify({ choices }) } }));
    const result = await styleGlass({ local: true }, "左边拿纸鹤，另两人拿榕树灯", [library], resolve);
    expect(result.matches.map((m) => m.item.id)).toEqual([library.id, fresh.id, fresh.id]);
    expect(resolve).toHaveBeenCalledTimes(1);
    const svg = await icon({ local: true }, "小提琴", "object", "🎻");
    expect(svg).toContain("🎻");
    expect(svg).not.toContain("script");
  });
});
