import { z } from "zod";
import { finish, night } from "../app/modules/new-year/live-model";
import { chatFloor, type Chat } from "../app/modules/new-year/room";

export const text = (n: number) =>
  z
    .string()
    .trim()
    .normalize()
    .max(n)
    .refine((v) => !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(v));
export const author = text(24);
export const fireTopic = z
  .string()
  .regex(
    /^(?:fire-[0-5]|story-(?:0[1-9]|[1-4]\d|50)|word-(?:cross|move|think|ai|cmi|connect|stall|table|school|lawn|home|map|radio|nomads|wildfire|nomaday|supper|[1-9]\d{0,12}))(?:-[0-2])?$/,
  );
export const room = z.union([
  fireTopic,
  z.enum(["market", "kitchen", "games", "dinner", "film", "countdown", "hello"]),
]);

// A message may contain line breaks, but no other control characters.
export const message = z
  .string()
  .trim()
  .normalize()
  .max(500)
  .refine((s) => !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(s.replace(/\n/g, "")));

const say = z.strictObject({
  type: z.literal("say"),
  receipt: z.string().uuid(),
  share: z.literal(true),
  body: message.refine((v) => !!v.replace(/[\s\p{Cf}]/gu, "")),
  author,
  detail: room,
});

export function parseChat(raw: string, now: number) {
  if (now < night || now >= finish || raw.length > 4096) return;
  try {
    return say.safeParse(JSON.parse(raw)).data;
  } catch {
    return;
  }
}
// This SQL interface is the room's own embedded SQLite engine. It has no D1 binding.
const fields =
  "id,'chat' AS kind,author,body,detail,at AS created_ms,at AS published_ms,at/1000 AS created,NULL AS price,1 AS visible,0 AS bought";
const applause = z.strictObject({
  type: z.literal("cheer"),
  count: z.number().int().min(1).max(100),
  receipt: z.string().uuid(),
});
export class ChatStore {
  constructor(private sql: SqlStorage) {
    sql.exec(`CREATE TABLE IF NOT EXISTS messages(
     id INTEGER PRIMARY KEY, at INTEGER NOT NULL, owner TEXT NOT NULL, receipt TEXT NOT NULL,
     author TEXT NOT NULL, body TEXT NOT NULL, detail TEXT NOT NULL, visible INTEGER NOT NULL DEFAULT 1,
     UNIQUE(owner,receipt)
   );
   CREATE TABLE IF NOT EXISTS tally(singleton INTEGER PRIMARY KEY, count INTEGER NOT NULL);
   INSERT OR IGNORE INTO tally VALUES(1,0),(2,0);
   CREATE TABLE IF NOT EXISTS applause(receipt TEXT PRIMARY KEY,at INTEGER NOT NULL,count INTEGER NOT NULL);`);
  }
  hearts() {
    return this.sql.exec<{ count: number }>("SELECT count FROM tally WHERE singleton=2").one().count;
  }
  // Receipts make reconnects idempotent. No name or session is stored for a like.
  cheer(value: unknown, now: number) {
    const note = applause.safeParse(value).data;
    if (!note) return;
    const insert = this.sql.exec(
      "INSERT OR IGNORE INTO applause VALUES (?,?,?)",
      note.receipt,
      now,
      note.count,
    );
    const added = insert.rowsWritten > 0;
    if (added) this.sql.exec("UPDATE tally SET count=count+? WHERE singleton=2", note.count);
    return { hearts: this.hearts(), receipt: note.receipt, added };
  }
  total() {
    return this.sql.exec<{ count: number }>("SELECT count FROM tally WHERE singleton=1").one().count;
  }
  send(raw: string, owner: string, now: number) {
    const note = parseChat(raw, now);
    if (!note) return;
    const existing = this.sql
      .exec<Chat>(
        "SELECT " + fields + ",1 AS mine FROM messages WHERE owner=? AND receipt=? AND visible=1",
        owner,
        note.receipt,
      )
      .toArray()[0];
    if (existing) return { row: existing, receipt: note.receipt, duplicate: true };
    // Synchronous SQLite calls in a single room turn. The enclosing transaction
    // commits before the socket acknowledgement is allowed to leave workerd.
    const row = this.sql
      .exec<Chat>(
        `INSERT OR IGNORE INTO messages(id,at,owner,receipt,author,body,detail)
      VALUES((SELECT coalesce(max(id),?)+1 FROM messages),?,?,?,?,?,?) RETURNING ` +
          fields +
          ",0 AS mine",
        chatFloor,
        now,
        owner,
        note.receipt,
        note.author,
        note.body,
        note.detail,
      )
      .toArray()[0];
    if (!row) return;
    this.sql.exec("UPDATE tally SET count=count+1 WHERE singleton=1");
    return { row, receipt: note.receipt, duplicate: false };
  }
  page(owner: string, before = Number.MAX_SAFE_INTEGER, limit = 60) {
    const entries = this.sql
      .exec<Chat>(
        "SELECT " +
          fields +
          ",owner=? AS mine FROM messages WHERE visible=1 AND id<? ORDER BY id DESC LIMIT ?",
        owner,
        before,
        limit + 1,
      )
      .toArray();
    return {
      entries: entries.slice(0, limit),
      more: entries.length > limit,
      total: this.total(),
      hearts: this.hearts(),
    };
  }
  credits() {
    return this.sql
      .exec<{ owner: string; author: string }>("SELECT DISTINCT owner,author FROM messages WHERE visible=1")
      .toArray();
  }
  remove(id: number, owner: string, admin: boolean) {
    const removed = this.sql.exec(
      "UPDATE messages SET visible=0,body='',author='',detail='' WHERE visible=1 AND id=? AND (owner=? OR ?=1)",
      id,
      owner,
      +admin,
    );
    if (!removed.rowsWritten) return false;
    this.sql.exec("UPDATE tally SET count=count-1 WHERE singleton=1");
    return true;
  }
}
