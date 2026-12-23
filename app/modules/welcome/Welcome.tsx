import type { PropsWithChildren } from "react";
import { ArrowDown, ArrowLeft, ArrowUpRight, Asterisk, MapPin } from "@phosphor-icons/react/ssr";
import { getProjectIssuePath, PROJECT_SERIES } from "../projects/project-catalog";
import { COMMUNITY_LINKS } from "../../shared/community-socials";
import { Contact, Join } from "./Contact";
import { Gallery } from "./Gallery";
import { Brand, Navigation, services } from "./Navigation";
import { homeOrder, identity, programEntryUrl, programUrl, programs, titleFor, marketEnd, type Program, type Language } from "./programs";
import type { GalleryItem } from "./catalog";

type Props = { lang: Language };
type Detail = Props & { slug: Program; items: GalleryItem[]; unavailable: boolean; ended: boolean };

function Footer({ lang }: Props) {
  const zh = lang === "zh";
  return <footer className="cm-footer"><div className="cm-wrap">
    <Brand lang={lang} />
    <a href="/series">{zh ? "全部系列" : "Series archive"}</a>
    <a href="/cooperation">{zh ? "活动合作须知" : "Event partnerships"}</a>
    <a href={COMMUNITY_LINKS.xiaohongshu}>{zh ? "小红书" : "RedNote"}</a>
    <a href={COMMUNITY_LINKS.bilibili}>Bilibili</a>
    <a href={COMMUNITY_LINKS.discord}>Discord</a>
    <a href={COMMUNITY_LINKS.github}>GitHub</a>
    <a href={COMMUNITY_LINKS.reddit}>Reddit</a>
  </div></footer>;
}

function Art({ slug, card = false }: { slug: Program; card?: boolean }) {
  return <div className="cm-art" data-art={programs[slug].art} aria-hidden="true">
    <img src={"/welcome/" + programs[slug].art + ".webp"} alt="" loading={card ? "lazy" : "eager"} decoding="async" />
  </div>;
}

export function Welcome({ lang, children }: PropsWithChildren<Props>) {
  const zh = lang === "zh";
  return <div id="home" lang={zh ? "zh-CN" : "en"}>
    <Navigation lang={lang} />
    <main>
      <div className="cm-shell">
        <section className="cm-hero" aria-labelledby="cm-title">
          <div className="cm-wrap cm-hero-inner">
            <div className="cm-intro">
              <h1 id="cm-title">CMI <em>Community</em></h1>
              <div className="cm-values">{(zh ? ["连接彼此", "一起创造", "让影响发生"] : ["Connect", "Make", "Impact"]).map(value =>
                <span key={value}>{value}</span>)}
              </div>
              <p>{identity[lang]}</p>
              <Contact lang={lang} />
            </div>
            <div className="cm-glass" aria-hidden="true"><img src="/welcome/hero.webp" width="1536" height="1024" alt="" fetchPriority="high" /></div>
          </div>
        </section>
        <section className="cm-programs cm-wrap" id="programs" aria-labelledby="cm-program-title">
          <div className="cm-section-title">
            <h2 id="cm-program-title"><Asterisk size={31} weight="bold" aria-hidden="true" />{zh ? "社区栏目" : "Our programs"}</h2>
            <a className="cm-text-link" href="#events">{zh ? "近期活动" : "What’s on"} <ArrowDown size={18} weight="bold" /></a>
          </div>
          <div className="cm-program-grid">
            {homeOrder.map(key => <a className="cm-card" key={key} href={programEntryUrl(key, lang)} data-program={key} data-art={programs[key].art} aria-label={titleFor(key, lang)}>
              <div><h3>{programs[key].name[lang]}</h3><ArrowUpRight size={21} weight="bold" /></div>
              <Art slug={key} card />
            </a>)}
          </div>
        </section>
      </div>
      {children}
    </main>
    <div className="cm-shell"><Footer lang={lang} /></div>
  </div>;
}

function DojoProjects({ lang }: Props) {
  const zh = lang === "zh";
  return <section className="cm-wrap cm-projects" id="projects">
    <div><h2>{zh ? "相关活动" : "Related events"}</h2>
      <p>{zh ? "这里也收录了 WaytoAGI 发起、CMI 在清迈组织的切磋大会，以及社区的 AI 开放麦。" :
        "Explore past AI Open Mic sessions and WaytoAGI meetups hosted in Chiang Mai by CMI."}</p>
    </div>
    <div>{PROJECT_SERIES.filter(s => s.slug === "waytoagi").flatMap(series => series.issues.map(issue =>
      <a key={issue.id} href={issue.publication.kind === "external" ? issue.publication.href : getProjectIssuePath(series, issue, zh ? "zh-CN" : "en")}
        target="_blank" rel="noreferrer"><span>WaytoAGI #{issue.number}</span>
        <b>{zh ? issue.title : issue.slug === "lanna-museum" ? "A day at the museum" : "Improv and AI short films"}</b>
        <ArrowUpRight size={19} /></a>))}
    </div>
  </section>;
}

function Details({ slug, lang, ended }: Pick<Detail, "slug" | "lang" | "ended">) {
  const zh = lang === "zh";
  if (slug === "ai-dojo") return <div className="cm-related">
    <a className="cm-text-link" href={programEntryUrl(slug, lang)}>
      {zh ? "道场主页与参与方式" : "Visit the Dojo and find out how to join"}<ArrowUpRight size={18} />
    </a>
  </div>;
  if (slug === "shangri-la") return <>
    <div className="cm-when"><MapPin size={22} />
      <div><b>{ended ? (zh ? "市集已结束 · " : "Market ended · ") : ""}{zh ? "2026 年 12 月 18–27 日" : "18–27 Dec 2026"}</b>
        <span>{zh ? "清迈时间 18:00–22:00 · 酒店二楼 Kad Kafé 旁草坪" : "6–10 pm local time · Level 2 lawn, next to Kad Kafé"}</span></div>
    </div>
    <div className="cm-related">
      {(["ai-3d", "ukiyo-e"] as const).map(p => <a key={p} className="cm-text-link" href={programUrl(p, lang)}>{programs[p].name[lang]} <ArrowUpRight size={17} /></a>)}
    </div>
  </>;
  if (slug === "ukiyo-e" || slug === "ai-3d") return <div className="cm-related">
    <a className="cm-text-link" target="_blank" rel="noreferrer" href={slug === "ukiyo-e" ? services.prints(lang) : "https://program.cmi.community/3D-AI-workshop?lang=" + lang}>
      {slug === "ukiyo-e" ? zh ? "打开浮世绘作品图录" : "Explore the print collection" : zh ? "查看工坊指南" : "See the workshop guide"}<ArrowUpRight size={18} />
    </a>
  </div>;
  return null;
}

export function ProgramPage({ slug, lang, items, unavailable, ended }: Detail) {
  const zh = lang === "zh";
  const program = programs[slug];
  return <div className="cm-shell" lang={zh ? "zh-CN" : "en"}>
    <Navigation lang={lang} current={slug} />
    <main>
      <section className="cm-detail" data-art={program.art}>
        <div className="cm-wrap cm-detail-inner">
          <div className="cm-detail-copy">
            <a href={programUrl(undefined, lang) + "#programs"} className="cm-back"><ArrowLeft size={17} />{zh ? "全部栏目" : "All programs"}</a>
            <h1>{titleFor(slug, lang)}</h1>
            <p>{slug === "shangri-la" && ended
              ? zh ? "这次市集已结束。欢迎回看摊位上的浮世绘与 AI + 3D 作品，或联系我们了解后续活动。"
                : "The market has ended. Revisit the prints and 3D creations from our stall, or contact us about future events."
              : program.description[lang]}</p>
            <Details lang={lang} slug={slug} ended={ended} />
            <div className="cm-detail-actions"><Contact lang={lang} slug={slug} />
              <a className="cm-text-link" href="#posters">{zh ? "看海报" : "Posters"} <ArrowDown size={18}/></a>
            </div>
          </div>
          <Art slug={slug} />
        </div>
      </section>
      {slug === "ai-dojo" && <DojoProjects lang={lang} />}
      <div className={items.length === 1 ? "cm-single cm-wrap" : undefined}>
        <Gallery items={items} lang={lang} unavailable={unavailable} />
        <Join lang={lang} slug={slug} />
      </div>
    </main>
    <Footer lang={lang} />
  </div>;
}

export const marketHasEnded = (now: number) => now >= Date.parse(marketEnd);
