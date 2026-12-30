import type { Board, Entry, FireItem } from "./live-model";
import { fireMaxMs } from "./live-model";

// SQLite row ids and the room message ids occupy separate ranges.
export const chatFloor = 1_000_000_000_000_000;
export type Chat = Entry & { kind: "chat" };
export type Change = "board" | "letters" | "gallery" | "air" | "voice";
export type RoomEvent =
  | { type: "tray"; update: import("./live-model").TrayUpdate }
  | { type: "seed"; entries: Chat[]; more: boolean; total: number; hearts: number }
  | { type: "hearts"; hearts: number; receipt?: string }
  | { type: "post"; row: Chat; receipt?: string; total: number }
  | { type: "withdraw"; id: number; total: number }
  | { type: "changed"; area: Change }
  | { type: "error"; message: string; receipt?: string };

export const asFireItem = (row: Chat): FireItem => ({
  id: row.id,
  ref: row.id,
  at: row.created_ms,
  kind: row.kind,
  author: row.author,
  body: row.body,
  detail: row.detail,
  mine: row.mine,
});
// Keep an unattended TV bounded. Explicit history requests expand this window.
export const liveWindow = 120;
export function chatHistory(previous: Chat[], event: RoomEvent, limit = liveWindow) {
  if (event.type === "withdraw") return previous.filter((r) => r.id !== event.id);
  if (event.type === "post") {
    if (previous.some((r) => r.id === event.row.id)) return previous;
    return [event.row, ...previous.slice(0, limit - 1)];
  }
  return event.type === "seed" ? event.entries : previous;
}

// Merge the persisted activities with this tab's live conversation. Timestamps
// are server-authored, so a dormant tab cannot award time again on wake.
export function withChat(base: Board, chat: Chat[], total = chat.length): Board {
  if (!chat.length) return base;
  const fire = base.fire;
  const entries = [...chat, ...base.entries].sort((a, b) => b.created_ms - a.created_ms || b.id - a.id);
  if (!fire) return { ...base, entries };
  let until = fire.until || 0;
  for (let i = chat.length - 1; i >= 0; i--) {
    const t = chat[i].created_ms;
    until = Math.max(until, Math.min(t + fireMaxMs, Math.max(t + 300000, until + 120000)));
  }
  const recent = [...chat.slice(0, 24).map(asFireItem), ...fire.recent]
    .sort((a, b) => b.at - a.at || b.id - a.id)
    .slice(0, 24);
  return {
    ...base,
    entries,
    fire: {
      ...fire,
      now: Math.max(fire.now, chat[0].created_ms),
      until,
      sticks: fire.sticks + Math.floor((total + (fire.kindling ?? 0)) / 5),
      total: fire.total + total,
      recent,
    },
  };
}
