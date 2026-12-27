import { collections, faces, type Piece } from "./objects";

export const sections = {
  face: ["圆玻璃内的表情", "Behind glass", 123, 158.5],
  cheeks: ["脸颊", "Cheeks", 113, 170],
  hat: ["帽子", "Hat", 166, 78],
  eyes: ["眼镜", "Glasses", 128, 152],
  lip: ["胡子", "Moustache", 89, 179],
  neck: ["领饰", "Neckwear", 116, 257],
  object: ["手持", "Handheld", 155, 389],
} as const;
export type Position = keyof typeof sections;
export type Work = {
  id: string;
  name: string;
  note: string;
  created: number;
  votes: number;
  voted: boolean;
};
export type Entry = { id: string; name: string; slot: Position; kind: "prop" | "ai" };
export const catalog = [...faces, ...collections.flatMap((g) => g.items)];
export const externalId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const usesPicture = (id: string) => externalId.test(id) || id.startsWith("lib-");
export function externalPiece(e: Entry): Piece {
  const [, , width, y] = sections[e.slot];
  return { id: e.id, zh: e.name, en: e.name, slot: e.slot, width, y };
}
export type Match = { head: number; item: Piece };
export const apiRoot = "/api/glass/";
export function artUrl(id: string) {
  return apiRoot + "image/" + id;
}
export const defaultLook =
  "左边笑着戴厨师帽，手拿炒锅；中间戴贝雷帽、打红领结，拿调色盘；右边戴墨镜，抱着笔记本电脑。";
