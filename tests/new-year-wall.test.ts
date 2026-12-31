import { describe, expect, it } from "vitest";
import { archivePrints, wallPhotos } from "../app/modules/new-year/wall-photos";
import { labels, screens, type Entry } from "../app/modules/new-year/live-model";
import type { CollectionPage } from "../app/modules/new-year/wall-photos";

const page: CollectionPage = {
  accepting: true,
  total: 1,
  more: false,
  entries: [{ id: 1, author: "", body: "", mine: 0, state: "public", created: 200 }],
};
const day: Entry = {
  id: 1,
  kind: "photo",
  mine: 0,
  visible: 1,
  author: "",
  body: "",
  detail: "",
  created: 100,
  created_ms: 100000,
  published_ms: 100000,
  bought: 0,
  price: null,
};

describe("New Year photo wall", () => {
  it("keeps a single photo destination and nine big-screen controls", () => {
    expect(screens.map((scene) => labels[scene][0])).toEqual([
      "欢迎页",
      "庆典日程",
      "照片墙",
      "写一封信",
      "赛博篝火夜聊",
      "送祝福",
      "玩玻璃",
      "年度混剪",
      "跨年倒数",
    ]);
  });
  it("sorts both feeds without collapsing coincident IDs or counting archive prints", () => {
    const older = wallPhotos(page, [day]);
    expect(older.photos.map((p) => p.src)).toEqual(["/api/v1/nye/gallery/1", "/api/v1/nye/photo/1"]);
    expect(older.total).toBe(2);
    expect(wallPhotos(page, [{ ...day, created: 201 }]).photos[0].source).toBe("day");
    expect(wallPhotos(page, [day], false, false).photos).toHaveLength(1);
    expect(archivePrints(true)).toHaveLength(5);
    expect(wallPhotos(undefined, []).total).toBe(0);
  });
  it("keeps private submissions out of projection, including on the posting browser", () => {
    const local = { ...day, visible: 0, mine: 1 };
    const hidden: CollectionPage = { ...page, entries: [{ ...page.entries[0], mine: 1, state: "hidden" }] };
    expect(wallPhotos(hidden, [local, { ...day, kind: "wish" }]).photos).toHaveLength(0);
    expect(wallPhotos(hidden, [local], true).photos).toHaveLength(2);
    expect(wallPhotos(page, [day], true).photos).toHaveLength(0);
  });
});
