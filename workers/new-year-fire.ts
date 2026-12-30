import { fireMaxMs, lighting, type FireItem, type FireState } from "../app/modules/new-year/live-model";

const opening = (at: number) => (at < lighting ? 0 : lighting + 15 * 60000);

// This statement runs in the same D1 transaction as the source insert. Source
// keys and receipts are unique: retries cannot award another log or more time.
export function fuel(
  db: D1Database,
  now: number,
  kind: FireItem["kind"],
  key: string,
  marker?: { author: string; owner: string; body?: string; year?: string },
) {
  const score = ["photo", "memory", "logo"].includes(kind)
    ? 3
    : ["grocery", "wish", "voice", "keyword", "letter"].includes(kind)
      ? 2
      : 1;
  const source =
    marker || kind === "roast" ? "signal" : kind === "memory" || kind === "logo" ? "gallery" : "wall";
  const from =
    source === "wall"
      ? "FROM nye_wall WHERE fire_key=? AND visible=1"
      : source === "gallery"
        ? "FROM nye_pictures WHERE object_key=? AND state='public'"
        : "";
  return db
    .prepare(
      `INSERT OR IGNORE INTO nye_fire(kind,wall,picture,at_ms,receipt,author,owner,letter_body,letter_year,points,until_ms)
  SELECT ?,${source === "wall" ? "id" : "NULL"},${source === "gallery" ? "id" : "NULL"},?,?,?,?,?,?,
   coalesce((SELECT points FROM nye_fire ORDER BY id DESC LIMIT 1),0)+?,
   min(?,max(?,max(?,coalesce((SELECT until_ms FROM nye_fire ORDER BY id DESC LIMIT 1),0))+?))
  ${from}`,
    )
    .bind(
      kind,
      now,
      source === "signal" ? key : null,
      marker?.author ?? "",
      marker?.owner ?? null,
      marker?.body ?? null,
      marker?.year ?? null,
      score,
      now + fireMaxMs,
      now + 5 * 60000,
      Math.max(now, opening(now)),
      score * 120000,
      ...(from ? [key] : []),
    );
}

export async function firePage(db: D1Database, owner: string, before = Number.MAX_SAFE_INTEGER, limit = 60) {
  const { results } = await db
    .prepare(
      `SELECT v.*,coalesce(f.owner=?,0) AS mine FROM nye_public_fire v JOIN nye_fire f ON f.id=v.id WHERE v.id<? ORDER BY v.id DESC LIMIT ?`,
    )
    .bind(owner, before, limit + 1)
    .all<FireItem>();
  return { entries: results.slice(0, limit), more: results.length > limit };
}

export async function fireState(db: D1Database, now: number): Promise<FireState> {
  const [state, latest] = await db.batch([
    db.prepare(
      "SELECT (SELECT COUNT(*) FROM nye_public_fire) AS total, (SELECT until_ms FROM nye_fire ORDER BY id DESC LIMIT 1) AS end, (SELECT points FROM nye_fire ORDER BY id DESC LIMIT 1) AS points",
    ),
    db.prepare(
      "SELECT id,kind,at,ref,author,substr(body,1,180) AS body,detail,taken_at FROM nye_public_fire ORDER BY id DESC LIMIT 24",
    ),
  ]);
  const { total, end, points } = state.results[0] as {
    total: number;
    end: number | null;
    points: number | null;
  };
  return {
    now,
    until: Math.max(end || 0, opening(now)) || null,
    sticks: Math.floor((points || 0) / 5),
    kindling: (points || 0) % 5,
    total,
    recent: latest.results as FireItem[],
  };
}
