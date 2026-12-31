export const service = "/api/v1/nye";
export const night = Date.parse("2026-12-31T00:00:00+07:00");
export const bells = night + 86400000;
export const finish = bells + 86400000;
export const two = (n: number) => String(n).padStart(2, "0");
export function localClock(t: number) {
  const d = new Date(t + 7 * 3600000);
  return two(d.getUTCHours()) + ":" + two(d.getUTCMinutes());
}
// Times are always defined on 31 December in Chiang Mai. Switching city only
// changes the labels, never the instant used for the countdown or current slot.
export function eventClock(at: number, beijing: boolean) {
  return localClock(at + (beijing ? 3600000 : 0));
}
export const schedule = [
  { id: "market", minutes: 600, summary: "早市采购", en: "Market run", target: "basket" },
  { id: "kitchen", minutes: 780, summary: "一起做饭", en: "Cooking together", target: "basket" },
  { id: "games", minutes: 960, summary: "草地游戏", en: "Garden games", target: "photos" },
  { id: "dinner", minutes: 1080, summary: "跨年聚餐", en: "New Year’s dinner", target: "photos" },
  { id: "radio", minutes: 1140, summary: "全站广播", en: "Radio goes live", target: "fire" },
  { id: "fire", minutes: 1170, summary: "围炉夜话，篝火故事会", en: "Fireside stories", target: "fire" },
  { id: "midnight", minutes: 1440, summary: "迎接 2027", en: "Welcome 2027", target: "clock" },
].map(({ minutes, ...slot }) => {
  const at = night + minutes * 60000;
  return { ...slot, at, time: localClock(at) };
});
export function moment(now: number) {
  const next = schedule.findIndex((item) => item.at > now);
  return next < 0 ? schedule.length - 1 : next - 1;
}
function duration(sec: number) {
  return [two(Math.floor(sec / 3600)), two(Math.floor(sec / 60) % 60), two(sec % 60)].join(":");
}
export function remaining(now: number) {
  return duration(Math.max(0, Math.ceil((bells - now) / 1000)));
}
export function partyClock(now: number) {
  return now < bells ? remaining(now) : "+" + duration(Math.floor((now - bells) / 1000));
}

export type Entry = {
  taken_at?: string | null;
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
export type Tray = { roasts: number; gold: number; burnt: number; recent: FireItem[] };
export type TrayUpdate = { tray: Tray; fire: Omit<FireState, "recent"> };
export type FireItem = {
  recipe?: import("./sugar").Recipe;
  taken_at?: string | null;
  id: number;
  kind: Entry["kind"] | "memory" | "logo" | "letter" | "footprint" | "roast";
  at: number;
  ref: number | null;
  author: string;
  body: string;
  detail: string;
  mine?: number;
};
export type FireState = {
  now: number;
  until: number | null;
  sticks: number;
  kindling?: number;
  total: number;
  recent: FireItem[];
};
export type Board = {
  entries: Entry[];
  direct: boolean;
  onsite?: boolean;
  open: boolean;
  roasts?: number;
  tray?: Tray;
  topic?: string;
  fire?: FireState;
};
export const lighting = schedule.find((slot) => slot.id === "fire")!.at;
export const fireMaxMs = 30 * 60000;
export type NewEntry = Pick<Entry, "kind" | "body" | "author"> &
  Partial<Pick<Entry, "detail" | "price" | "bought" | "taken_at">>;
export const voiceUrl = (id: number, admin = false) => service + "/voice/" + id + (admin ? "?manage=1" : "");
export const pictureUrl = (id: number, admin = false) =>
  service + "/photo/" + id + (admin ? "?manage=1" : "");
export const screens = [
  "welcome",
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
  welcome: ["庆典开屏", "Welcome"],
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
// Stable order shared by the host, the audience and the recording timeline.
export const rounds = [
  {
    name: ["年末对账", "The year"],
    star: "then",
    title: ["这一年，你过得好吗？", "How have you really been this year?"],
    lead: [
      "当初决定一边走一边工作，你想过的日子，和今天差多远？",
      "When you chose to work on the road, did you picture a life like this?",
    ],
    questions: [
      ["今年哪一天，最像你当初想过的生活？", "Which day came closest to the life you pictured?"],
      ["为了这份自由，你放弃了什么？值得吗？", "What did you give up for this freedom? Was it worth it?"],
      ["有哪次选择你后悔过？今天会怎么选？", "What choice do you regret? What would you choose now?"],
    ],
  },
  {
    name: ["美好", "Joy"],
    star: "",
    title: ["哪一刻，你忽然觉得生活真好？", "When did it feel really good to be alive?"],
    lead: [
      "翻一翻手机，找张没发过的照片。拍下它之前的那一分钟，发生了什么？",
      "Find a photo you never posted. What happened in the minute before you took it?",
    ],
    questions: [
      ["那天你在哪里，身边有谁？", "Where were you, and who was there?"],
      ["最让你感动的那个细节，对方知道吗？", "Do they know which little thing moved you?"],
      ["如果那个人坐在火边，你想对他说什么？", "What would you tell them by this fire?"],
    ],
  },
  {
    name: ["开悟", "Clarity"],
    star: "",
    title: ["今年，你在哪一刻突然「开悟」了？", "When did something finally click this year?"],
    lead: [
      "想想以前怎么都绕不过去的一件事。后来，是谁的一句话，或哪次碰壁，让你想通了？",
      "Think of something you were stuck on. What conversation or setback changed your mind?",
    ],
    questions: [
      ["那以前，你一直觉得自己非得做到什么？", "What did you think you had to prove?"],
      ["想通的那天，发生了什么小事？", "What actually happened the day it clicked?"],
      ["后来再碰到同样的事，你哪里做得不一样？", "What did you do differently the next time?"],
    ],
  },
  {
    name: ["AI 与我", "AI & me"],
    star: "now",
    title: ["有了 AI，你把省下的时间给了谁？", "Who got the time you saved with AI?"],
    lead: [
      "回到最近一次合上电脑的时候。那天你早收工了，还是又接了一件活儿？",
      "Think of the last time you closed your laptop. Did you finish early or take on more work?",
    ],
    questions: [
      ["有了 AI，你第一次敢接下什么事？", "What did AI give you the nerve to try?"],
      [
        "更快以后，生活里多了什么，又少了什么？",
        "What entered your life as work sped up? What slipped away?",
      ],
      [
        "就算 AI 做得更好，哪件事你还想亲手做？",
        "What would you still do yourself even if AI did it better?",
      ],
    ],
  },
  {
    name: ["未来", "Ahead"],
    star: "",
    title: ["想起未来，你更期待，还是更担心？", "When you look ahead, do you feel hope or worry?"],
    lead: [
      "回想今年的一次见闻。那天以后，你对未来比从前乐观了，还是悲观了？",
      "What did you see this year that made you more hopeful or more doubtful?",
    ],
    questions: [
      ["哪件亲历的事，最影响你的判断？", "Which experience most shaped that feeling?"],
      ["能让你改变看法的，会是什么？", "What could change your mind?"],
      ["不管明年怎样，哪件事我们可以一起做？", "Whatever happens next year, what can we do together?"],
    ],
  },
  {
    name: ["新年心愿", "A wish"],
    star: "next",
    title: ["2027 年，你最想让哪个愿望成真？", "What do you most want to come true in 2027?"],
    lead: [
      "想象明年清迈的一个普通傍晚。电脑合上了，你在哪儿，正等着谁来吃饭？",
      "Picture an ordinary evening next year. Laptop closed, where are you and who is coming to dinner?",
    ],
    questions: [
      ["为了那样的日子，你想少做一件什么事？", "What would you do less of to make room for that life?"],
      ["有没有一句话，今晚想先说给某个人听？", "Is there something you want to tell someone tonight?"],
      ["下次围坐时，你希望大家问你哪件事的后续？", "When we meet again, what should we ask you about?"],
    ],
  },
] as const;
export const topics = rounds.map((r) => r.title);
export const followUps = rounds.map((r) => r.questions);
export const films = [
  { source: "Google", id: "iBSXzLx78f4", title: "2026 年度搜索", en: "Year in Search 2026", prompt: 5 },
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
    prompt: 3,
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
    prompt: 2,
  },
];
export function videoUrl(id: string, embed: boolean) {
  if (id.startsWith("BV"))
    return embed
      ? "https://player.bilibili.com/player.html?autoplay=0&danmaku=0&page=1&bvid=" + id
      : "https://www.bilibili.com/video/" + id + "/";
  return (embed ? "https://www.youtube-nocookie.com/embed/" : "https://www.youtube.com/watch?v=") + id;
}
