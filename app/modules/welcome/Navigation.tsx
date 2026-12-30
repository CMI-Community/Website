import { Trail, type TrailProps } from "./Trail";
import { useEffect, useRef } from "react";
import { ArrowRight, CaretDown, Cube, Globe, Images, List, X } from "@phosphor-icons/react/ssr";
import { contactUrl, menuOrder, programEntryUrl, programUrl, titleFor, type Language } from "./programs";
import { connectNavigation } from "./navigation-controller";

const services = {
  printing: "https://3dprint.cmi.community/",
  printingInSetup: true,
};

type Props = Partial<TrailProps> & {
  lang: Language;
  search?: string;
};

function mainLink(path: string, standalone = false) {
  return standalone && path.startsWith("/") ? "https://cmi.community" + path : path;
}

export function Brand({ lang, standalone }: Pick<Props, "lang" | "standalone">) {
  return <a className="cm-brand" href={mainLink(programUrl(undefined, lang), standalone)} aria-label={lang === "zh" ? "CMI 社区首页" : "CMI Community home"}>
    <img src={standalone ? "/cmi-nav/brand.png" : "/brand/cmi-community-logo.png"} width="52" height="52" alt="" />
    <span>CMI Community</span>
  </a>;
}

export function Navigation({ lang, current, standalone = false, search, ...trail }: Props) {
  const zh = lang === "zh";
  const root = useRef<HTMLElement>(null);
  const site = (path: string) => mainLink(path, standalone);
  const home = current ? site(programUrl(undefined, lang)) : "";
  const content = (path: string) => site(path) + (zh ? "" : "?lang=en");

  useEffect(() => {
    if (root.current) return connectNavigation(root.current, { reactRouter: true });
  }, [lang, current, search]);

  // A visitor may already have opened a native disclosure before React takes over.
  const trigger = (name: "programs" | "services" | "more", label: string) => (
    <summary role="button" data-panel={name} className="cm-trigger"
      aria-controls={"cm-" + name} aria-label={label}>
      {name === "more" ? <><List size={22} /><X size={22} /></> : <>{label}<CaretDown weight="bold" size={12} /></>}
    </summary>
  );
  const moreLinks = <>
    <a href={home + "#events"}>{zh ? "近期活动" : "Events"}</a>
    <a href={home + "#photo-museum"}>{zh ? "照片馆" : "Photos"}</a>
    <a href={home + "#event-museum"}>{zh ? "海报馆" : "Posters"}</a>
    <a href={content("/blog")} aria-current={current === "blog" || current === "article" ? "page" : undefined}>{zh ? "博客" : "Blog"}</a>
    <a href={content("/search")} aria-current={current === "search" ? "page" : undefined}>{zh ? "搜索" : "Search"}</a>
    <a href={content("/tools")}
      aria-current={current === "tools" ? "page" : undefined}>{zh ? "工具" : "Tools"}</a>
  </>;
  return (<>
    <header className="cm-header" ref={root} lang={zh ? "zh-CN" : "en"}>
      <nav className="cm-wrap cm-navigation" aria-label={zh ? "主导航" : "Main navigation"}>
        <Brand lang={lang} standalone={standalone} />
        <div className="cm-nav-set">
          <details className="cm-drop" name="cm-navigation" suppressHydrationWarning>
            {trigger("programs", zh ? "栏目" : "Programs")}
            <div id="cm-programs" className="cm-menu cm-menu-programs">
              {menuOrder.map(key => <a key={key} href={site(programEntryUrl(key, lang))}
                aria-current={current === key ? "page" : undefined}>
                {titleFor(key, lang)} <span aria-hidden="true">→</span>
              </a>)}
              <a className="cm-all-series" href={content("/series")} aria-current={current === "series" || current === "detail" ? "page" : undefined}>
                {zh ? "查看全部系列" : "View all series"} <ArrowRight size={17} aria-hidden="true" />
              </a>
            </div>
          </details>
          <details className="cm-drop" name="cm-navigation" suppressHydrationWarning>
            {trigger("services", zh ? "业务" : "Services")}
            <div id="cm-services" className="cm-menu cm-services">
              <a href={services.printingInSetup ? site(contactUrl(lang, "printing")) : services.printing}>
                <Cube size={23} /><span>{zh ? "3D 打印定制服务" : "Custom 3D printing"}
                  {services.printingInSetup && <small>{zh ? "平台筹备中，点此用微信或 WhatsApp 询价" : "Request a quote via WhatsApp or WeChat"}</small>}
                </span><ArrowRight size={17} />
              </a>
              <a href={programEntryUrl("ukiyo-e", lang)}>
                <Images size={23} /><span>{zh ? "浮世绘作品" : "Ukiyo-e collection"}</span><ArrowRight size={17} />
              </a>
            </div>
          </details>
          <a className="cm-nav-map" href={content("/map")} aria-current={current === "map" || current === "place" ? "page" : undefined}>
            {zh ? "地图" : "Map"}
          </a>
          <div className="cm-wide-links">{moreLinks}</div>
        </div>
        <div className="cm-language" aria-label={zh ? "选择语言" : "Choose language"} role="group">
          <Globe size={18} />
          {(["en", "zh"] as const).map(l => {
            const params = new URLSearchParams(search);
            params.set("lang", l);
            return <a key={l} lang={l === "zh" ? "zh-CN" : "en"}
              className={lang === l ? "active" : ""} aria-current={lang === l ? "true" : undefined}
              href={"?" + params}>{l === "en" ? "EN" : "中文"}</a>;
          })}
        </div>
        <details className="cm-drop cm-mobile-more" name="cm-navigation" suppressHydrationWarning>
          {trigger("more", zh ? "更多导航" : "More links")}
          <div className="cm-menu" id="cm-more">{moreLinks}</div>
        </details>
      </nav>
    </header>
    {current && <Trail current={current} lang={lang} standalone={standalone} {...trail} />}
  </>);
}
