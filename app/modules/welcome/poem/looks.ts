import { designs } from "./designs";
import { cy, type Piece, type Slot } from "./objects";

export const styles = [
  { id: "soft", zh: "柔光立体", en: "Soft 3D" },
  { id: "pop", zh: "平涂", en: "Flat" },
  { id: "paint", zh: "彩绘", en: "Painted" },
  { id: "ink", zh: "线描", en: "Line art" },
] as const;
export type StyleId = (typeof styles)[number]["id"];
export function isStyle(value: unknown): value is StyleId {
  return styles.some((s) => s.id === value);
}

export const topics = {
  joy: ["笑与爱", "Joy"],
  fun: ["俏皮", "Playful"],
  mood: ["心情", "Moods"],
  cats: ["猫与猴", "Cats & monkeys"],
  friends: ["动物", "Animals"],
  fantasy: ["奇想", "Fantasy"],
  hats: ["帽子", "Hats"],
  features: ["面饰", "Faces"],
  hair: ["头饰", "Hair"],
  neck: ["领饰", "Neckwear"],
  music: ["音乐", "Music"],
  art: ["文艺", "Art"],
  work: ["职业", "Work"],
  kitchen: ["美食", "Food"],
  game: ["玩乐", "Play"],
  travel: ["旅行", "Travel"],
} as const;
export type Topic = keyof typeof topics;
export type Shelf = "face" | "decor" | "shared";
export const shelves: { id: Shelf; zh: string; en: string }[] = [
  { id: "face", zh: "表情", en: "Faces" },
  { id: "decor", zh: "装扮", en: "Props" },
  { id: "shared", zh: "社区", en: "Community" },
];
type Fit = [Slot, number, number, number?];
function anchor(group: Topic, glyph: string): Fit {
  switch (group) {
    case "joy":
    case "fun":
    case "mood":
    case "cats":
    case "friends":
    case "fantasy":
      return ["face", 123, cy];
    case "hats":
      if (glyph === "🎧") return ["hat", 180, 144];
      return ["hat", glyph === "👒" ? 187 : 164, 77];
    case "features":
      if (glyph === "🐽" || glyph === "👃") return ["lip", 56, 166];
      if (glyph === "👄" || glyph === "💋" || glyph === "🫦") return ["lip", 75, 181];
      return ["eyes", glyph === "👁" ? 88 : 134, 151];
    case "neck":
      if (glyph === "👔") return ["neck", 138, 269];
      if (glyph === "🎀" || glyph === "🧣") return ["neck", 117, 244];
      if (["🏅", "🥇", "🥈", "🥉", "🎖", "📿"].includes(glyph)) return ["neck", 105, 253];
      return ["neck", 79, 246];
    case "hair":
      return ["cheeks", 77, 106, 46];
    default:
      return ["object", 149, 389];
  }
}

export type Design = {
  code: string;
  topic: Topic;
  zh: string;
  en: string;
  glyph: string;
  keywords: string[];
  fit: Fit;
  section: "face" | "decor";
};
export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[\s·\-\ufe0f]/gu, "");
export const looks: Design[] = designs.map(([code, group, zh, en, tags]) => {
  const glyph = String.fromCodePoint(...code.split("-").map((n) => parseInt(n, 16)));
  const topic = group as Topic;
  const fit = anchor(topic, glyph);
  return {
    code,
    topic,
    zh,
    en: en.charAt(0).toUpperCase() + en.slice(1),
    glyph,
    section: fit[0] === "face" ? "face" : "decor",
    fit,
    keywords: [zh, en, glyph, ...tags.split(" ")].filter(Boolean).map(normalize),
  };
});
const byCode = new Map(looks.map((l) => [l.code, l]));
export function asPiece(l: Design, style: StyleId): Piece {
  const [slot, width, y, dx] = l.fit;
  return { id: "lib-" + style + "-" + l.code, zh: l.zh, en: l.en, slot, width, y, ...(dx ? { dx } : {}) };
}
export function resolveDesign(id: string) {
  if (typeof id !== "string" || !id.startsWith("lib-")) return;
  const split = id.indexOf("-", 4);
  const style = id.slice(4, split);
  const design = byCode.get(id.slice(split + 1));
  if (design && isStyle(style)) return asPiece(design, style);
}
export function requestedStyle(input: string, explicit?: StyleId): StyleId | undefined {
  if (explicit) return explicit;
  if (/线描|线稿|勾线|黑白|描边|line[ -]?art|outline/i.test(input)) return "ink";
  if (/平涂|扁平|平面风|\bflat\b/i.test(input)) return "pop";
  if (/彩绘|彩画|noto|painted/i.test(input)) return "paint";
  if (/柔光|立体|\b3d\b|fluent/i.test(input)) return "soft";
}
export function matchDesign(name: string, slot: Slot, symbol: string, style: StyleId = "soft") {
  const query = normalize(name);
  const pick = (candidates: Design[]) => candidates.find((l) => l.fit[0] === slot) ?? candidates[0];
  const precise = looks.filter((l) => normalize(l.zh) === query || normalize(l.en) === query);
  const alias = looks.filter((l) => l.keywords.includes(query) && l.fit[0] === slot);
  const glyph = normalize(symbol);
  const design = pick(precise) ?? pick(alias);
  if (design) return asPiece(design, style);
  if (
    !glyph ||
    /色|浅|深|绿|粉|黑|蓝|紫|黄|红|金|银|白|定制|条纹|图案|[a-z]+\s+(red|blue|green)|^(red|green|blue|purple|pink|yellow|white|black)/iu.test(
      name,
    )
  )
    return;
  const exactSymbol = looks.find((l) => normalize(l.glyph) === glyph && l.fit[0] === slot);
  if (
    exactSymbol &&
    (query.length <= normalize(exactSymbol.zh).length + 1 ||
      exactSymbol.keywords.some((k) => k.length >= 3 && k.includes(query)))
  )
    return asPiece(exactSymbol, style);
}
export function suggestDesigns(prompt: string) {
  const text = normalize(prompt);
  return looks
    .map((l) => ({
      l,
      score: Math.max(0, ...l.keywords.map((word) => (text.includes(word) ? word.length : 0))),
    }))
    .filter((v) => v.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, 24)
    .map(({ l }) => [l.zh, l.fit[0]]);
}
