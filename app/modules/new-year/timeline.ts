import type { Entry } from "./live-model";
import { promptLabel, isMessage } from "./participation-log";
export type Mark = { topic: string; at: number };
export type Line = { start: number; end: number; text: string };
export type Cue = {
  kind: "chat" | "voice" | "marker";
  room: string;
  topic: string;
  at: number;
  wall: number | null;
  offsetMs: number;
  name: string;
  body: string;
  id?: number;
};
export function radioStart(value: unknown, native = false) {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  // Swift JSONEncoder stores Date as seconds since the Apple epoch.
  const start = native ? Math.round((value + 978307200) * 1000) : Math.round(value);
  return start >= Date.UTC(2026, 0) && start < Date.UTC(2028, 0) ? start : 0;
}
export function cueSheet(
  entries: Entry[],
  markers: Mark[],
  start: number,
  delayMs: number,
  words: Entry[],
  wall = false,
): Cue[] {
  const cues: Cue[] = entries
    .filter((e) => e.visible && isMessage(e))
    .map((e) => ({
      kind: e.kind === "voice" ? "voice" : "chat",
      room: e.detail,
      topic: promptLabel(e.detail, true, words),
      id: e.id,
      name: e.author,
      body: e.body,
      at: e.created_ms,
      wall: e.published_ms,
      offsetMs: (wall ? (e.published_ms ?? e.created_ms) : e.created_ms) - start - delayMs,
    }));
  for (const m of markers)
    cues.push({
      kind: "marker",
      room: m.topic,
      topic: promptLabel(m.topic, true, words),
      name: "CMI",
      body: "",
      at: m.at,
      wall: m.at,
      offsetMs: m.at - start,
    });
  return cues.sort((a, b) => a.offsetMs - b.offsetMs);
}
export function stamp(n: number) {
  const ms = Math.abs(n);
  return (
    (n < 0 ? "−" : "") +
    [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
      .map((k) => String(k).padStart(2, "0"))
      .join(":") +
    "." +
    String(Math.round(ms) % 1000).padStart(3, "0")
  );
}
export function validLine(line: Line) {
  return (
    line &&
    typeof line.text === "string" &&
    Number.isFinite(line.start) &&
    Number.isFinite(line.end) &&
    line.end >= line.start &&
    line.start >= 0
  );
}
