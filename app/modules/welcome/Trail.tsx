import { ArrowLeft, CaretRight } from "@phosphor-icons/react/ssr";
import { isProgram, programEntryUrl, programUrl, programs, type Language, type Program } from "./programs";

const labels = {
  newYear: ["2026 跨年庆典", "New Year’s Celebration"],
  place: ["地点", "Place"], search: ["全站搜索", "Search"],
  map: ["地图", "Map"],
  versions: ["版本记录", "Version history"],
  blog: ["博客", "Blog"], article: ["文章", "Article"], tools: ["工具", "Tools"],
  series: ["全部系列", "All series"], detail: ["系列详情", "Series"],
  contact: ["联系我们", "Contact"], cooperation: ["活动合作", "Partnerships"],
  event: ["活动详情", "Event"], archive: ["海报档案", "Poster archive"],
  project: ["兰纳博物馆", "Lanna Museum"], recap: ["回顾", "Recap"],
  privacy: ["隐私说明", "Privacy"], shaodian: ["捎点", "Shaodian"],
  missing: ["页面未找到", "Page unavailable"], programs: ["社区栏目", "Programs"],
  events: ["近期活动", "Events"], posters: ["海报馆", "Posters"], history: ["道场档案", "Dojo archive"],
};
export type Section = Program | keyof typeof labels;
export type TrailProps = {
  current: Section;
  lang: Language;
  standalone?: boolean;
  parentProgram?: Program;
  parentSeries?: { name: string; href: string };
  partnership?: boolean;
  projectPath?: string;
};

// These links also work when the visitor opens a bookmark with no browsing history.
export function Trail({ current, lang, standalone, parentProgram, parentSeries, partnership, projectPath }: TrailProps) {
  const zh = lang === "zh";
  const label = (key: Section) => isProgram(key) ? programs[key].name[lang] : labels[key][zh ? 0 : 1];
  const site = (path: string) => standalone && path.startsWith("/") ? "https://cmi.community" + path : path;
  const home = site(programUrl(undefined, lang));
  const path = (route: string) => site(route) + (zh ? "" : "?lang=en");
  const crumbs = [{ name: zh ? "首页" : "Home", href: home }];
  const add = (key: Section, href: string) => crumbs.push({ name: label(key), href });
  if (current === "place") add("map", path("/map"));
  if (current === "article") add("blog", path("/blog"));
  if (current === "detail") add("series", path("/series"));
  if (current === "ukiyo-e" || current === "shaodian") add("tools", path("/tools"));
  else if (isProgram(current)) add("programs", home + "#programs");
  if (current === "history" || current === "project" || current === "recap") {
    add("ai-dojo", programEntryUrl("ai-dojo", lang));
    if (current === "recap") add("project", projectPath ?? home);
  }
  if (current === "archive") add("posters", home + "#event-museum");
  if (current === "event") {
    if (parentSeries) crumbs.push(parentSeries);
    else add("events", home + "#events");
  }
  if (current === "contact") {
    if (parentProgram) add(parentProgram, programEntryUrl(parentProgram, lang));
    else if (partnership) add("cooperation", path("/cooperation"));
  }

  return <nav className="cm-trail" aria-label={zh ? "页面层级" : "Breadcrumb"} lang={zh ? "zh-CN" : "en"}>
    <div className="cm-trail-inner">
      <a className="cm-return" href={crumbs[crumbs.length - 1].href} data-cm-back="">
        <ArrowLeft size={17} weight="bold" aria-hidden />{zh ? "返回" : "Back"}
      </a>
      <ol>
        {crumbs.map(({ name, href }) => <li key={href}><a href={href}>{name}</a><CaretRight size={12} aria-hidden /></li>)}
        <li aria-current="page">{label(current)}</li>
      </ol>
    </div>
  </nav>;
}
