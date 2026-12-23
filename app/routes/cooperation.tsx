import { useLocation } from "react-router";
import { contactUrl, programUrl } from "../modules/welcome/programs";
import type { Route } from "./+types/cooperation";
import "./cooperation.css";

const sections = [
  {
    id: "people-and-questions",
    label: "从人和问题出发",
    title: "请从社区中的人和问题出发",
    paragraphs: [
      "我们希望了解：你想与哪些人交流？他们面对什么具体处境？你的经验能帮助大家讨论什么？活动不必适合所有成员，但需要有明确的交流对象和价值。仅把现成内容换一个标题，并不等于与社区建立了关联。",
    ],
  },
  {
    id: "real-practice",
    label: "真实的实践与分享",
    title: "我们看重真实，而不只是表达",
    paragraphs: [
      "分享应与分享者平时实际做的事情相连，而不是专门为 CMI 准备一个“少推广”的版本。亲历、观察和推测，请尽量区分清楚。我们不要求成功履历，也欢迎失败、困惑和未完成的尝试；涉及保密的信息可以不披露。",
    ],
  },
  {
    id: "purpose",
    label: "提前说明合作目的",
    title: "合作目的请提前说清楚",
    paragraphs: [
      "介绍业务、寻找客户、招募成员或建立后续合作，都可以坦诚讨论，但不能以知识交流为名，隐去实际目的。即使参与者不购买、不加入、不继续联系，活动本身也应有独立价值。若主要需求是曝光或转化，请直接说明，不要包装成共同讨论。",
    ],
  },
  {
    id: "equal-dialogue",
    label: "平等对话与独立判断",
    title: "我们期待平等对话，而不是单向说服",
    paragraphs: [
      "讲者、合作方、主理人和参与者，都以具体的人参与交流。专业经验值得尊重，但身份、资源或组织角色，不意味着谁的判断天然更有分量。参与者的生活经验、疑问和不同意见，同样值得认真回应。",
      "分享者需要愿意倾听、接受追问，也允许自己的观点被补充或修正；主理人同样如此。活动应为参与者之间的交流留出空间。我们不要求最终达成一致，也不把认同某套理念作为参与或建立关系的前提。",
      "平等不意味着每个人的专业知识都一样，而是每个人都保有表达、质疑和独立判断的权利。参与者不是等待被教育或被转化的对象。",
    ],
  },
  {
    id: "invitation",
    label: "邀请交流的边界",
    title: "邀请交流，不等于认可或背书",
    paragraphs: [
      "CMI 举办一场活动，不代表认同合作方的全部观点、产品或业务。参与者出席活动，也不等于同意加入组织、接受推销或被进一步联系。后续连接应由参与者自主选择。",
    ],
  },
  {
    id: "confirming-cooperation",
    label: "沟通与合作确认",
    title: "先了解彼此，再确认合作",
    paragraphs: [
      "提出合作时，请简单说明：谁来分享、实际参与过什么、希望讨论什么问题、面向哪些人，以及你希望从合作中获得什么。",
      "我们会结合内容关联、组织能力和社区当下的安排作出选择，也愿意说明关键考量、听取不同意见。开始沟通不代表已经确认合作；暂时不合适，也不等于否定对方的价值。",
    ],
  },
];

const englishSections = [
  {
    id: "people-and-questions",
    label: "People and questions",
    title: "Who would this event help?",
    paragraphs: [
      "Who would you like to meet? What are they dealing with? What could your experience help them explore? An event can serve a small group, as long as it offers something specific to those people. Tell us how your idea connects with their lives.",
    ],
  },
  {
    id: "real-practice",
    label: "Firsthand experience",
    title: "Share what you actually do",
    paragraphs: [
      "We welcome mistakes, questions and work in progress. You don’t need a track record of success. Please distinguish between what you’ve done, what you’ve observed and what you suspect. Keep confidential details private. A sales pitch with less promotion still leaves people wondering what you’ve learned.",
    ],
  },
  {
    id: "purpose",
    label: "Your goals",
    title: "Be open about your goals",
    paragraphs: [
      "If you want to introduce a business, meet clients, recruit people or explore a partnership, tell us up front. The experience should also benefit people who choose to leave without buying, joining or staying in touch. If your main goal is promotion or sales, say so clearly.",
    ],
  },
  {
    id: "equal-dialogue",
    label: "Equal participation",
    title: "Leave room for everyone to think and speak",
    paragraphs: [
      "Speakers, partners, hosts and participants all bring experience. A title or an affiliation gives no one the last word. A participant’s question, story or disagreement deserves a thoughtful response.",
      "Speakers and hosts should listen, welcome follow-up questions and be open to revising their views. Make time for participants to talk to each other too. People can take part and build relationships without agreeing on everything.",
      "Expertise varies. Everyone has the same right to speak, challenge ideas and make up their own mind.",
    ],
  },
  {
    id: "invitation",
    label: "Consent and endorsement",
    title: "What an invitation means",
    paragraphs: [
      "Hosting an event does not imply that CMI endorses a partner’s views, products or business. Attending an event does not imply consent to join an organization, receive sales pitches or be contacted afterwards. Each person chooses whether to stay in touch.",
    ],
  },
  {
    id: "confirming-cooperation",
    label: "Proposing an event",
    title: "Start a conversation",
    paragraphs: [
      "Tell us who would lead the session, what they’ve worked on, the question you’d like to explore, who the event is for and what you hope to gain from the collaboration.",
      "We consider the fit for our community, our capacity and our schedule. We’re happy to explain our thinking and hear other perspectives. An initial conversation leaves the decision open. Timing or fit can prevent us from going ahead even when we value the work.",
    ],
  },
];

const isEnglish = (search: string) => new URLSearchParams(search).get("lang") === "en";

export function meta({ location }: Route.MetaArgs) {
  const en = isEnglish(location.search);
  const title = en ? "Event partnerships · CMI Community" : "CMI 活动合作须知｜CMI Community";
  const description = en ? "How to propose a community event in Chiang Mai and contact CMI about a partnership." : "在提出合作之前，了解 CMI 对真实实践、合作目的、平等对话与参与者自主选择的期待。讨论稿，供合作沟通使用。";
  return [
    { title },
    { name: "description", content: description },
    { tagName: "link", rel: "canonical", href: "https://cmi.community/cooperation" },
    { property: "og:type", content: "article" },
    { property: "og:site_name", content: "CMI Community" },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:url", content: "https://cmi.community/cooperation" },
    { name: "twitter:card", content: "summary" },
  ];
}

export default function Cooperation() {
  const en = isEnglish(useLocation().search);
  const lang = en ? "en" : "zh";
  const content = en ? englishSections : sections;
  const home = programUrl(undefined, lang);
  const contact = <a className="cooperation-contact" href={contactUrl(lang, "partnership")}>
    {en ? "Contact us" : "联系我们"} <span aria-hidden="true">→</span>
  </a>;
  return (
    <div className="cooperation-page" id="top">
      <a className="cooperation-skip" href="#cooperation-content">{en ? "Skip to content" : "跳到正文"}</a>
      <header className="cooperation-header">
        <a className="cooperation-brand" href={home} aria-label={en ? "CMI Community home" : "CMI Community 首页"}>
          <img src="/brand/cmi-community-logo.png" alt="" width="40" height="40" />
          <span>CMI COMMUNITY</span>
        </a>
        <a className="cooperation-language" lang={en ? "zh-CN" : "en"} href={en ? "/cooperation" : "/cooperation?lang=en"}>{en ? "中文" : "English"}</a>
        <a className="cooperation-home" href={home}>{en ? "Home" : "返回首页"} <span aria-hidden="true">↗</span></a>
      </header>

      <main className="cooperation-main">
        <div className="cooperation-intro">
          <p className="cooperation-eyebrow">CMI COMMUNITY · CHIANG MAI</p>
          <h1>{en ? "Event partnerships" : "CMI 活动合作须知"}</h1>
          <p className="cooperation-draft">{en ? "Draft for discussion" : "讨论稿 · 供合作沟通使用"}</p>
          <p className="cooperation-opening">{en ? "Thinking of hosting an event with CMI?" : "在提出合作之前，我们希望先说清楚几件事。"}</p>
          <p>{en ? "We welcome different viewpoints and commercial partnerships. We ask everyone to respect the time, attention and trust of community members. What would make this gathering worth their time?" : "我们欢迎不同经验和观点，也欢迎有商业目的的合作。但社区伙伴的时间、注意力和信任，不能被默认当作可供使用的资源。我们更关心：这次相遇，为什么值得发生？"}</p>
          {contact}
        </div>

        <div className="cooperation-layout">
          <nav className="cooperation-contents" aria-label={en ? "On this page" : "合作须知目录"}>
            <p className="cooperation-eyebrow">{en ? "ON THIS PAGE" : "阅读目录"}</p>
            <ol>
              {content.map((section, index) => (
                <li key={section.id}>
                  <a href={`#${section.id}`}><span aria-hidden="true">0{index + 1}</span>{section.label}</a>
                </li>
              ))}
            </ol>
          </nav>

          <article className="cooperation-article" id="cooperation-content" tabIndex={-1} aria-label={en ? "Partnership guidelines" : "合作须知正文"}>
            {content.map((section, index) => (
              <section className="cooperation-section" id={section.id} key={section.id} aria-labelledby={`${section.id}-title`}>
                <p className="cooperation-section-number" aria-hidden="true">0{index + 1}</p>
                <h2 id={`${section.id}-title`}>{section.title}</h2>
                {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              </section>
            ))}
            <p className="cooperation-closing">{en ? "We hope people leave each gathering with a better understanding of each other and more confidence in their own judgment." : "我们期待的，不只是把一场活动办完，而是让参与者在真实的交流里，更理解彼此，也更有能力形成自己的判断。"}</p>
            {contact}
          </article>
        </div>
      </main>

      <footer className="cooperation-footer">
        <span>CMI COMMUNITY · CHIANG MAI</span>
        <a href="#top">{en ? "Back to top" : "返回顶部"} <span aria-hidden="true">↑</span></a>
      </footer>
    </div>
  );
}
