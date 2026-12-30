import content from "./invitation.json";

export const service = "/api/v1/nye";
export const night = Date.parse("2026-12-31T00:00:00+07:00");
export const bells = night + 86400000;
export const finish = bells + 86400000;
export const two = (n: number) => String(n).padStart(2, "0");
export function localClock(t: number) {
  const d = new Date(t + 7 * 3600000);
  return two(d.getUTCHours()) + ":" + two(d.getUTCMinutes());
}
export const schedule = content.chapters.map(({ id, summary, time }, i) => {
  const minutes = [600, 780, 960, 1080, 1226, 1440][i];
  return {
    id,
    summary,
    time: ["10:00", time, time, time, time, "00:00"][i],
    at: night + minutes * 60000,
    en: ["Market run", "Start cooking", "Group games", "Dinner & dancing", "Fire & letters", "Hello, 2027!"][
      i
    ],
    target: ["basket", "basket", "photos", "photos", "fire", "clock"][i],
  };
});
export function moment(now: number) {
  const next = schedule.findIndex((item) => item.at > now);
  return next < 0 ? schedule.length - 1 : next - 1;
}
export function remaining(now: number) {
  const sec = Math.max(0, Math.ceil((bells - now) / 1000));
  return [two(Math.floor(sec / 3600)), two(Math.floor(sec / 60) % 60), two(sec % 60)].join(":");
}

export type Entry = {
  id: number;
  kind: "wish" | "photo" | "grocery" | "voice" | "chat" | "sign" | "keyword";
  author: string;
  body: string;
  detail: string;
  price: number | null;
  created: number;
  created_ms: number;
  published_ms: number | null;
  bought: number;
  visible: number;
  mine: number;
};
export type Board = { entries: Entry[]; direct: boolean; open: boolean; roasts?: number; topic?: string };
export type NewEntry = Pick<Entry, "kind" | "body" | "author"> &
  Partial<Pick<Entry, "detail" | "price" | "bought">>;
export const voiceUrl = (id: number, admin = false) => service + "/voice/" + id + (admin ? "?manage=1" : "");
export const pictureUrl = (id: number, admin = false) =>
  service + "/photo/" + id + (admin ? "?manage=1" : "");
export const screens = [
  "schedule",
  "photos",
  "basket",
  "fire",
  "wishes",
  "memory",
  "logo",
  "cinema",
  "clock",
] as const;
export type Scene = (typeof screens)[number];
export const labels: Record<Scene, [string, string]> = {
  schedule: ["全天日程", "Schedule"],
  photos: ["现场相册", "Photos"],
  basket: ["采购篮", "Groceries"],
  fire: ["赛博篝火夜聊", "Campfire"],
  wishes: ["新年祝福", "Wishes"],
  memory: ["幸福瞬间", "Memories"],
  logo: ["Logo 创作", "Logo art"],
  cinema: ["年度放映", "Films"],
  clock: ["跨年倒数", "Countdown"],
};
export const money = (v: number) => (v / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });
export const topics = [
  ["2026 年，有哪一刻你想再过一遍？", "Which moment of 2026 would you live twice?"],
  ["2026 年最让你感动的事是什么？", "What moved you most in 2026?"],
  ["2026 年你与 AI 的故事。", "Tell us a story about you and AI in 2026."],
  ["2027 年，你想成为什么样的自己？", "Who do you want to become in 2027?"],
  ["2027 年，你想去过怎样的人生？", "What kind of life would you like to lead in 2027?"],
  ["这一桌饭里，哪道菜让你想起了谁？", "Which dish tonight reminds you of someone?"],
  ["如果把这一年剪成一部电影，最后一个镜头是什么？", "If 2026 were a film, what would its last shot be?"],
  [
    "今晚认识的人里，你想约谁再做一件什么事？",
    "Who did you meet tonight, and what would you do together next?",
  ],
];
export const followUps = [
  [
    ["那天，你和谁在一起？", "Who was with you?"],
    ["如果只能留住一个声音，你会选什么？", "What sound would you keep?"],
    ["再过一遍，你会多停留在哪一秒？", "Where would you linger a little longer?"],
  ],
  [
    ["当时发生了哪件很小的事？", "What small thing happened?"],
    ["有没有一句话，你一直记到了今天？", "Which words have stayed with you?"],
    ["如果那个人坐在火边，你想对他说什么？", "What would you tell them by this fire?"],
  ],
  [
    ["今年第一次被 AI 惊到，是在做什么？", "What were you doing when AI first surprised you this year?"],
    ["有没有一次，它把事情越帮越忙？", "When did its help make things harder?"],
    ["有哪件事，明年你还想亲手去做？", "What do you still want to do by hand next year?"],
  ],
  [
    ["你想把今年的哪一点勇气带去明年？", "Which moment of courage will you carry with you?"],
    ["你想允许自己少做哪一件事？", "What will you let yourself do less of?"],
    ["明天起床，能试的第一小步是什么？", "What could you try tomorrow morning?"],
  ],
  [
    ["想象一个普通的周二，你在哪里醒来？", "Where do you wake up on an ordinary Tuesday?"],
    ["晚上回到家，你想和谁吃饭？", "Who is at your dinner table?"],
    ["为了这样的日子，你愿意腾出什么？", "What would you make room for?"],
  ],
  [
    ["这个味道把你带回了哪张饭桌？", "Where does this taste take you?"],
    ["那个人做饭时，常挂在嘴边的是什么？", "What did they always say while cooking?"],
    ["下次想请谁来尝尝你的拿手菜？", "Who would you cook your favourite dish for?"],
  ],
  [
    ["故事开始时，你在哪里？", "Where does the opening scene take place?"],
    ["哪次意外，悄悄改写了后面的故事？", "What surprise changed the plot?"],
    ["片尾字幕里，你最想感谢谁？", "Who gets a special thank-you in the credits?"],
  ],
  [
    ["你是被对方的哪句话吸引的？", "What did they say that caught your attention?"],
    ["只有一个下午，你们可以一起玩什么？", "What could you do together in one afternoon?"],
    ["要不要趁现在，约好一个具体的日子？", "Would you like to pick a date now?"],
  ],
] as const;
export const films = [
  { source: "Google", id: "iBSXzLx78f4", title: "2026 年度搜索", en: "Year in Search 2026", prompt: 6 },
  {
    source: "Bilibili",
    id: "BV1cv1ZzeER8",
    title: "2026，你会如何描述这一年？",
    en: "How would you describe your year?",
    prompt: 0,
  },
  {
    source: "Reuters",
    id: "_c6QWuIsXyY",
    title: "路透镜头里的 2026",
    en: "2026 in Reuters pictures",
    prompt: 1,
  },
  {
    source: "Bilibili",
    id: "BV1K7SgzLEcF",
    title: "2026 大事件年表混剪 · 奇点前夜，世界疯了",
    en: "A 2026 timeline in motion",
    prompt: 2,
  },
  {
    source: "Bilibili",
    id: "BV1ay2Gz9Eb3",
    title: "一口气了解 2026 全球经济",
    en: "The global economy in 2026",
    prompt: 4,
  },
  {
    source: "BBC News",
    id: "ffWrTIiawC0",
    title: "不到 30 分钟，回看 2026",
    en: "2026 in under 30 minutes",
    prompt: 1,
  },
  {
    source: "AFP",
    id: "USTDpFkYEvo",
    title: "定义 2026 的那些事件",
    en: "The events that defined 2026",
    prompt: 3,
  },
];
export function videoUrl(id: string, embed: boolean) {
  if (id.startsWith("BV"))
    return embed
      ? "https://player.bilibili.com/player.html?autoplay=0&danmaku=0&page=1&bvid=" + id
      : "https://www.bilibili.com/video/" + id + "/";
  return (embed ? "https://www.youtube-nocookie.com/embed/" : "https://www.youtube.com/watch?v=") + id;
}
