import type { EventMuseumPoster } from "../activities/activity-catalog";
import { captions } from "./poster-labels";
import type { Program, Copy } from "./programs";

export const groupLabels = {
  workshop: { en: "Workshops", zh: "主题工坊" },
  school: { en: "School visits", zh: "校园行动" },
  special: { en: "Special events", zh: "特别活动" },
  dojo: { en: "AI Dojo", zh: "AI 道场" },
  waytoagi: { en: "WaytoAGI", zh: "WaytoAGI 合作" },
  openmic: { en: "AI Open Mic", zh: "AI 开放麦" },
  calendar: { en: "Calendars", zh: "活动日历" },
  series: { en: "Series posters", zh: "主题海报" },
  related: { en: "Also in the archive", zh: "原栏目其他资料" },
};
export type PosterGroup = keyof typeof groupLabels;
export type GalleryItem = {
  id: string;
  image: string;
  source: string;
  group: PosterGroup;
  label: Copy;
};

const normalize = (value: string) => value.normalize("NFKC").toLowerCase().replace(/[\s\p{S}\p{P}]+/gu, "");

// Legacy series tags include unrelated events. A reviewed image, not a tag or
// article title, is the eligibility criterion for these two temporary galleries.
// A replacement image must also be reviewed before it can appear.
const kitchenImages = new Set([
  "2026-07-15_2247493594_1_02.webp",
  "2026-04-30_2247492501_1_02.webp",
  "2025-07-03_2247486587_1_02.webp",
  "2025-05-25_2247486239_1_03.webp"
]);
const naturalFoodImages = new Set([
  "/media/events/1c3b102d-7095-4c26-862e-ee25bdb1e422/6ec6813a-b574-4d63-948a-df85316e9baa",
  "/media/events/734d2afd-964a-4f1a-bcd0-99a0a8d03027/85ff2e9b-2747-4bda-8568-dfa62571f963",
  "/media/events/e17f8f4c-97a8-4443-a8df-4350b4f2d3bf/0a31f303-e206-45a7-811f-944c72d14556",
  "/media/events/cmi-natural-food-club-01-friday-kitchen/event-poster-cmi-natural-food-club-01-friday-kitchen"
]);

function classify(program: Program, poster: EventMuseumPoster): PosterGroup | null {
  const series = normalize(poster.series?.name ?? "");
  const title = normalize(poster.title);
  const heading = series + " " + title;
  const note = captions[poster.id]?.[2];
  const market = /香格里拉|shangrila/.test(heading) && /市集|集市|摆摊|market/.test(heading);
  switch (program) {
    case "ai-3d":
      if (note === "special") return "special";
      if (!/ai(?:blender)?3d|3dai|人工智能三维/.test(heading) && !/ai3d(?:创意|打印|青少年)?工[作]?坊/.test(normalize(poster.summary))) return null;
      if (/校园|学校|school/.test(heading)) return "school";
      return market ? "special" : "workshop";
    case "ukiyo-e":
      return /浮世绘|ukiyoe/.test(heading) ? "series" : null;
    case "shangri-la":
      return market ? "series" : null;
    case "kitchen":
      return kitchenImages.has(poster.imagePath) ? "series" : null;
    case "natural-food":
      return naturalFoodImages.has(poster.imagePath) ? "series" : null;
    case "talk":
      return /cmitalk/.test(heading) ? note === "related" ? "related" : "series" : null;
    case "ai-dojo":
      if (/ai开放麦|aiopenmic/.test(heading)) return note === "calendar" || /周历|活动日历/.test(title) ? "calendar" : "openmic";
      if (/waytoagi|ai切磋大会/.test(heading)) return "waytoagi";
      return /aidojo|ai道场/.test(heading) ? "dojo" : null;
  }
}

export function programPosters(program: Program, posters: readonly EventMuseumPoster[]): GalleryItem[] {
  const seen = new Set<string>();
  const items: GalleryItem[] = [];
  for (const p of posters) {
    const group = classify(program, p);
    if (!group || seen.has(p.id) || seen.has(p.imagePath)) continue;
    const image = /^[\w.-]+\.(?:jpe?g|png|webp)$/i.test(p.imagePath)
      ? "https://assets.cmi.community/poster-wall/v1/posters/" + p.imagePath
      : /^\/media\/events\/[\w-]+\/[\w.-]+$/.test(p.imagePath) ? p.imagePath : "";
    if (!image) continue;
    const source = /^(?:\/events\/[\w-]+$|https:\/\/(?:mp\.weixin\.qq\.com\/s[/?]|cmi\.community\/events\/))/.test(p.articleUrl) ? p.articleUrl : "";
    const names = captions[p.id];
    items.push({ id: p.id, group, image, source, label: { en: names?.[0] || p.title, zh: names?.[1] || p.title } });
    seen.add(p.id);
    seen.add(p.imagePath);
  }
  const order = Object.keys(groupLabels);
  return items.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
}
