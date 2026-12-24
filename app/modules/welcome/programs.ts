export type Language = "en" | "zh";
export type Copy = Record<Language, string>;
export const identity = {
  en: "A Chinese-speaking community of digital nomads in Chiang Mai, Thailand.",
  zh: "一个在清迈的华人数字游民社区。",
};
export const marketEnd = "2026-12-27T22:00:00+07:00";
export const programs = {
  "ai-3d": {
    name: { en: "AI + 3D Workshop", zh: "AI + 3D 工作坊" },
    art: "workshop",
    description: {
      en: "Bring a drawing, a pet photo or an idea. Use AI to make a 3D model, refine it in Blender and see how a 3D printer brings it to life.",
      zh: "带一张画、一张宠物照片，或一个想法来。试试用 AI 建模，在 Blender 里调整细节，再看 3D 打印机怎样把它变成手里的小物件。",
    },
    ask: { en: "Tell us what you’d like to make and when you’re free. We’ll help you check the next session and material costs.", zh: "告诉我们你想做什么、哪天有空，来之前先确认场次和材料费用。" },
  },
  "ukiyo-e": {
    name: { en: "Ukiyo-e Prints", zh: "浮世绘" },
    art: "prints",
    description: {
      en: "Take a closer look at the Japanese woodblock prints from our market stall. Browse the CMI collection by artist or title and open a print to see the details.",
      zh: "在摊位上看到喜欢的日本浮世绘？打开 CMI 收藏图录，按画师或题名查找，点开作品细看。",
    },
    ask: { en: "Send us a print number or a screenshot if you’d like to see a work in person.", zh: "想看实物，可以把作品编号或截图发给我们，约时间一起看。" },
  },
  "shangri-la": {
    name: { en: "Shangri-La Market", zh: "香格里拉市集" },
    art: "market",
    description: {
      en: "Our Christmas stall at Shangri-La Chiang Mai brings Japanese woodblock prints and 3D creations to the same table. Explore the prints or see how to make a model of your own.",
      zh: "在清迈香格里拉酒店的圣诞市集上，CMI 把日本浮世绘和 3D 打印小物摆在了一起。可以慢慢看画，也可以了解怎么做出自己的模型。",
    },
    ask: { en: "Tell us what caught your eye at the stall, or send a photo so we can help you find it.", zh: "告诉我们你在摊位上看中了什么，也可以直接发照片来问。" },
  },
  "ai-dojo": {
    name: { en: "AI Dojo", zh: "AI 道场" },
    art: "dojo",
    description: {
      en: "Bring a real task, like making a sales sheet for a market stall. We try it together, explain AI terms as they come up and compare what worked when we meet again.",
      zh: "带着生活里的问题来，一起用 AI 动手。想给摊位做一张记账表，就从这张表开始。碰到不懂的词，当场讲明白。回去用一用，下次再一起改。",
    },
    ask: { en: "What would you like to try? Tell us when you’ll be in Chiang Mai and ask about the next session.", zh: "说说你想试哪件事、什么时候在清迈，来之前先联系确认道场安排。" },
  },
  kitchen: {
    name: { en: "Community Kitchen", zh: "空想食堂" },
    art: "kitchen",
    description: {
      en: "We make dinner together and sit down at the same table. Bring a dish you love, learn to fold dumplings or pull up a chair and help with the vegetables.",
      zh: "大家凑一桌晚饭，从备菜一直聊到收碗。你可以露一手家常菜，跟着大家学包饺子，也可以搬把椅子坐下来帮忙择菜。",
    },
    ask: { en: "Ask when we’re cooking next and what to bring. Let us know about any dietary needs.", zh: "问问下次什么时候开饭、适合带什么。有什么忌口，也请提前告诉我们。" },
  },
  "natural-food": {
    name: { en: "Natural Food Club", zh: "食天然" },
    art: "natural",
    description: {
      en: "Follow an ingredient from the market or garden to the dinner table. Past Fridays have included shopping for produce, tending a vegetable patch and cooking together.",
      zh: "跟着食材从菜市、小菜园走到餐桌。我们在周五一起逛过菜市、打理过菜园，也围着篝火吃饭聊天。",
    },
    ask: { en: "Ask about the next gathering and whether to bring an ingredient or a dish to share.", zh: "来问问下一次的主题，确认要带食材，还是带一道拿手菜。" },
  },
  talk: {
    name: { en: "CMI Talk", zh: "CMI Talk" },
    art: "talk",
    description: {
      en: "People in our community tell stories from their own lives. How does Chiang Mai become home? What do children want their parents to hear? Come listen or share a story of your own.",
      zh: "听社区伙伴讲自己的生活。怎么把清迈过成家？孩子有什么话想让父母听见？你可以来听，也可以带一个自己的故事来。",
    },
    ask: { en: "Ask about the next talk, or tell us a little about the story you’d like to share.", zh: "想来听下一场，或想上台讲一个故事，都可以直接联系我们。" },
  },
} as const;
export type Program = keyof typeof programs;
export const isProgram = (slug: string): slug is Program => Object.hasOwn(programs, slug);

// The market shortcuts and the navigation can be curated independently of D1 series.
export const homeOrder: Program[] = ["ai-3d", "ukiyo-e", "shangri-la", "ai-dojo", "kitchen", "natural-food", "talk"];
export const menuOrder: Program[] = ["ai-3d", "ukiyo-e", "shangri-la", "kitchen", "natural-food", "talk", "ai-dojo"];
// These destinations replace the local detail page, including for old bookmarks.
export const directProgramUrls: Partial<Record<Program, string>> = {
  "ai-3d": "https://program.cmi.community/3D-AI-workshop#gifts",
  "ukiyo-e": "https://tool.cmi.community/ukiyo-e/",
};
export function programUrl(slug: Program | undefined, lang: Language) {
  const direct = slug && directProgramUrls[slug];
  if (direct) {
    const url = new URL(direct);
    url.searchParams.set("lang", lang);
    return url.href;
  }
  return (slug ? "/programs/" + slug : "/") + (lang === "zh" ? "?lang=zh" : "");
}
// The printed Dojo QR leads to the standalone home. Keep /programs/ai-dojo for its event archive.
export function programEntryUrl(slug: Program, lang: Language) {
  if (slug === "ai-dojo") return "https://program.cmi.community/ai-dojo" + (lang === "zh" ? "?lang=zh" : "");
  return programUrl(slug, lang);
}
export const titleFor = (slug: Program, lang: Language) =>
  (slug === "talk" ? "" : "CMI ") + programs[slug].name[lang];
export const whatsappNumber = "+66641565702";
export type ContactTopic = "general" | "group" | "printing" | "partnership";

export function contactUrl(lang: Language, topic: ContactTopic = "general", slug?: Program) {
  const params = new URLSearchParams();
  if (lang === "zh") params.set("lang", lang);
  if (topic !== "general") params.set("topic", topic);
  if (slug) params.set("program", slug);
  return "/contact" + (params.size ? "?" + params : "");
}

export function whatsappUrl(lang: Language, slug?: Program, topic: ContactTopic = "general") {
  const zh = lang === "zh";
  const subject = slug ? titleFor(slug, lang) : "CMI Community";
  const message = topic === "printing"
    ? zh ? "你好！我想咨询 3D 打印定制和报价。" : "Hi! Could I get a quote for a custom 3D print?"
    : topic === "partnership"
      ? zh ? "你好！我想与 CMI 聊聊活动合作。" : "Hi! I’d like to discuss an event partnership with CMI."
      : zh ? "你好！我想了解" + subject + "。" : "Hi! I’d like to know more about " + subject + ".";
  return "https://wa.me/" + whatsappNumber.slice(1) + "?text=" + encodeURIComponent(message);
}
