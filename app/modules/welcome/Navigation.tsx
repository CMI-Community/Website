import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, CaretDown, Cube, Globe, Images, List, X } from "@phosphor-icons/react/ssr";
import { contactUrl, menuOrder, programEntryUrl, programUrl, titleFor, type Language, type Program } from "./programs";
import "./welcome.css";

const services = {
  printing: "https://3dprint.cmi.community/",
  printingInSetup: true,
};

type Panel = "programs" | "services" | "more";
type Props = { lang: Language; current?: Program };

export function Brand({ lang }: { lang: Language }) {
  return <a className="cm-brand" href={programUrl(undefined, lang)} aria-label={lang === "zh" ? "CMI 社区首页" : "CMI Community home"}>
    <img src="/brand/cmi-community-logo.png" width="52" height="52" alt="" />
    <span>CMI Community</span>
  </a>;
}

export function Navigation({ lang, current }: Props) {
  const zh = lang === "zh";
  const [panel, setPanel] = useState<Panel | null>(null);
  const root = useRef<HTMLElement>(null);
  const panelId = useId();
  const home = current ? programUrl(undefined, lang) : "";
  const toggle = (name: Panel) => setPanel(panel === name ? null : name);

  useEffect(() => {
    if (!panel) return;
    const outside = (e: Event) => {
      if (e.target instanceof Node && !root.current?.contains(e.target)) setPanel(null);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      root.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus();
      setPanel(null);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [panel]);

  const trigger = (name: Panel, label: string) => (
    <button type="button" data-panel={name} className="cm-trigger" onClick={() => toggle(name)}
      aria-expanded={panel === name} aria-controls={panel === name ? panelId : undefined} aria-label={label}>
      {name === "more" ? (panel === name ? <X size={22} /> : <List size={22} />) : <>{label}<CaretDown weight="bold" size={12} /></>}
    </button>
  );
  const moreLinks = <>
    <a href={home + "#events"}>{zh ? "近期活动" : "Events"}</a>
    <a href={home + "#photo-museum"}>{zh ? "照片馆" : "Photos"}</a>
    <a href={home + "#event-museum"}>{zh ? "海报馆" : "Posters"}</a>
    <a href="/blog">{zh ? "博客" : "Blog"}</a>
    <a href="https://tool.cmi.community/" target="_blank" rel="noreferrer">{zh ? "工具" : "Tools"} <ArrowUpRight size={14} /></a>
  </>;
  return (
    <header className="cm-header" ref={root}>
      <nav className="cm-wrap cm-navigation" aria-label={zh ? "主导航" : "Main navigation"} onClick={e => {
        if (e.target instanceof Element && e.target.closest("a")) setPanel(null);
      }}>
        <Brand lang={lang} />
        <div className="cm-nav-set">
          <div className="cm-drop">
            {trigger("programs", zh ? "栏目" : "Programs")}
            {panel === "programs" && <div id={panelId} className="cm-menu cm-menu-programs">
              {menuOrder.map(key => <a key={key} href={programEntryUrl(key, lang)} aria-current={current === key && key !== "ai-dojo" ? "page" : undefined}>
                {titleFor(key, lang)} <span aria-hidden="true">↗</span>
              </a>)}
              <a className="cm-all-series" href="/series">
                {zh ? "查看全部系列" : "View all series"} <ArrowRight size={17} aria-hidden="true" />
              </a>
            </div>}
          </div>
          <div className="cm-drop">
            {trigger("services", zh ? "业务" : "Services")}
            {panel === "services" && <div id={panelId} className="cm-menu cm-services">
              <a href={services.printingInSetup ? contactUrl(lang, "printing") : services.printing}>
                <Cube size={23} /><span>{zh ? "3D 打印定制服务" : "Custom 3D printing"}
                  {services.printingInSetup && <small>{zh ? "平台筹备中，点此用微信或 WhatsApp 询价" : "Request a quote via WhatsApp or WeChat"}</small>}
                </span><ArrowUpRight size={17} />
              </a>
              <a href={programEntryUrl("ukiyo-e", lang)} target="_blank" rel="noreferrer">
                <Images size={23} /><span>{zh ? "浮世绘作品" : "Ukiyo-e collection"}</span><ArrowUpRight size={17} />
              </a>
            </div>}
          </div>
          <div className="cm-wide-links">{moreLinks}</div>
        </div>
        <div className="cm-language" aria-label={zh ? "选择语言" : "Choose language"} role="group">
          <Globe size={18} />
          {(["en", "zh"] as const).map(l => <a key={l} lang={l === "zh" ? "zh-CN" : "en"}
            className={lang === l ? "active" : ""} aria-current={lang === l ? "true" : undefined}
            href={programUrl(current, l)}
            onClick={e => {
              e.preventDefault();
              setPanel(null);
              if (lang === l) return;
              const url = new URL(location.href);
              url.searchParams.set("lang", l);
              location.replace(url.href);
            }}>{l === "en" ? "EN" : "中文"}</a>)}
        </div>
        <div className="cm-drop cm-mobile-more">
          {trigger("more", zh ? "更多导航" : "More links")}
          {panel === "more" && <div className="cm-menu" id={panelId}>{moreLinks}</div>}
        </div>
      </nav>
    </header>
  );
}
