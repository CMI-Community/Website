import { useEffect, useState } from "react";
import { storyFor } from "./fireside-deck";
import { allWords } from "./words";
import { topics, followUps, type Entry } from "./live-model";
const prefix = "cmi-nye-2026:";
const signal = "cmi:contribution";
const fallback = new Map<string, string>();
export type EventMark = { id: string; title: string; date: string; known: boolean };
export type LogItem = {
  kind: Entry["kind"] | "memory" | "logo" | "past" | "future" | "event" | "roast";
  name?: string;
  body?: string;
  room?: string;
  voices?: number;
  event?: EventMark;
  recipe?: import("./sugar").Recipe;
  pending?: boolean;
  localOnly?: boolean;
};
export function track(key: string, item?: LogItem) {
  const name = prefix + key;
  const str = item ? JSON.stringify(item) : "";
  try {
    if (item) localStorage.setItem(name, str);
    else localStorage.removeItem(name);
    fallback.delete(name);
  } catch {
    fallback.set(name, str);
  }
  window.dispatchEvent(new Event(signal));
  return !fallback.size;
}
function saved() {
  const out: LogItem[] = [];
  const all = new Map<string, string>();
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(prefix)) all.set(k, localStorage.getItem(k) || "");
    }
  } catch {
    /* Session-only mode. */
  }
  for (const [k, v] of fallback) all.set(k, v);
  for (const v of all.values())
    if (v) {
      try {
        const row = JSON.parse(v) as LogItem;
        if (typeof row?.kind === "string") out.push(row);
      } catch {
        /* Ignore a damaged local entry. */
      }
    }
  return out;
}
export function useLog() {
  const [log, show] = useState<LogItem[]>([]);
  useEffect(() => {
    const refresh = () => show(saved());
    refresh();
    window.addEventListener(signal, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(signal, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return log;
}
const nicknameKey = "cmi-nye-name-v1";
let nickname = "";
export function getName() {
  try {
    return localStorage.getItem(nicknameKey) || nickname;
  } catch {
    return nickname;
  }
}
export function setName(value: string) {
  nickname = value.trim().slice(0, 24);
  try {
    if (nickname) localStorage.setItem(nicknameKey, nickname);
    else localStorage.removeItem(nicknameKey);
  } catch {
    /* This page only. */
  }
  window.dispatchEvent(new Event(signal));
}
export function useName() {
  const [name, set] = useState("");
  useEffect(() => {
    const change = () => set(getName());
    change();
    window.addEventListener(signal, change);
    window.addEventListener("storage", change);
    return () => {
      window.removeEventListener(signal, change);
      window.removeEventListener("storage", change);
    };
  }, []);
  return name;
}
export const rooms = [
  ["hello", "我也来跨年", "Hello from afar"],
  ["market", "早市 · 帮忙想菜单", "Market · suggest a dish"],
  ["kitchen", "厨房 · 分享拿手菜", "Kitchen · share a recipe"],
  ["games", "游戏 · 隔空出题", "Games · send a challenge"],
  ["dinner", "晚饭 · 一起举杯", "Dinner · a toast"],
  ["film", "年度放映 · 说说这一年", "Films · your year"],
  ["countdown", "倒数 · 新年好", "Midnight · happy new year"],
] as const;
export function promptLabel(room: string, zh: boolean, entries: Entry[] = []) {
  const i = zh ? 0 : 1;
  if (room.startsWith("story-")) {
    const [, n, b] = room.split("-");
    const story = storyFor("story-" + n);
    return (b === undefined ? story?.title : story?.questions[+b])?.[i] || "CMI";
  }
  if (room.startsWith("word-")) {
    const [, id, b] = room.split("-");
    const word = allWords(entries).find((w) => w.id === id);
    return word ? (b === undefined ? word.title[i] : word.prompts[+b][i]) : zh ? "年度关键词" : "Yearbook";
  }
  if (room.startsWith("fire-")) {
    const [, n, b] = room.split("-");
    return (b === undefined ? topics[+n] : followUps[+n]?.[+b])?.[i] || "CMI";
  }
  return rooms.find(([k]) => k === room)?.[i + 1] || "CMI";
}
export function absolute(at: number) {
  return new Date(at + 25200000).toISOString().slice(0, 23).replace("T", " ");
}
export const isMessage = (e: Entry) => e.kind === "voice" || e.kind === "chat";
export function stats(rows: LogItem[]) {
  const count = (kind: LogItem["kind"]) => rows.filter((x) => x.kind === kind).length;
  return {
    photos: count("photo") + count("memory"),
    memories: count("memory"),
    logos: count("logo"),
    events: count("event"),
    wishes: count("wish"),
    groceries: count("grocery"),
    voices: count("voice") + rows.reduce((n, x) => n + (x.voices || 0), 0),
    comments: count("chat"),
    keywords: count("keyword"),
    past: count("past"),
    future: count("future"),
    roasts: rows.filter((r) => r.kind === "roast" && r.recipe?.result !== "back").length,
    total: rows.filter((r) => r.kind !== "sign" && r.kind !== "event" && r.kind !== "roast").length,
  };
}
