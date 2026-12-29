import { useRef, useState, useSyncExternalStore } from "react";
import { ArrowUpRight, Check, Copy, WechatLogo, WhatsappLogo } from "@phosphor-icons/react/ssr";
import { COMMUNITY_LINKS } from "../../shared/community-socials";
import { whatsappNumber, whatsappUrl, type ContactTopic, type Language, type Program } from "./programs";

export const contactTitles = {
  general: { en: "Contact us", zh: "联系我们" },
  group: { en: "Join the CMI WeChat group", zh: "微信加群" },
  partnership: { en: "Event partnerships", zh: "活动合作咨询" },
  printing: { en: "Custom 3D printing", zh: "3D 打印定制咨询" },
};

const introductions = {
  general: {
    en: "Have a question or an idea for a collaboration? Message us on either platform.",
    zh: "想参加活动、咨询定制或聊合作？选一种方式直接联系我们。",
  },
  group: {
    en: "Add our organizer on WeChat to request a group invitation.",
    zh: "请先加社区联系人为微信好友，再请对方邀请你入群。",
  },
  partnership: {
    en: "Tell us what you’d like to share and who you hope to reach.",
    zh: "欢迎告诉我们你想分享的内容，以及希望和哪些人交流。",
  },
  printing: {
    en: "For a quote, send a photo, sketch or model with the size and quantity you need.",
    zh: "询价时可以发来图片、草图或模型，附上大致尺寸和数量。",
  },
};

// Until the page is interactive, offer manual copying instead of an inert button.
const subscribe = () => () => {};
function CopyField({ kind, lang }: { kind: "wechat" | "whatsapp"; lang: Language }) {
  const interactive = useSyncExternalStore(subscribe, () => true, () => false);
  const zh = lang === "zh";
  const wechat = kind === "wechat";
  const value = wechat ? COMMUNITY_LINKS.wechat : whatsappNumber;
  const label = wechat ? (zh ? "微信号" : "WeChat ID") : (zh ? "WhatsApp 号码" : "WhatsApp number");
  const field = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<"idle" | "copied" | "manual">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("copied");
      document.dispatchEvent(new CustomEvent("cmi:copied", { detail: kind }));
    } catch {
      // In-app browsers can deny clipboard writes. Keep the exact value selectable.
      field.current?.focus();
      field.current?.select();
      field.current?.setSelectionRange(0, value.length);
      setStatus("manual");
    }
  }

  return <div className="cm-copy" data-kind={kind}>
    <div className="cm-copy-row">
      <input ref={field} aria-label={label} dir="ltr" value={value} readOnly
        onFocus={e => e.currentTarget.select()} onClick={e => e.currentTarget.select()} />
      {interactive && <button type="button" onClick={copy}>
        {status === "copied" ? <Check size={17} weight="bold" /> : <Copy size={17} />}
        <span aria-live="polite">{status === "copied" ? zh ? "已复制" : "Copied"
          : wechat ? zh ? "复制微信号" : "Copy ID" : zh ? "复制号码" : "Copy number"}</span>
      </button>}
    </div>
    {!interactive && <p>{zh ? "长按或选中上方内容即可复制。" : "Press and hold or select the text above to copy it."}</p>}
    {status === "manual" && <p role="status" className="cm-manual">
      {zh ? "浏览器未允许自动复制。请长按上方内容或用键盘复制。" :
        "Automatic copying is blocked. Press and hold the text or use your keyboard to copy it."}
    </p>}
  </div>;
}

type Props = { lang: Language; topic: ContactTopic; slug?: Program; standalone?: boolean };

export function ContactDetails({ lang, topic, slug, standalone }: Props) {
  const zh = lang === "zh";
  const group = topic === "group";
  const Heading = standalone ? "h1" : "h2";
  return <div className="cm-contact-details">
    <Heading>{contactTitles[topic][lang]}</Heading>
    <p className="cm-contact-intro">{introductions[topic][lang]}</p>
    {!group && <section className="cm-method">
      <h3><WhatsappLogo size={24} weight="bold" aria-hidden="true" />WhatsApp</h3>
      <CopyField kind="whatsapp" lang={lang} />
      <a className="cm-start-chat" href={whatsappUrl(lang, slug, topic)} target="_blank" rel="noreferrer">
        {zh ? "打开 WhatsApp 聊天" : "Chat on WhatsApp"} <ArrowUpRight size={17} weight="bold" />
      </a>
    </section>}
    <section className="cm-method">
      <h3><WechatLogo size={25} weight="fill" aria-hidden="true" />{zh ? "微信号" : "WeChat ID"}</h3>
      <CopyField kind="wechat" lang={lang} />
      <p>{zh ? "打开微信，在「添加朋友」里搜索上面的微信号。" :
        "Open WeChat, choose Add Contacts and search for the ID above."}</p>
      {group && <p className="cm-group-note">{zh
        ? "好友申请请备注「想加入 CMI 微信群」。如果已经是好友，直接发这句话就可以。"
        : "Include “I’d like to join the CMI WeChat group” in your friend request. Already connected? Send that message in the chat."}</p>}
    </section>
  </div>;
}
