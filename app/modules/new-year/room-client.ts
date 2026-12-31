import { useEffect, useRef, useState, useCallback } from "react";
import { createHearts } from "./hearts";
import { service, type NewEntry } from "./live-model";
import { chatHistory, liveWindow, type Chat, type Change, type RoomEvent } from "./room";
type Page = { entries: Chat[]; total: number; more: boolean };
type Pending = { receipt: string; resolve: (row: Chat) => void; reject: (err: Error) => void; timer: number };
const blank: Page = { entries: [], total: 0, more: false };

export function useRoom(enabled: boolean, refresh: () => Promise<void>) {
  const [page, set] = useState({ ...blank, limit: liveWindow });
  const [hearts] = useState(createHearts);
  const [connected, online] = useState(false);
  const [epoch, reconnect] = useState(0);
  const ws = useRef<WebSocket | null>(null),
    pending = useRef<Pending | null>(null);
  const retry = useRef<{ key: string; receipt: string } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true,
      retries = 0,
      backoff = 0,
      batch = 0,
      ready = false;
    const areas = new Set<Change>();
    const notice = (area: Change) => {
      areas.add(area);
      if (!batch)
        batch = window.setTimeout(() => {
          batch = 0;
          void refresh();
          for (const a of areas) window.dispatchEvent(new Event("nye:" + a));
          areas.clear();
        }, 450);
    };
    function reject(reason: string) {
      const p = pending.current;
      if (!p) return;
      pending.current = null;
      clearTimeout(p.timer);
      p.reject(Error(reason));
    }
    function connect() {
      if (!active || ws.current || !navigator.onLine) return;
      clearTimeout(backoff);
      const url = new URL(service + "/live", location.origin);
      url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
      const socket = new WebSocket(url);
      ws.current = socket;
      socket.onmessage = ({ data }) => {
        if (!active || socket !== ws.current) return;
        let event: RoomEvent;
        try {
          event = JSON.parse(data);
        } catch {
          return;
        }
        if (event.type === "error") {
          reject(event.message);
          return;
        }
        if (event.type === "tray") {
          window.dispatchEvent(new CustomEvent("nye:tray", { detail: event.update }));
          return;
        }
        if (event.type === "changed") {
          notice(event.area);
          return;
        }
        if (event.type === "hearts") {
          hearts.received(event.hearts, event.receipt);
          return;
        }
        if (event.type === "seed") {
          hearts.open(socket, event.hearts);
          online(true);
          retries = 0;
          if (ready) void refresh();
          // Also close the gap between the initial HTTP read and the first socket.
          window.dispatchEvent(new Event("nye:gallery"));
          ready = true;
          reconnect((n) => n + 1);
        }
        if (event.type === "post" && pending.current?.receipt === event.receipt && pending.current) {
          clearTimeout(pending.current.timer);
          pending.current.resolve(event.row);
          pending.current = null;
          retry.current = null;
        }
        if (event.type === "withdraw")
          window.dispatchEvent(new CustomEvent("nye:withdraw", { detail: event.id }));
        set((prev) => {
          const limit = event.type === "seed" ? liveWindow : prev.limit;
          const entries = chatHistory(prev.entries, event, limit);
          return { entries, total: event.total, more: entries.length < event.total, limit };
        });
      };
      socket.onclose = () => {
        if (!active || socket !== ws.current) return;
        ws.current = null;
        hearts.close();
        online(false);
        reject("连接中断，请重试。");
        backoff = window.setTimeout(
          connect,
          Math.min(30000, 750 * 2 ** Math.min(retries++, 6)) + Math.random() * 650,
        );
      };
    }
    const disconnect = () => {
      ws.current?.close();
    };
    const wake = () => {
      if (!document.hidden) connect();
    };
    connect();
    window.addEventListener("online", connect);
    window.addEventListener("offline", disconnect);
    window.addEventListener("pagehide", disconnect);
    window.addEventListener("pageshow", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      active = false;
      clearTimeout(backoff);
      clearTimeout(batch);
      hearts.close();
      reject("连接已关闭。");
      disconnect();
      ws.current = null;
      window.removeEventListener("online", connect);
      window.removeEventListener("offline", disconnect);
      window.removeEventListener("pagehide", disconnect);
      window.removeEventListener("pageshow", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [enabled, refresh, hearts]);
  const say = useCallback(
    (value: NewEntry) =>
      new Promise<Chat>((resolve, reject) => {
        const socket = ws.current;
        if (!socket || socket.readyState !== WebSocket.OPEN || pending.current) {
          reject(Error("正在连接篝火，稍后重试。"));
          return;
        }
        const key = JSON.stringify(value);
        const receipt = retry.current?.key === key ? retry.current.receipt : crypto.randomUUID();
        retry.current = { key, receipt };
        const timer = window.setTimeout(() => {
          pending.current = null;
          reject(Error("还没收到确认，请重试。"));
          socket.close();
        }, 11000);
        pending.current = { resolve, reject, receipt, timer };
        socket.send(
          JSON.stringify({
            type: "say",
            receipt,
            share: true,
            author: value.author,
            body: value.body,
            detail: value.detail,
          }),
        );
      }),
    [],
  );
  async function earlier() {
    if (!page.more) return;
    const before = page.entries.at(-1)?.id;
    // Keep the cursor stable if the live window fills up during a history request.
    set((prev) => ({ ...prev, limit: Math.max(prev.limit, prev.entries.length + liveWindow) }));
    const response = await fetch(service + "/chat" + (before ? "?before=" + before : ""), {
      cache: "no-store",
    });
    if (!response.ok) throw Error("没有取到历史记录。");
    const older: Page = await response.json();
    set((prev) => {
      // Ignore stale pages after reconnects or withdrawals.
      if (prev.entries.at(-1)?.id !== before) return prev;
      const entries = [...prev.entries, ...older.entries];
      return { ...prev, entries, more: older.more, limit: entries.length + liveWindow };
    });
  }
  return { ...page, connected, say, earlier, epoch, hearts };
}
