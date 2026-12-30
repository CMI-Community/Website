import { address } from "../../../workers/glass-api";
import { HttpError } from "../../../workers/lib/http";
import { listPhotos, listSeries } from "../community-content/content-repository.server";
import { listPublicEvents } from "../activities/event-public";
import { publicBlogSearchEntries } from "../blog/blog-repository.server";
import { filterPlaces, intro, normalize, pathFor, words, type Message, type Place } from "./model";

export async function actorKey(request: Request, env: CloudflareEnv, purpose: "vote" | "limit") {
  const ip = address(request, env);
  const secret = env.PLACE_VOTE_SECRET || env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 24) throw new HttpError(503, "SETUP", "暂时无法互动。");
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const value = await crypto.subtle.sign("HMAC", key, encoder.encode("cmi/places/v1/" + purpose + "/" + ip));
  return Array.from(new Uint8Array(value), (v) => v.toString(16).padStart(2, "0")).join("");
}

type Stored = Omit<Place, "tags" | "terms" | "voted"> & { tags: string; terms: string; voted: number };
const SELECT = `SELECT p.id,title,category,google_id AS placeId,photo,original_note AS note,
  lat,lng,point_source AS pointSource,intro_zh AS zh,intro_en AS en,tags,terms,
  recommendation,recommendation_en AS recommendationEn,met,version,
  (SELECT count(*) FROM place_votes v WHERE v.place_id=p.id) votes,
  EXISTS(SELECT 1 FROM place_votes v WHERE v.place_id=p.id AND v.voter=?) voted,
  (SELECT count(*) FROM place_messages m WHERE m.place_id=p.id AND m.hidden=0) comments
  FROM community_places p`;
function hydrate(row: Stored): Place {
  return { ...row, tags: JSON.parse(row.tags), terms: JSON.parse(row.terms), voted: !!row.voted };
}
export async function places(db: D1Database, voter = "") {
  const rows = await db
    .prepare(SELECT + " ORDER BY p.id")
    .bind(voter)
    .all<Stored>();
  return rows.results.map(hydrate);
}
export async function getPlace(db: D1Database, id: number, voter = "") {
  const row = await db
    .prepare(SELECT + " WHERE p.id=?")
    .bind(voter, id)
    .first<Stored>();
  return row ? hydrate(row) : null;
}
export async function thread(db: D1Database, id: number, before = Number.MAX_SAFE_INTEGER) {
  const rows = await db
    .prepare(
      `SELECT id,name,body,created FROM place_messages
    WHERE place_id=? AND hidden=0 AND id<? ORDER BY id DESC LIMIT 21`,
    )
    .bind(id, before)
    .all<Message>();
  return { messages: rows.results.slice(0, 20), more: rows.results.length > 20 };
}
export function parseId(raw: string | undefined) {
  if (!raw || !/^[1-9]\d{0,12}$/.test(raw)) return 0;
  return Number(raw);
}
export type Related = { key: string; title: string; href: string; summary: string; image?: string };
type LinkRow = { placeId: number; key: string };
export async function links(db: D1Database, id?: number) {
  const query = `SELECT place_id AS placeId,coalesce('event:'||event_id,'series:'||series_id,'photo:'||photo_id) AS key FROM place_links`;
  const stmt = id ? db.prepare(query + " WHERE place_id=?").bind(id) : db.prepare(query);
  return (await stmt.all<LinkRow>()).results;
}

// Publication rules belong to the original modules. A link can never make
// an unlisted event, an unverified photo or a draft series public.
export async function publicOptions(db: D1Database): Promise<Related[]> {
  const [events, series, photos] = await Promise.all([
    listPublicEvents(db),
    listSeries(db, true),
    listPhotos(db, true),
  ]);
  return [
    ...events.map((e) => ({
      key: "event:" + e.id,
      title: e.title,
      href: e.publicUrl,
      summary: [e.location, e.summary].filter(Boolean).join(" · "),
    })),
    ...series.map((s) => ({
      key: "series:" + s.id,
      title: s.name,
      href: "/series/" + encodeURIComponent(s.slug),
      summary: s.description || "",
    })),
    ...photos.map((p) => ({
      key: "photo:" + p.id,
      title: p.alt || "CMI",
      href: p.url,
      image: p.thumbnailUrl,
      summary: "",
    })),
  ];
}
export async function linkedPlaces(db: D1Database, kind: "event" | "series", id: string) {
  const column = kind === "event" ? "event_id" : "series_id";
  const rows = await db
    .prepare(
      `SELECT p.id,p.title FROM community_places p JOIN place_links r ON p.id=r.place_id
    WHERE r.${column}=? ORDER BY p.id`,
    )
    .bind(id)
    .all<{ id: number; title: string }>();
  return rows.results;
}

export async function related(db: D1Database, id: number) {
  const refs = await links(db, id);
  if (!refs.length) return [];
  const wanted = new Set(refs.map((r) => r.key));
  return (await publicOptions(db)).filter((v) => wanted.has(v.key));
}
export async function searchSite(db: D1Database, query: string, en: boolean) {
  const tokens = words(query);
  if (!tokens.length) return { matches: [] as Related[], others: [] as Related[] };
  const [catalogue, items, refs, posts] = await Promise.all([
    places(db),
    publicOptions(db),
    links(db),
    publicBlogSearchEntries(db),
  ]);
  const hits = filterPlaces(catalogue, query);
  const selected = new Set(hits.map((p) => p.id));
  const associated = new Set(refs.filter((r) => selected.has(r.placeId)).map((r) => r.key));
  const results: Related[] = [
    ...items,
    ...posts.map((p) => ({
      key: "blog:" + p.shortId,
      title: p.title,
      href: "/b/" + p.shortId,
      summary: p.summary,
    })),
  ];
  const others = results
    .filter((x) => {
      const text = normalize(x.title + " " + x.summary);
      return associated.has(x.key) || tokens.every((w) => text.includes(w));
    })
    .map((o) => ({
      ...o,
      href: o.href + (en && !o.image ? "?lang=en" : ""),
      summary: o.summary.slice(0, 180),
    }));
  const hitKeys = new Set(others.map((o) => o.key));
  const also = new Set(refs.filter((r) => hitKeys.has(r.key)).map((r) => r.placeId));
  const matches = [...hits, ...catalogue.filter((p) => !selected.has(p.id) && also.has(p.id))].map((p) => ({
    key: "place:" + p.id,
    title: p.title,
    href: pathFor(p.id, en),
    summary: intro(p, en),
    image: p.photo || undefined,
  }));
  return { matches, others };
}
