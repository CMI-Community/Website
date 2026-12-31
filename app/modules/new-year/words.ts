import type { Entry } from "./live-model";
type Pair = readonly [string, string];
export type Word = {
  id: string;
  title: Pair;
  lead: Pair;
  prompts: readonly Pair[];
  achievement?: boolean;
  souvenir?: boolean;
};
export const words: Word[] = [
  {
    id: "cross",
    title: ["我与 CMI 交汇的瞬间", "When my path crossed CMI"],
    lead: [
      "想起一回在 CMI 散场后，你还在路上反复琢磨的对话。那天你带着什么心情回家？",
      "Think of a conversation at CMI that stayed with you on the way home. How did you feel?",
    ],
    prompts: [
      ["你第一次觉得「我也在这里面」时，谁在你身边？", "Who was there when you first felt you belonged?"],
      [
        "有哪句批评让你难受，或哪次误会你至今想解释？",
        "What criticism hurt, or what misunderstanding would you still like to clear up?",
      ],
      [
        "如果能回到那一天，你希望我们怎样对待彼此？",
        "If we could go back, how would you want us to treat each other?",
      ],
    ],
  },
  {
    id: "move",
    title: ["7 月 10 日 · 社区搬家", "10 July · Moving"],
    lead: ["搬走了桌椅，什么也跟着搬了过去？", "What came along with the furniture?"],
    prompts: [
      ["你还记得最后搬走的那件东西吗？", "What was the last thing to go?"],
      ["新地方第一次热闹起来，是哪一天？", "When did the new place first feel alive?"],
      ["哪一次相聚让你觉得，CMI 还在？", "When did it feel like CMI again?"],
    ],
  },
  {
    id: "think",
    title: ["维特根斯坦", "Wittgenstein"],
    lead: ["哪一个平常的词，聊完以后变得不太一样？", "Which familiar word changed for you?"],
    prompts: [
      ["你记得当时大家争论的是哪个词吗？", "Which word did the room debate?"],
      ["有没有一次，说着同一个词，却在说不同的事？", "When did one word mean two things?"],
      ["今天，你想怎么解释「社区」？", "How would you explain community now?"],
    ],
  },
  {
    id: "ai",
    title: ["AI+ 闭门工作坊", "AI+ workshop"],
    lead: ["带进房间的问题，出来时变成了什么？", "How did your question change in the room?"],
    prompts: [
      ["有什么事，第一次坐下来试了？", "What did you try for the first time?"],
      ["哪一步需要旁边的人帮忙？", "Where did you need another person?"],
      ["什么决定，你还是想自己做？", "What decision would you keep for yourself?"],
    ],
  },
  {
    id: "cmi",
    title: ["CMI 社区", "CMI Community"],
    lead: ["从「我来参加」到「我来搭把手」。", "From joining in to lending a hand."],
    prompts: [
      ["第一次来，你坐在哪儿？", "Where did you sit the first time?"],
      ["第一次搭把手，是帮了什么忙？", "What was your first small job here?"],
      ["明年想给第一次来的人留个什么位置？", "What space would you make for someone new?"],
    ],
  },
  {
    id: "connect",
    title: ["Connect, make impact", "Connect, make impact"],
    lead: ["哪一次认识，后来变成了一件一起做的事？", "Which meeting led to making something together?"],
    prompts: [
      ["第一句话是怎么说上的？", "What broke the ice?"],
      ["谁把「改天」变成了某一天？", "How did someday turn into a date?"],
      ["这件事给别人带去了什么？", "What did it change for someone else?"],
    ],
  },
  {
    id: "stall",
    title: ["摆摊", "Market stalls"],
    lead: [
      "在新云南市场，二手书和 3D 打印玩具摆上了同一张摊。",
      "Used books and 3D prints at the New Yunnan Market.",
    ],
    prompts: [
      ["哪个物件让路过的人停了下来？", "What made people stop?"],
      ["收摊以后，哪段对话还留着？", "What conversation outlasted the stall?"],
      ["下次你想带什么去摆？", "What would you bring next time?"],
    ],
  },
  {
    id: "nomads",
    souvenir: true,
    title: ["年初的数字游民大会", "Digital Nomad Conference"],
    lead: [
      "年初去大会时，你怎么向陌生人介绍自己？今晚还会这么说吗？",
      "How did you introduce yourself at the conference early this year? Would you say the same tonight?",
    ],
    prompts: [
      ["当时你带着一个什么问题去的？", "What question did you bring with you?"],
      [
        "散场后又和谁见了面？你们后来一起做了什么？",
        "Who did you see again after the conference? What did you do together?",
      ],
      ["大半年过去了，哪种游民生活你还想继续过？", "Which parts of nomad life would you choose again?"],
    ],
  },
  {
    id: "wildfire",
    souvenir: true,
    title: ["野火计划", "Project Wildfire"],
    lead: [
      "第一次听到「野火计划」这四个字，你心里冒出的念头是什么？",
      "What went through your mind the first time you heard the name Project Wildfire?",
    ],
    prompts: [
      ["是谁跟你提起的？那天你们在哪儿？", "Who told you about it, and where were you?"],
      ["哪一步跟当初想的很不一样？", "Which part turned out differently than you expected?"],
      [
        "如果明年有人接着做，你最想把哪段经验传给他？",
        "What would you pass on to someone picking it up next year?",
      ],
    ],
  },
  {
    id: "nomaday",
    souvenir: true,
    title: ["NOMADAY Market · 数字游民市集", "NOMADAY Market"],
    lead: [
      "再逛一回 NOMADAY，你会先拐到哪个摊位，去找谁？",
      "If you could walk through NOMADAY again, whose stall would you head to first?",
    ],
    prompts: [
      ["有没有一件小东西，让你第一次知道朋友还会这个？", "What did a friend make that surprised you?"],
      ["那天你和谁从买卖聊到了生活？", "Who did you end up talking to about life at the market?"],
      ["下次再摆一张桌子，你想跟谁合摊？", "Who would you share a stall with next time?"],
    ],
  },
  {
    id: "supper",
    souvenir: true,
    title: ["食天然 · 一起吃饭", "Shi Tian Ran · Shared meals"],
    lead: [
      "说起「食天然」，先想起的是哪道菜，还是坐在你旁边的那个人？",
      "When you think of Shi Tian Ran, do you remember a dish first, or the person beside you?",
    ],
    prompts: [
      ["哪道菜让你在清迈吃出了家里的味道？", "Which dish in Chiang Mai tasted like home?"],
      [
        "从买菜到洗完最后一只碗，有谁做的小事你一直记得？",
        "From buying groceries to washing up, whose small kindness stayed with you?",
      ],
      [
        "明年第一顿一起吃的饭，你想添双筷子请谁来？",
        "Who would you set an extra place for at our first meal next year?",
      ],
    ],
  },
  {
    id: "table",
    achievement: true,
    title: ["有人出摊，有人开饭", "A stall and a supper"],
    lead: [
      "空想食堂「食天然」第七期，有人去香格里拉摆摊，另一拨人把晚饭端上了桌。",
      "During Kitchen No. 7, some ran a stall at Shangri-La while others made supper.",
    ],
    prompts: [
      ["那天，厨房里谁接过了锅铲？", "Who took over the cooking?"],
      ["同时办两件事，靠的是哪一次搭手？", "Which handoff made both things possible?"],
      ["下一次，什么事你也愿意接过去？", "What would you take on next time?"],
    ],
  },
  {
    id: "school",
    achievement: true,
    title: ["把工坊带进学校", "A workshop at school"],
    lead: [
      "CMI AI+3D 工坊走进清迈蒙福学校。学生带着问题，在 AI 和一台真实的打印机之间找答案。",
      "CMI brought AI and a real 3D printer to students at Montfort in Chiang Mai.",
    ],
    prompts: [
      ["哪个问题让大家围到了机器旁？", "What brought everyone around the printer?"],
      ["哪一步得亲眼看机器跑一遍？", "What needed a real test?"],
      ["哪次提问让带工坊的人也学到了东西？", "What did the facilitators learn?"],
    ],
  },
  {
    id: "lawn",
    achievement: true,
    title: ["在新草地上长出一棵树", "A tree on the new lawn"],
    lead: [
      "十二月，CMI Studio 的草地上，一群人在即兴活动里用身体拼成了一棵树。",
      "In December, friends formed a tree together on the CMI Studio lawn.",
    ],
    prompts: [
      ["谁先做了一个动作？", "Who moved first?"],
      ["你会选做树干、树枝，还是一片叶子？", "Would you be a trunk, a branch or a leaf?"],
      ["哪个瞬间让第一次来的人也加入了？", "When did a newcomer join in?"],
    ],
  },
  {
    id: "home",
    achievement: true,
    title: ["把清迈过成家", "Making Chiang Mai home"],
    lead: [
      "CMI TALK 第 13 期，把「在异乡怎么生活」搬上了中秋的讲台。",
      "CMI TALK No. 13 brought stories of making a home abroad to Mid-Autumn.",
    ],
    prompts: [
      ["听到哪一句，你也想讲自己的故事？", "What made you want to share your own story?"],
      ["第一次有回家的感觉，是在哪条街上？", "Where did you first feel at home?"],
      ["如果下次你上台，开头会怎么说？", "How would you begin your own talk?"],
    ],
  },
  {
    id: "map",
    achievement: true,
    title: ["把口口相传画成地图", "A map made of tips"],
    lead: [
      "大家平时推荐的饭馆、咖啡店和小店，在 CMI 地图上能一起找到了。",
      "Our eating, coffee and shopping tips now live on a shared map.",
    ],
    prompts: [
      ["谁推荐过一家你后来常去的小店？", "Which tip became a regular stop?"],
      ["那家店，你会带谁去？", "Who would you take there?"],
      ["地图上还少了哪个地方，为什么？", "What place is missing and why?"],
    ],
  },
  {
    id: "radio",
    achievement: true,
    title: ["让远方也能听见院子", "A courtyard on air"],
    lead: [
      "CMI 社区电台有了「院子」和「现场」两个频道，远方的朋友也能一起听。",
      "CMI Radio opened Courtyard and Live for friends outside Chiang Mai.",
    ],
    prompts: [
      ["不在清迈时，你最想听见这里的什么声音？", "What sound do you miss from Chiang Mai?"],
      ["这一年，哪一晚最值得录下来？", "Which night would you record again?"],
      ["如果交给你十分钟，你会邀请谁开麦？", "Who would you invite to the mic?"],
    ],
  },
];
const generic: Pair[] = [
  ["提到这个词，你脑子里先出现哪一幕？", "What scene comes to mind?"],
  ["那天谁做了一件值得记住的小事？", "Who did something worth remembering?"],
  ["明年，我们还想一起做什么？", "What would we do together next year?"],
];
export function allWords(entries: Entry[] = []): Word[] {
  return [
    ...words,
    ...entries
      .filter((e) => e.kind === "keyword" && e.visible)
      .map((e) => ({
        id: String(e.id),
        title: [e.body, e.body] as Pair,
        lead: e.detail ? ([e.detail, e.detail] as Pair) : generic[0],
        prompts: generic,
      })),
  ];
}
