import { useEffect, useState } from "react";
import { track } from "./participation-log";
import { call } from "./board";
import type { CollectionPage, Filter, State } from "./wall-photos";
export {
  fileUrl,
  fallbackArt,
  type Filter,
  type State,
  type Picture,
  type CollectionPage,
} from "./wall-photos";
import { eventPath } from "./season";

export type Collection = "logo" | "memory";
export const collectionUrl = (kind: Collection, zh: boolean) =>
  eventPath + "?page=" + (kind === "memory" ? "photos" : kind) + (zh ? "" : "&lang=en");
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
      busy = false,
      again = false;
    let timer = 0;
    async function refresh() {
      if (dead || document.hidden) return;
      if (busy) {
        again = true;
        return;
      }
      busy = true;
      clearTimeout(timer);
      // Room events are the fast path. A visible wall also heals after an
      // interrupted fetch, an unavailable socket or a missed notification.
      let delay = kind === "memory" && !before && !admin ? (tv ? 12000 : 24000) : 0;
      try {
        const page = await call<CollectionPage>(path, admin);
        if (!dead) set({ path, page });
      } catch {
        delay = 5500;
        if (!dead) set((prev) => ({ path, failed: true, page: prev?.path === path ? prev.page : undefined }));
      } finally {
        busy = false;
        if (!dead && (delay || again)) timer = window.setTimeout(refresh, again ? 100 : delay);
        again = false;
      }
    }
    void refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("nye:gallery", refresh);
    return () => {
      dead = true;
      clearTimeout(timer);
      window.removeEventListener("nye:gallery", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [path, admin, tv, update, before, kind]);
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
