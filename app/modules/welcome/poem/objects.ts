export const cx = [265, 450, 635];
export const cy = 158.5;
export const radius = 65;
export type Point = { x: number; y: number; pressure?: number };
export type Tool = "emoji" | "dye" | "costume" | "draw";
export type Slot = "face" | "hat" | "eyes" | "cheeks" | "lip" | "neck" | "object";
export type Piece = {
  id: string;
  zh: string;
  en: string;
  slot: Slot;
  width: number;
  y: number;
  dx?: number;
};
export const colors = [
  ["#dc245c", "莓红", "Berry"],
  ["#ff752c", "柿橙", "Persimmon"],
  ["#f6bd13", "藤黄", "Gold"],
  ["#7bb725", "草绿", "Leaf"],
  ["#00a795", "湖绿", "Lagoon"],
  ["#237cee", "海蓝", "Ocean"],
  ["#884adf", "紫藤", "Violet"],
  ["#263549", "墨蓝", "Ink"],
  ["#ffffff", "白色", "White"],
] as const;
export const faces: Piece[] = [
  ["😄", "开怀", "Grin"],
  ["🥰", "喜爱", "Loved"],
  ["😎", "酷", "Cool"],
  ["🥹", "感动", "Touched"],
  ["🤔", "思考", "Thinking"],
  ["🤪", "调皮", "Zany"],
  ["🤩", "惊喜", "Star-struck"],
  ["😭", "大哭", "Crying"],
  ["🥳", "庆祝", "Party"],
  ["🤭", "偷笑", "Giggle"],
  ["🧐", "端详", "Monocle"],
  ["😮", "惊讶", "Surprise"],
  ["😍", "心动", "Heart eyes"],
  ["🤓", "书呆子", "Nerd"],
  ["🥺", "委屈", "Pleading"],
  ["😴", "困了", "Sleepy"],
  ["😡", "生气", "Angry"],
  ["😂", "笑哭", "Joy"],
  ["🙃", "倒过来", "Upside down"],
  ["😇", "天使", "Angel"],
  ["😋", "好吃", "Yum"],
  ["🤗", "拥抱", "Hug"],
  ["😉", "眨眼", "Wink"],
  ["🪶", "羽毛笔", "Quill"],
].map(([id, zh, en]) => ({ id, zh, en, slot: "face", width: 123, y: cy }));

type Entry = [string, string, string, Slot, number, number];
function group(zh: string, en: string, entries: Entry[]) {
  return {
    zh,
    en,
    items: entries.map(([id, zh, en, slot, width, y]): Piece => ({ id, zh, en, slot, width, y })),
  };
}
// Each transparent Blender render has a 5:4 frame. The last two numbers
// are frame width and vertical anchor in the original 900 × 600 artwork.
export const collections = [
  group("帽子", "Hats", [
    ["chef", "厨师帽", "Chef", "hat", 161, 71],
    ["beret", "画家贝雷帽", "Beret", "hat", 163, 89],
    ["builder", "工程师安全帽", "Hard hat", "hat", 157, 83],
    ["straw", "花农草帽", "Sun hat", "hat", 187, 76],
    ["graduate", "学士帽", "Graduation cap", "hat", 178, 77],
    ["cap", "棒球帽", "Baseball cap", "hat", 164, 80],
    ["crown", "皇冠", "Crown", "hat", 149, 77],
    ["magic", "魔术师礼帽", "Top hat", "hat", 172, 70],
    ["fedora", "旅行者毡帽", "Fedora", "hat", 177, 73],
    ["phones", "音乐人耳机", "Headphones", "hat", 177, 143],
  ]),
  group("面饰", "Face", [
    ["specs", "金丝眼镜", "Round glasses", "eyes", 125, 151],
    ["stache", "卷胡子", "Moustache", "lip", 87, 177],
    ["shades", "墨镜", "Sunglasses", "eyes", 124, 150],
    ["blush", "腮红", "Blush", "cheeks", 113, 170],
    ["star", "星星眼镜", "Star frames", "eyes", 130, 152],
  ]),
  group("领饰", "Ties", [
    ["bow", "红领结", "Red bow", "neck", 103, 235],
    ["blue", "蓝领带", "Blue tie", "neck", 139, 278],
    ["orange", "金领带", "Gold tie", "neck", 139, 278],
    ["mintbow", "湖绿领结", "Teal bow", "neck", 100, 235],
    ["red", "红领带", "Red tie", "neck", 139, 278],
    ["rosebow", "紫领结", "Purple bow", "neck", 102, 235],
    ["lilac", "紫领带", "Lilac tie", "neck", 139, 278],
  ]),
  group("随身物", "Objects", [
    ["case", "公文包", "Briefcase", "object", 146, 392],
    ["laptop", "笔记本电脑", "Laptop", "object", 162, 394],
    ["wok", "炒锅", "Wok", "object", 156, 384],
    ["camera", "相机", "Camera", "object", 141, 381],
    ["doctor", "医药箱", "Medical kit", "object", 136, 392],
    ["brush", "调色盘", "Palette", "object", 151, 385],
    ["book", "书本", "Book", "object", 140, 394],
  ]),
];

export function propUrl(id: string) {
  const look = /^lib-(soft|pop|paint|ink)-([a-f0-9]+(?:-[a-f0-9]+)*)$/.exec(id);
  if (look) return "/welcome/looks/" + look[1] + "/" + look[2] + ".webp";
  if (/^[0-9a-f-]{36}$/.test(id)) return "/api/glass/image/" + id;
  return "/welcome/props/" + id + ".webp";
}
export function headAt({ x, y }: Point) {
  return cx.findIndex((center) => Math.hypot(x - center, y - cy) <= radius + 17);
}
export function coords(target: HTMLElement, x: number, y: number): Point {
  const box = target.getBoundingClientRect();
  return { x: ((x - box.left) / box.width) * 900, y: ((y - box.top) / box.height) * 600 };
}
export type Drop = { type: "drop"; at: Point; color: string };
export type Pen = { type: "pen"; path: Point[]; color: string; width: number; erase?: boolean };
export type Rub = { type: "wipe"; path: Point[] };
export type Wear = { type: "wear"; head: number; item: Piece; remove?: boolean };
export type Edit = Drop | Pen | Rub | Wear | { type: "style"; fits: Wear[] } | { type: "clear" };
export function outfit(edits: Edit[]) {
  const current = new Map<string, Wear>();
  for (const action of edits) {
    for (const edit of action.type === "style" ? action.fits : [action]) {
      if (edit.type !== "wear") continue;
      const key = edit.item.slot + edit.head;
      if (edit.remove) current.delete(key);
      else current.set(key, edit);
    }
  }
  return [...current.values()];
}
