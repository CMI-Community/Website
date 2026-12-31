import { pictureUrl, service, type Entry } from "./live-model";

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
}
export const oldPhotoUrl = (id: string) => "/media/community/photos/" + id + "?thumbnail=1";

export type Print = Picture & { source: "gallery" | "day" | "archive"; src: string };

// The old feeds have independent numeric IDs, media permissions and withdrawal routes.
// Only the current user's private view may include their nonpublic photos.
export function wallPhotos(
  page: CollectionPage | undefined,
  entries: Entry[] = [],
  mine = false,
  first = true,
) {
  const day = entries.filter((e) => e.kind === "photo" && (mine ? e.mine : e.visible));
  const photos: Print[] = [];
  for (const picture of page?.entries ?? []) {
    if (mine ? picture.mine : picture.state === "public")
      photos.push({ ...picture, source: "gallery", src: fileUrl(picture.id) });
  }
  if (first) {
    for (const { id, author, body, created, mine: own, visible, taken_at } of day)
      photos.push({
        id,
        author,
        body,
        created,
        mine: own,
        taken_at,
        source: "day",
        src: pictureUrl(id),
        state: visible ? "public" : "pending",
      });
    photos.sort((a, b) => b.created - a.created || b.id - a.id);
  }
  return { photos, total: (page?.total ?? 0) + day.length };
}

export function archivePrints(zh: boolean): Print[] {
  return oldPhotos.map(([id, cn, en], i) => ({
    id: i,
    source: "archive",
    author: zh ? "CMI 往日照片" : "CMI archive",
    body: zh ? cn : en,
    created: 0,
    mine: 0,
    state: "public",
    src: oldPhotoUrl(id),
  }));
}
