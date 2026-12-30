import { useCallback, useEffect, useRef, useState } from "react";
import { track } from "./participation-log";
import { service, type Board, type NewEntry } from "./live-model";

export async function call<T>(subpath: string, admin: boolean, value?: unknown, media?: Blob): Promise<T> {
  const res = await fetch(
    service + subpath + (admin ? (subpath.includes("?") ? "&" : "?") + "manage=1" : ""),
    {
      cache: "no-store",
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

export function useBoard(admin: boolean, screen: boolean) {
  const [board, setBoard] = useState<Board>();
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
    let active = true,
      timeout = 0;
    async function loop() {
      if (document.hidden || !active) return;
      await refresh();
      if (active) timeout = window.setTimeout(wake, screen ? 4000 : 7000);
    }
    function wake() {
      clearTimeout(timeout);
      if (active) void loop();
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
          setNotice("已加入现场，确认公开后即可上墙。");
        } catch {
          setNotice("现场码已过期或网络中断。请重新扫码，也可以先投稿。");
        }
        document.getElementById("photos")?.scrollIntoView();
      }
      wake();
    }
    const begin = window.setTimeout(start, 0);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    return () => {
      active = false;
      clearTimeout(begin);
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [screen, refresh]);
  async function submit(value: NewEntry, photo?: Blob) {
    const result = await call<{ visible: number; id: number }>("", admin, value, photo);
    track("day:" + result.id, {
      kind: value.kind,
      name: value.author,
      ...(value.kind === "voice" || value.kind === "chat" ? { body: value.body, room: value.detail } : {}),
    });
    await refresh();
    return !!result.visible;
  }
  async function edit(id: number, action: "remove" | "approve" | "list" | "buy") {
    try {
      await call("/edit", admin, { action, id });
      if (action === "remove") track("day:" + id);
      await refresh();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "操作失败，请再试一次。");
    }
  }
  return { board, sync, submit, edit, notice, setNotice, admin };
}
export type LiveBoard = ReturnType<typeof useBoard>;

// Re-encode a browser-decoded still onto an opaque canvas, dropping the original metadata.
export async function resizePhoto(file: File, archive = false) {
  if (file.size > 30 * 1024 * 1024 || !/^image\/(jpeg|png|webp|heic|heif|avif)$/i.test(file.type))
    throw Error("请选 30 MB 内的照片。 · Choose a photo under 30 MB.");
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    if (image.naturalWidth * image.naturalHeight > 65000000) throw Error();
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw Error();
    for (const size of archive ? [2560, 2048, 1600, 1280] : [1600, 1280, 1024]) {
      const k = Math.min(1, size / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * k));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * k));
      ctx.fillStyle = "#fffbef";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((done) =>
        canvas.toBlob(done, "image/jpeg", archive ? 0.92 : 0.84),
      );
      if (blob && blob.size <= (archive ? 3000000 : 1000000)) return blob;
    }
    throw Error();
  } catch {
    throw Error("无法处理这张照片，请换一张 JPG 或截图。 · Try a JPG or a screenshot.");
  } finally {
    URL.revokeObjectURL(image.src);
  }
}
