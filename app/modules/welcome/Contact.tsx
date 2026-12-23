import { useRef } from "react";
import { ArrowUpRight, DiscordLogo, GithubLogo, QrCode, RedditLogo, WechatLogo, WhatsappLogo, X } from "@phosphor-icons/react/ssr";
import { COMMUNITY_LINKS } from "../../shared/community-socials";
import { programs, whatsappUrl, type Language, type Program } from "./programs";

type Props = { lang: Language; slug?: Program };
export function CommunityChannels({ lang }: Pick<Props, "lang">) {
  const zh = lang === "zh";
  return <nav className="cm-channels" aria-label={zh ? "社区社交平台" : "CMI on social media"}>
    <a href={COMMUNITY_LINKS.lineGroup} target="_blank" rel="noreferrer"
      aria-label={zh ? "加入 CMI LINE 群" : "Join the CMI LINE group"}>
      <svg width="26" height="26" aria-hidden="true" viewBox="0 0 26 26">
        <path fill="currentColor" d="M25 11.8c0-5.3-5.4-9.6-12-9.6S1 6.5 1 11.8c0 4.8 4.2 8.6 10 9.4.8.1 1 .4.9 1l-.3 1.6c-.1.7.3.9 1 .6C16.5 22.8 25 17.1 25 11.8Z" />
        <path stroke="var(--base)" fill="none" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round"
          d="M5.6 9.7v4.4H8m1.8-4.4v4.4m2.1 0V9.7l3.3 4.4V9.7m5.1 0h-2.9v4.4h2.9m-2.9-2.2h2.7" />
      </svg>
      {zh ? "LINE 群" : "LINE"}
    </a>
    <a href={COMMUNITY_LINKS.bilibili} target="_blank" rel="noreferrer">
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
        <rect x="2" y="6" width="20" height="15" rx="4" />
        <path d="M7 2.5 10 6m7-3.5L14 6m-6 6v3m8-3v3" />
      </svg>
      {zh ? "哔哩哔哩" : "Bilibili"}
    </a>
    <a href={COMMUNITY_LINKS.xiaohongshu} target="_blank" rel="noreferrer">
      <span aria-hidden="true" className="cm-rednote" />
      {zh ? "小红书" : "RedNote"}
    </a>
    <a href={COMMUNITY_LINKS.discord} target="_blank" rel="noreferrer">
      <DiscordLogo size={25} weight="fill" aria-hidden="true" />Discord
    </a>
    <a href={COMMUNITY_LINKS.github} target="_blank" rel="noreferrer">
      <GithubLogo size={24} weight="fill" aria-hidden="true" />GitHub
    </a>
    <a href={COMMUNITY_LINKS.reddit} target="_blank" rel="noreferrer">
      <RedditLogo size={25} weight="fill" aria-hidden="true" />Reddit
    </a>
  </nav>;
}

function AccountQR({ lang, priority = false }: Pick<Props, "lang"> & { priority?: boolean }) {
  return <figure className="cm-qr">
    <img src="/welcome/official.png" width={1163} height={1550}
      loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"}
      alt={lang === "zh" ? "CMI 微信公众号二维码" : "CMI WeChat official account QR code"} />
    <figcaption>{lang === "zh" ? "扫码关注 CMI 微信公众号" : "Scan to follow CMI on WeChat"}</figcaption>
  </figure>;
}

export function Contact({ lang, slug }: Props) {
  const zh = lang === "zh";
  const dialog = useRef<HTMLDialogElement>(null);
  return <div className="cm-actions">
    <a className="cm-button cm-primary" href={whatsappUrl(lang, slug)} target="_blank" rel="noreferrer">
      <WhatsappLogo size={23} weight="bold" />WhatsApp<ArrowUpRight className="cm-launch" size={16} weight="bold" />
    </a>
    <button className="cm-button cm-wechat" type="button" onClick={() => dialog.current?.showModal()} aria-haspopup="dialog">
      <WechatLogo size={24} weight="fill" />{zh ? "微信公众号" : "WeChat Official"}<QrCode className="cm-launch" size={16} weight="bold" />
    </button>
    <dialog className="cm-modal cm-contact-modal" ref={dialog} aria-label={zh ? "CMI 微信公众号" : "CMI on WeChat"} onClick={e => {
      if (e.target === dialog.current) dialog.current?.close();
    }}>
      <div>
        <button className="cm-icon-button cm-close" type="button" onClick={() => dialog.current?.close()} aria-label={zh ? "关闭" : "Close"}><X size={22}/></button>
        <h2>{zh ? "CMI 微信公众号" : "CMI on WeChat"}</h2>
        <AccountQR lang={lang} priority />
      </div>
    </dialog>
  </div>;
}

export function Join({ lang, slug }: Required<Props>) {
  return <section className="cm-join cm-wrap" id="contact">
    <div>
      <h2>{lang === "zh" ? "联系参与" : "Get in touch"}</h2>
      <p>{programs[slug].ask[lang]}</p>
      <Contact lang={lang} slug={slug} />
    </div>
    <AccountQR lang={lang} />
  </section>;
}
