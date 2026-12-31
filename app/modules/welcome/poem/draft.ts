import { resolveDesign } from "./looks";
import { outfit, type Edit, type Wear, type Point } from "./objects";
import { catalog, externalId, externalPiece, sections, type Position } from "./share";
export type Panel = "gallery" | "publish" | "festival" | "style" | "library" | "new";
const key = "cmi-glass-v2";
export function currentEdits(history: Edit[]): Edit[] {
  const list = history.slice(history.findLastIndex((e) => e.type === "clear") + 1);
  // A wipe cuts only the artwork below it. Flatten grouped outfits without
  // moving a replacement face or a fresh stroke underneath an older wipe.
  const present = new Set(outfit(list));
  return list
    .flatMap((e) => (e.type === "style" ? e.fits : [e]))
    .filter((e) => e.type !== "wear" || present.has(e));
}
export function persist(history: Edit[]) {
  try {
    const next = currentEdits(history);
    if (next.length) {
      const serialized = JSON.stringify(next);
      if (localStorage.getItem(key) !== serialized) localStorage.setItem(key, serialized);
    } else localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
const valid = (p: Point) =>
  p &&
  Number.isFinite(p.x) &&
  Number.isFinite(p.y) &&
  (p.pressure === undefined || (Number.isFinite(p.pressure) && p.pressure >= 0 && p.pressure <= 1));
export function restore(): Edit[] {
  try {
    const val = JSON.parse(localStorage.getItem(key) || "[]") as Edit[];
    if (!Array.isArray(val)) return [];
    const safe: Edit[] = [];
    for (const e of val) {
      if (e.type === "wear" && [0, 1, 2].includes(e.head)) {
        const { id, slot, zh } = e.item;
        const item =
          catalog.find((p) => p.id === id) ??
          resolveDesign(id) ??
          (externalId.test(id) && Object.hasOwn(sections, slot)
            ? externalPiece({ id, name: String(zh).slice(0, 50), kind: "prop", slot: slot as Position })
            : null);
        if (item) safe.push({ type: "wear", head: e.head, item } satisfies Wear);
      }
      if (e.type === "wipe" && Array.isArray(e.path) && e.path.length && e.path.every(valid))
        safe.push({ type: "wipe", path: e.path });
      if (e.type === "drop" && /^#[0-9a-f]{6}$/i.test(e.color) && valid(e.at)) safe.push(e);
      if (
        e.type === "pen" &&
        /^#[0-9a-f]{6}$/i.test(e.color) &&
        [3, 7, 15].includes(e.width) &&
        (e.erase === undefined || typeof e.erase === "boolean") &&
        Array.isArray(e.path) &&
        e.path.length &&
        e.path.every(valid)
      )
        safe.push(e);
    }
    return safe;
  } catch {
    return [];
  }
}
