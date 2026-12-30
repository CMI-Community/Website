import { ViewportImage } from "../media/ViewportMedia";
import type { PropsWithChildren } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, Asterisk, MapPin } from "@phosphor-icons/react/ssr";
import { getProjectIssuePath, PROJECT_SERIES } from "../projects/project-catalog";
import { COMMUNITY_LINKS } from "../../shared/community-socials";
import { CommunityChannels, Contact, Join } from "./Contact";
import { RadioEntry } from "./RadioEntry";
import { GlassLogo } from "./GlassLogo";
import { NewYearCountdown } from "./NewYearCountdown";
import { Festival } from "../new-year/Festival";
import { useSeason } from "../new-year/season";
import { Gallery } from "./Gallery";
import "./welcome.css";
import { Brand, Navigation } from "./Navigation";
import { contactUrl, homeOrder, identity, programEntryUrl, programs, titleFor, marketEnd, type Program, type Language } from "./programs";
import type { GalleryItem } from "./catalog";

type Props = { lang: Language };
type Detail = Props & { slug: Program; items: GalleryItem[]; unavailable: boolean; ended: boolean };

function Footer({ lang }: Props) {
  const zh = lang === "zh";
  return <footer className="cm-footer"><div className="cm-wrap">
    <Brand lang={lang} />
    <a href={contactUrl(lang)}>{zh ? "联系我们" : "Contact us"}</a>
    <a href={contactUrl(lang, "group")}>{zh ? "微信加群" : "Join WeChat group"}</a>
    <a href={zh ? "/cooperation" : "/cooperation?lang=en"}>{zh ? "活动合作须知" : "Event partnerships"}</a>
    <a href={zh ? "/versions" : "/versions?lang=en"}>{zh ? "版本记录" : "Version history"}</a>
    <a target="_blank" rel="noreferrer" href={COMMUNITY_LINKS.lineGroup}>{zh ? "LINE 群" : "LINE group"}</a>
    <a target="_blank" rel="noreferrer" href={COMMUNITY_LINKS.xiaohongshu}>{zh ? "小红书" : "RedNote"}</a>
    <a target="_blank" rel="noreferrer" href={COMMUNITY_LINKS.bilibili}>Bilibili</a>
    <a target="_blank" rel="noreferrer" href={COMMUNITY_LINKS.discord}>Discord</a>
    <a target="_blank" rel="noreferrer" href={COMMUNITY_LINKS.github}>GitHub</a>
    <a target="_blank" rel="noreferrer" href={COMMUNITY_LINKS.reddit}>Reddit</a>
  </div></footer>;
}

function Art({ slug, card = false }: { slug: Program; card?: boolean }) {
  const src = "/welcome/" + programs[slug].art + ".webp";
  return <div className="cm-art" data-art={programs[slug].art} aria-hidden="true">
    {card ? <ViewportImage src={src} alt="" /> : <img src={src} alt="" decoding="async" />}
    {card && <noscript><img src={src} alt="" loading="lazy" /></noscript>}
  </div>;
}

function ThailandMap({ lang }: Props) {
  const zh = lang === "zh";
  return <a className="cm-map" id="thailand-map" href={zh ? "/map" : "/map?lang=en"}
    aria-labelledby="cm-map-title cm-map-open" aria-describedby="cm-map-source cm-map-copy cm-map-hint">
    <span className="cm-map-source" id="cm-map-source">
      <b>{zh ? "泰国特色" : "Thailand"}</b>{zh ? "CMI 社区推荐" : "CMI Community picks"}
    </span>
    <h2 id="cm-map-title">{zh ? "清迈吃喝玩乐地图" : "Our Chiang Mai map"}</h2>
    <p id="cm-map-copy">{zh
      ? "吃饭、喝咖啡、逛书店，这些年我们在清迈和泰国各地攒了 100 多个好去处。"
      : "Over the years, we’ve saved 100+ spots to eat, shop and explore across Thailand."}</p>
    <span className="cm-map-action">
      <strong id="cm-map-open">{zh ? "查看地点" : "Browse places"}<ArrowRight size={17} weight="bold" aria-hidden="true" /></strong>
      <span id="cm-map-hint">{zh ? "按分类找，点开就能导航" : "Search & get directions"}</span>
    </span>
  </a>;
}

export function Welcome({ lang, initialNow, radioEnabled, children }: PropsWithChildren<Props & { initialNow: number; radioEnabled?: boolean }>) {
  const zh = lang === "zh";
  const phase = useSeason(initialNow);
  const festive = phase === "invitation" || phase === "celebration";
  return <div id="home" lang={zh ? "zh-CN" : "en"} data-festive={festive || undefined}>
    <Navigation lang={lang} />
    <main>
      <div className="cm-shell">
        {festive && <Festival zh={zh} midnight={phase === "celebration"} />}
        <section className="cm-hero" aria-labelledby="cm-title">
          <div className="cm-wrap cm-hero-inner">
            <div className="cm-intro">
              <h1 id="cm-title" lang="en">CMI Community</h1>
              <div className="cm-values">{(zh ? ["连接彼此", "一起创造", "让影响发生"] : ["Connect", "Make", "Impact"]).map(value =>
                <span key={value}>{value}</span>)}
              </div>
              <NewYearCountdown zh={zh} initialNow={initialNow} />
              <p>{identity[lang]}</p>
              {radioEnabled && <RadioEntry zh={zh} />}
              <ThailandMap lang={lang} />
              <Contact lang={lang} />
              <CommunityChannels lang={lang} />
            </div>
            <GlassLogo zh={zh} />
          </div>
        </section>
        <section className="cm-programs cm-wrap" id="programs" aria-labelledby="cm-program-title">
          <div className="cm-section-title">
            <h2 id="cm-program-title"><Asterisk size={31} weight="bold" aria-hidden="true" />{zh ? "社区栏目" : "Our programs"}</h2>
            <a className="cm-text-link" href="#events">{zh ? "近期活动" : "What’s on"} <ArrowDown size={18} weight="bold" /></a>
          </div>
          <div className="cm-program-grid">
            {homeOrder.map(key => <a className="cm-card" key={key} href={programEntryUrl(key, lang)} data-program={key} data-art={programs[key].art} aria-label={titleFor(key, lang)}>
              <div><h3>{programs[key].name[lang]}</h3><ArrowRight size={21} weight="bold" /></div>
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
        target={issue.publication.kind === "external" ? "_blank" : undefined} rel={issue.publication.kind === "external" ? "noreferrer" : undefined}><span>WaytoAGI #{issue.number}</span>
        <b>{zh ? issue.title : issue.slug === "lanna-museum" ? "A day at the museum" : "Improv and AI short films"}</b>
        {issue.publication.kind === "external" ? <ArrowUpRight size={19} /> : <ArrowRight size={19} />}</a>))}
    </div>
  </section>;
}

function Details({ slug, lang, ended }: Pick<Detail, "slug" | "lang" | "ended">) {
  const zh = lang === "zh";
  if (slug === "ai-dojo") return <div className="cm-related">
    <a className="cm-text-link" href={programEntryUrl(slug, lang)}>
      {zh ? "道场主页与参与方式" : "Visit the Dojo and find out how to join"}<ArrowRight size={18} />
    </a>
  </div>;
  if (slug === "shangri-la") return <>
    <div className="cm-when"><MapPin size={22} />
      <div><b>{ended ? (zh ? "市集已结束 · " : "Market ended · ") : ""}{zh ? "2026 年 12 月 18–27 日" : "18–27 Dec 2026"}</b>
        <span>{zh ? "清迈时间 18:00–22:00 · 酒店二楼 Kad Kafé 旁草坪" : "6–10 pm local time · Level 2 lawn, next to Kad Kafé"}</span></div>
    </div>
    <div className="cm-related">
      {(["ai-3d", "ukiyo-e"] as const).map(p => <a key={p} className="cm-text-link" href={programEntryUrl(p, lang)}>{programs[p].name[lang]} <ArrowRight size={17} /></a>)}
    </div>
  </>;
  return null;
}

export function ProgramPage({ slug, lang, items, unavailable, ended }: Detail) {
  const zh = lang === "zh";
  const program = programs[slug];
  return <div className="cm-shell" lang={zh ? "zh-CN" : "en"}>
    <Navigation lang={lang} current={slug === "ai-dojo" ? "history" : slug} />
    <main>
      <section className="cm-detail" data-art={program.art}>
        <div className="cm-wrap cm-detail-inner">
          <div className="cm-detail-copy">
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
