import { useEffect, useState } from "react";
import { track } from "./participation-log";
import { call } from "./board";
import { service } from "./live-model";
import { eventPath } from "./season";

export type Collection = "logo" | "memory";
export type State = "pending" | "public" | "hidden";
export type Filter = State | "mine" | "all";
export type Picture = {
  taken_at?: string | null;
  id: number;
  body: string;
  author: string;
  mine: number;
  created: number;
  state: State;
};
export type CollectionPage = { entries: Picture[]; more: boolean; total: number; accepting: boolean };
export const collectionUrl = (kind: Collection, zh: boolean) =>
  eventPath + "?page=" + kind + (zh ? "" : "&lang=en");
export const fileUrl = (id: number, admin = false) => service + "/gallery/" + id + (admin ? "?manage=1" : "");
export const oldPhotos = [
  ["cmi-photo-010", "一起包饺子的下午", "Folding dumplings together"],
  ["323be4fa-4466-4413-8452-4b2f9a87a7e2", "草地上的一棵树", "A tree made of friends"],
  ["cmi-photo-024", "一张坐得下所有人的长桌", "A place for everyone"],
  ["cmi-photo-002", "一起上山的日子", "Up in the hills"],
  ["cmi-photo-004", "把画举给彼此看", "Sharing our paintings"],
] as const;
export function fallbackArt(img: HTMLImageElement) {
  const index = oldPhotos.findIndex(([id]) => img.src.includes("/photos/" + id + "?"));
  if (index < 0) return;
  img.src = "/new-year/2026/article/" + ["07", "05", "06", "04", "02"][index] + ".webp";
  img.alt = "CMI · 2026";
  const line = img.parentElement?.querySelector("figcaption");
  if (line?.parentElement?.closest(".ny-scrapbook")) line.textContent = "CMI · 2026";
}
export const oldPhotoUrl = (id: string) => "/media/community/photos/" + id + "?thumbnail=1";

export function useCollection(
  kind: Collection | undefined,
  filter: Filter,
  before: number | undefined,
  admin = false,
  tv = false,
) {
  const [update, trigger] = useState(0);
  const [result, set] = useState<{ path: string; page?: CollectionPage; failed?: boolean }>();
  const path = kind
    ? "/gallery?kind=" + kind + "&filter=" + filter + (before ? "&before=" + before : "")
    : "";
  useEffect(() => {
    if (!path) return;
    let dead = false,
      version = 0;
    async function refresh() {
      if (dead || document.hidden) return;
      const current = ++version;
      try {
        const page = await call<CollectionPage>(path, admin);
        if (!dead && current === version) set({ path, page });
      } catch {
        if (!dead && current === version)
          set((prev) => ({ path, failed: true, page: prev?.path === path ? prev.page : undefined }));
      }
    }
    void refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("nye:gallery", refresh);
    return () => {
      dead = true;
      window.removeEventListener("nye:gallery", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [path, admin, tv, update]);
  return {
    page: result?.path === path ? result.page : undefined,
    failed: result?.path === path && result.failed,
    refresh: () => trigger((v) => v + 1),
  };
}

export async function contribute(
  kind: Collection,
  submission: string,
  photo: Blob,
  author: string,
  body: string,
  taken?: string,
) {
  const result = await call<{ id: number; state: State }>(
    "/gallery",
    false,
    { kind, author, submission, taken_at: taken || undefined, body: body.replace(/[\r\n\t]+/g, " ") },
    photo,
  );
  track("picture:" + result.id, { kind, name: author });
  return result;
}
