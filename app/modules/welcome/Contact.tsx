import { useRef, useState } from "react";
import { ArrowUpRight, Check, Copy, QrCode, WechatLogo, WhatsappLogo, X } from "@phosphor-icons/react/ssr";
import { COMMUNITY_LINKS } from "../../shared/community-socials";
import { programs, whatsappUrl, type Language, type Program } from "./programs";

type Props = { lang: Language; slug?: Program };
function WeChatId({ lang }: Props) {
  const [status, setStatus] = useState<"copied" | "manual" | null>(null);
  const zh = lang === "zh";
  async function copy() {
    try {
      await navigator.clipboard.writeText(COMMUNITY_LINKS.wechat);
      setStatus("copied");
    } catch {
      setStatus("manual");
    }
  }
  return <div className="cm-wechat-id">
    <span>{zh ? "微信号" : "WeChat ID"}</span>
    <div><strong>{COMMUNITY_LINKS.wechat}</strong>
      <button type="button" onClick={copy} aria-label={zh ? "复制微信号" : "Copy WeChat ID"}>
        {status === "copied" ? <Check size={18} /> : <Copy size={18} />}
        {status === "copied" ? zh ? "已复制" : "Copied" : zh ? "复制" : "Copy"}
      </button>
    </div>
    <span role="status">{status === "manual" ? zh ? "请长按上方微信号手动复制" : "Select and hold the ID above to copy it." : ""}</span>
  </div>;
}

function AccountQR({ lang }: Props) {
  return <figure className="cm-qr">
    <img src="/welcome/official.png" width={240} height={240} alt={lang === "zh" ? "CMI 微信公众号二维码" : "CMI WeChat official account QR code"} loading="lazy" />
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
      <WechatLogo size={24} weight="fill" />{zh ? "微信" : "WeChat"}<QrCode className="cm-launch" size={16} weight="bold" />
    </button>
    <dialog className="cm-modal cm-contact-modal" ref={dialog} aria-label={zh ? "微信联系 CMI" : "Contact CMI on WeChat"} onClick={e => {
      if (e.target === dialog.current) dialog.current?.close();
    }}>
      <div>
        <button className="cm-icon-button cm-close" type="button" onClick={() => dialog.current?.close()} aria-label={zh ? "关闭" : "Close"}><X size={22}/></button>
        <h2>{zh ? "微信联系 CMI" : "CMI on WeChat"}</h2>
        <WeChatId lang={lang} />
        <AccountQR lang={lang} />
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
    <WeChatId lang={lang} />
    <AccountQR lang={lang} />
  </section>;
}
