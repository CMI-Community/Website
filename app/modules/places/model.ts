export const categories = {
  food: ["美食", "Food"],
  cafe: ["咖啡饮品", "Drinks"],
  outing: ["游玩", "Explore"],
  shop: ["逛街", "Shops"],
  life: ["生活", "Daily life"],
} as const;
export type Category = keyof typeof categories;
export const sharedList = "https://maps.app.goo.gl/Fd9xLMAEsUwrQQ9q8?g_st=i";
export type Place = {
  id: number;
  title: string;
  category: Category;
  placeId: string | null;
  photo: string | null;
  lat: number | null;
  lng: number | null;
  pointSource: string;
  note: string;
  zh: string;
  en: string;
  tags: string[];
  terms: string[];
  recommendation: string;
  recommendationEn: string;
  met: string;
  version: number;
  votes: number;
  voted: boolean;
  comments: number;
};
export type Message = { id: number; name: string; body: string; created: number };
export type Edits = Pick<
  Place,
  | "title"
  | "category"
  | "placeId"
  | "lat"
  | "lng"
  | "zh"
  | "en"
  | "tags"
  | "terms"
  | "recommendation"
  | "recommendationEn"
  | "met"
  | "version"
> & { links: string[] };
export const label = (pair: string, en: boolean) => pair.split("|")[en ? 1 : 0] || pair.split("|")[0];
export const intro = (p: Place, en: boolean) => (en ? p.en : p.zh) || p.zh || p.en;
export const story = (p: Place, en: boolean) =>
  (en ? p.recommendationEn : p.recommendation) || p.recommendation || p.recommendationEn;
export const pathFor = (id: number, en: boolean) => "/map/" + id + (en ? "?lang=en" : "");
export const pin = (p: Place) => (p.lat === null || p.lng === null ? "" : p.lat + "," + p.lng);
export function mapsFor(p: Place) {
  const target = p.placeId ? p.title : pin(p);
  const query = new URLSearchParams({ api: "1", query: target });
  const directions = new URLSearchParams({ api: "1", destination: target });
  if (p.placeId) {
    query.set("query_place_id", p.placeId);
    directions.set("destination_place_id", p.placeId);
  }
  return {
    map: "https://www.google.com/maps/search/?" + query,
    route: "https://www.google.com/maps/dir/?" + directions,
  };
}

// Keep Thai combining vowels and tone marks. Fold Latin diacritics and
// punctuation so “bird’s nest”, “birds nest” and “Birds-nest” meet.
const simplified: Record<string, string> = {
  邁: "迈",
  場: "场",
  購: "购",
  雲: "云",
  週: "周",
  華: "华",
  窩: "窝",
  髮: "发",
  護: "护",
  機: "机",
  電: "电",
  視: "视",
  書: "书",
  廳: "厅",
  飯: "饭",
  麵: "面",
  藝: "艺",
  術: "术",
  買: "买",
  裡: "里",
  發: "发",
  頭: "头",
  賣: "卖",
};
export function normalize(s: string) {
  return s
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f\u200b-\u200d'’`]/g, "")
    .replace(/[邁場購雲週華窩髮護機電視書廳飯麵藝術買裡發頭賣]/g, (c) => simplified[c])
    .replace(/[\p{P}\p{S}\s]+/gu, " ")
    .trim();
}
export function words(q: string) {
  return normalize(q.slice(0, 120))
    .replace(
      /^(?:我想要?|我要|(?:清迈)?哪里(?:可以|能|有)?|在哪[里儿]?|想去|附近的|想)?(?:买[到点]?|吃[到点]?|找个?)(?=[\p{Script=Han}]{2})/u,
      "",
    )
    .replace(/^(?:清迈)?(?:哪里|哪儿)有卖?(?=[\p{Script=Han}]{2})/u, "")
    .replace(/^(?:where (?:can i |to )?|i want to )?(?:buy|find|get|eat) (?:some )?/, "")
    .split(/\s+/)
    .filter(Boolean);
}
export function scorePlace(p: Place, tokens: string[]) {
  if (!tokens.length) return 1;
  const fields = [
    normalize(p.title),
    normalize([p.note, ...p.tags, ...categories[p.category]].join(" ")),
    normalize(p.terms.join(" ")),
    normalize([p.zh, p.en, p.recommendation, p.recommendationEn, p.met, pin(p)].join(" ")),
  ];
  let score = 0;
  for (const term of tokens) {
    const rank = fields.findIndex((field) => field.includes(term));
    if (rank < 0) return 0;
    score += [12, 7, 5, 2][rank];
  }
  return score + (fields[0] === tokens.join(" ") ? 30 : 0);
}
export function filterPlaces(list: Place[], q = "", category = "all", tag = "", order = "original") {
  const tokens = words(q);
  return list
    .filter((p) => (category === "all" || p.category === category) && (!tag || p.tags.includes(tag)))
    .map((p) => ({ p, score: scorePlace(p, tokens) }))
    .filter((r) => r.score)
    .sort(
      (a, b) =>
        (order === "votes"
          ? b.p.votes - a.p.votes
          : order === "comments"
            ? b.p.comments - a.p.comments
            : 0) ||
        b.score - a.score ||
        a.p.id - b.p.id,
    )
    .map((r) => r.p);
}
export function distanceKm(a: Place, b: Place) {
  if (a.lat === null || a.lng === null || b.lat === null || b.lng === null) return Infinity;
  const r = Math.PI / 180;
  return (
    12742 *
    Math.asin(
      Math.min(
        1,
        Math.sqrt(
          Math.sin(((a.lat - b.lat) * r) / 2) ** 2 +
            Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((a.lng - b.lng) * r) / 2) ** 2,
        ),
      ),
    )
  );
}
