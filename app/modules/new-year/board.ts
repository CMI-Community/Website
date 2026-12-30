import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRoom } from "./room-client";
import { withChat, chatFloor } from "./room";
import { track } from "./participation-log";
import { service, type Board, type NewEntry, type TrayUpdate } from "./live-model";

export async function call<T>(subpath: string, admin: boolean, value?: unknown, media?: Blob): Promise<T> {
  const res = await fetch(
    service + subpath + (admin ? (subpath.includes("?") ? "&" : "?") + "manage=1" : ""),
    {
      cache: "no-store",
      keepalive: subpath === "/roast",
      method: value || media ? "POST" : "GET",
      signal: AbortSignal.timeout(24000),
      ...(value || media
        ? {
            headers: {
              "Content-Type": media?.type || "application/json",
              "X-NYE-Share": "public",
              ...(media ? { "X-NYE-Meta": encodeURIComponent(JSON.stringify(value)) } : {}),
            },
            body: media || JSON.stringify(value),
          }
        : {}),
    },
  );
  const data = await res.json();
  if (!res.ok)
    throw Object.assign(
      new Error((data as { error?: { message: string } })?.error?.message || "暂时无法同步，请重试。"),
      { status: res.status },
    );
  return data as T;
}

// Only the action, chosen public nickname and a random local receipt leave this device.
export async function announce(kind: "letter" | "footprint", receipt: string, author: string) {
  await call("/signal", false, { kind, receipt, author });
  window.dispatchEvent(new Event("cmi:new-fire"));
}
export function useBoard(admin: boolean, screen: boolean) {
  const [snapshot, setBoard] = useState<Board>();
  const [sync, setSync] = useState<"waiting" | "ok" | "error">("waiting");
  const [notice, setNotice] = useState("");
  const version = useRef(0);
  const refresh = useCallback(async () => {
    const n = ++version.current;
    try {
      const b = await call<Board>("", admin);
      if (n === version.current) {
        setBoard(b);
        setSync("ok");
      }
    } catch {
      if (n === version.current) setSync("error");
    }
  }, [admin]);
  useEffect(() => {
    function trayChanged(e: Event) {
      const { tray, fire } = (e as CustomEvent<TrayUpdate>).detail;
      setBoard((prev) => {
        if (!prev?.fire || tray.roasts < (prev.roasts ?? 0) || fire.now < prev.fire.now) return prev;
        return { ...prev, roasts: tray.roasts, tray, fire: { ...fire, recent: prev.fire.recent } };
      });
    }
    window.addEventListener("nye:tray", trayChanged);
    return () => window.removeEventListener("nye:tray", trayChanged);
  }, []);
  const room = useRoom(!!snapshot, refresh);
  const board = useMemo(
    () => snapshot && withChat(snapshot, room.entries, room.total),
    [snapshot, room.entries, room.total],
  );
  useEffect(() => {
    let active = true;
    function wake() {
      if (active && !document.hidden) void refresh();
    }
    async function start() {
      const match = /^#onsite=([a-f0-9-]{36})$/.exec(location.hash);
      if (match) {
        history.replaceState(
          history.state,
          "",
          location.pathname +
            location.search +
            (new URLSearchParams(location.search).has("page") ? "" : "#photos"),
        );
        try {
          await call("/scan", false, { code: match[1] });
          setNotice("已加入现场，可以和大家一起勾选买到的食材了。");
        } catch {
          setNotice("现场码已刷新。你仍可以直接投稿。");
        }
        document.getElementById("photos")?.scrollIntoView();
      }
      wake();
    }
    const begin = window.setTimeout(start, 0);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    window.addEventListener("cmi:new-fire", wake);
    return () => {
      active = false;
      clearTimeout(begin);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener("cmi:new-fire", wake);
    };
  }, [screen, refresh]);
  async function submit(value: NewEntry, photo?: Blob) {
    const result =
      value.kind === "chat"
        ? await room.say(value)
        : await call<{ visible: number; id: number }>("", admin, value, photo);
    track("day:" + result.id, {
      kind: value.kind,
      name: value.author,
      ...(value.kind === "voice" || value.kind === "chat" ? { body: value.body, room: value.detail } : {}),
    });
    if (value.kind !== "chat") await refresh();
    return result;
  }
  async function edit(id: number, action: "remove" | "approve" | "list" | "buy") {
    try {
      await call("/edit", admin, { action, id });
      if (action === "remove") track("day:" + id);
      if (id < chatFloor) await refresh();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "操作失败，请再试一次。");
    }
  }
  return { board, snapshot, room, sync, submit, edit, notice, setNotice, admin, refresh };
}
export type LiveBoard = ReturnType<typeof useBoard>;

export { resizePhoto } from "./photo";
