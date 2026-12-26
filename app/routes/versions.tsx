import { useRef, useState } from "react";
import { CaretLeft, CaretRight, CornersOut, Desktop, DeviceMobile, MagnifyingGlass, X } from "@phosphor-icons/react/ssr";
import type { Route } from "./+types/versions";
import { Navigation } from "../modules/welcome/Navigation";
import { CollectionIntro } from "../modules/welcome/CollectionIntro";
import { editions } from "../modules/versions/records.server";
import { cloudflareContext } from "../shared/cloudflare-context";
import { readPublished } from "../../workers/release-index";
import type { Edition, Picture } from "../modules/versions/history";
import "../modules/welcome/collection.css";
import "../modules/versions/history.css";

export function meta({ location }: Route.MetaArgs) {
  const en = new URLSearchParams(location.search).get("lang") === "en";
  return [{ title: en ? "Version history · CMI Community" : "版本记录｜CMI Community" },
    { name: "description", content: en ? "Explore each website release with original desktop and mobile views." : "按时间查看 CMI 官网的改动，对照各版首页、栏目、博客和工具的桌面与手机画面。" },
    { tagName: "link", rel: "canonical", href: "https://cmi.community/versions" }];
}
export const headers = () => ({ "Cache-Control": "no-cache" });
export async function loader({ request, context }: Route.LoaderArgs) {
  const {env} = context.get(cloudflareContext);
  const published = env.APP_ENV === "production" ? await readPublished(env.MEDIA) : [];
  const rows: Edition[] = [...published, ...editions()];
  return { rows, search: new URL(request.url).search };
}

const names: Record<string, string> = {
  home: "Homepage", english: "English homepage", programs: "Programs", events: "Events",
  photos: "Photo gallery", posters: "Poster gallery", archive: "Poster archive",
  menu: "Programs menu", services: "Services", more: "More links", footer: "Footer",
  blog: "Blog", "site-tools": "Tools", series: "All series", detail: "AI Dojo series",
  article: "Story", event: "Event detail", market: "Shangri-La Market", kitchen: "Community Kitchen",
  "dojo-archive": "AI Dojo events", talk: "CMI Talk", natural: "Natural Food Club",
  cooperation: "Partnerships", contact: "Contact", group: "Joining WeChat", printing: "3D printing",
  partnership: "Partnership enquiries", privacy: "Privacy", lanna: "Lanna Museum", recap: "Museum recap",
  tools: "Tools directory", workshop: "3D workshop", dojo: "AI Dojo", ukiyo: "Ukiyo-e",
  map: "Community map", versions: "Version history", gifts: "Workshop gifts", print: "Print details",
  "color-spectrum": "Colour spectrum", "color-differential": "Variable speeds", random: "Shuffle",
  "time-asc": "Oldest first", "home-controls": "Gallery controls", "sticky-blog": "Blog link",
  "program-example": "Program page",
};
const title = (p: Picture, en: boolean) => {
  const name = names[p.key.replace(/-(en|th)$/, "")];
  return en && name ? name + (p.key.endsWith("-en") ? " · EN" : p.key.endsWith("-th") ? " · TH" : "") : p.title;
};
const image = (p: Picture) => "https://assets.cmi.community/website-history/v1/" + p.file;
const phone = (p: Picture) => p.w < 600;
const id = (r: Edition) => r.stamp || r.version;
const keysFor = (list: Picture[]) => {
  const result = new Map<string, Picture>();
  for (const p of list) if (!result.has(p.key)) result.set(p.key,p);
  return Array.from(result.values());
};

function Gallery({ row, en, selected, mobile }: {row: Edition; en: boolean; selected: string; mobile: boolean}) {
  const [choice, setChoice] = useState(selected || row.focus);
  const [small, setSmall] = useState(mobile);
  const [expanded, setExpanded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const shots = row.pictures;
  const list = keysFor(shots);
  const target = shots.find(p => p.key === choice && phone(p) === small) ||
    shots.find(p => p.key === choice) || shots.find(p => phone(p) === small) || shots[0];
  if (!target) return <p className="vh-missing">{en ? "No screenshot survives for this release." : "此版暂无可核实的截图"}</p>;
  const isPhone = phone(target);
  const choices = list.map(p => shots.find(s => s.key === p.key && phone(s) === isPhone) || p);
  const pos = choices.findIndex(p => p.key === target.key);
  const go = (dir: number) => setChoice(choices[(pos + dir + list.length) % list.length].key);
  const display = choices.slice(0, 5);
  if (pos >= 5) display[4] = choices[pos];
  const alt = row.version + " · " + title(target, en) + " · " + (isPhone ? (en ? "Mobile" : "手机") : (en ? "Desktop" : "桌面"));
  const move = <><button type="button" onClick={() => go(-1)} disabled={list.length < 2} aria-label={en ? "Previous page" : "上一个页面"}><CaretLeft size={17} weight="bold" /></button>
    <span>{pos + 1} / {list.length}</span>
    <button type="button" onClick={() => go(1)} disabled={list.length < 2} aria-label={en ? "Next page" : "下一个页面"}><CaretRight size={17} weight="bold" /></button></>;
  const switcher = <div className="vh-device">{[false, true].map(toPhone => <button key={String(toPhone)} type="button"
    disabled={!shots.some(p => p.key === target.key && phone(p) === toPhone)} aria-pressed={isPhone === toPhone} onClick={() => setSmall(toPhone)}>
    {toPhone ? <DeviceMobile size={16} /> : <Desktop size={16} />}{toPhone ? (en ? "Mobile" : "手机") : (en ? "Desktop" : "桌面")}
  </button>)}</div>;
  return <div className="vh-gallery">
    <button type="button" className={"vh-image" + (isPhone ? " is-phone" : "")} onClick={() => dialog.current?.showModal()} aria-label={(en ? "Enlarge " : "放大") + alt}>
      <img alt={alt} width={target.w} height={target.h} src={image(target)} loading="lazy" />
      <span className="vh-zoom"><CornersOut size={18} weight="bold" /></span>
    </button>
    <div className="vh-tools">
      <select aria-label={en ? "Select a screenshot" : "选择截图页面"} value={target.key} onChange={e => setChoice(e.target.value)}>
        {list.map(p => <option key={p.key} value={p.key}>{title(p,en)}</option>)}
      </select>
      {switcher}
      <div className="vh-arrows">{move}</div>
    </div>
    {list.length > 1 && <div className={"vh-strip" + (expanded ? " open" : "")}>
      {(expanded ? choices : display).map(p => <button type="button" key={p.key} aria-pressed={p.key === target.key} onClick={() => setChoice(p.key)} title={title(p, en)}>
        <img loading="lazy" width={p.w} height={p.h} alt={title(p,en)} src={image(p)} />
        {expanded && <span>{title(p,en)}</span>}
      </button>)}
      {list.length > 5 && <button type="button" className="vh-more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? (en ? "Less" : "收起") : (en ? "All " : "全部 ") + list.length}
      </button>}
    </div>}
    <dialog ref={dialog} className="vh-modal" aria-label={alt}
      onKeyDown={e => { if (e.key === "ArrowLeft") go(-1); if (e.key === "ArrowRight") go(1); }}
      onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
      <div className="vh-modal-nav"><strong>{row.version}　{title(target,en)}</strong>{switcher}<div className="vh-arrows">{move}</div>
        <button className="vh-close" type="button" aria-label={en ? "Close" : "关闭"} onClick={() => dialog.current?.close()}><X size={23} /></button></div>
      <img alt={alt} src={image(target)} loading="lazy" />
    </dialog>
  </div>;
}

export default function Versions({ loaderData: { rows, search } }: Route.ComponentProps) {
  const params = new URLSearchParams(search);
  const en = params.get("lang") === "en";
  const options = keysFor(rows.flatMap(r => r.pictures));
  const [selected, setSelected] = useState("");
  const [query, setQuery] = useState("");
  const [device, setDevice] = useState(false);
  const term = query.trim().toLowerCase();
  const matchingFrame = (r: Edition) => term && r.pictures.find(p => title(p, en).toLowerCase().includes(term))?.key;
  const filtered = rows.filter(r => (!selected || r.pictures.some(p => p.key === selected)) &&
    ([r.version, r.date, ...r.zh, ...r.en].join(" ").toLowerCase().includes(term) || matchingFrame(r)));
  return <>
    <Navigation current="versions" lang={en ? "en" : "zh"} search={search} />
    <main className="cm-collection cm-versions" lang={en ? "en" : "zh-CN"}>
      <CollectionIntro title={en ? "Version history" : "版本记录"}
        note={en ? "From the first poster wall to the website you see today." : "从第一面海报墙，到今天的 CMI 官网。"}>
        <select className="vh-jump" aria-label={en ? "Jump to a version" : "跳至版本"} value="" onChange={e => {
          if (e.target.value) location.hash = "release-" + e.target.value;
        }}>
          <option value="">{en ? "Jump to a version" : "跳至版本"}</option>
          {filtered.map(r => <option key={id(r)} value={id(r)}>{r.version}　{(en ? r.en : r.zh)[0]}</option>)}
        </select>
      </CollectionIntro>
      <div className="vh-filter">
        <label><MagnifyingGlass size={19} /><input type="search" aria-label={en ? "Search versions" : "搜索版本记录"}
          placeholder={en ? "Search releases or changes" : "搜索版本号、页面或改动"} value={query} onChange={e => setQuery(e.target.value)}/></label>
        <select aria-label={en ? "Follow a page through time" : "按页面查看历次改动"} value={selected} onChange={e => setSelected(e.target.value)}>
          <option value="">{en ? "All pages" : "全部页面"}</option>
          {options.map(p => <option key={p.key} value={p.key}>{title(p,en)}</option>)}
        </select>
        <div className="vh-device"><button type="button" aria-pressed={!device} onClick={() => setDevice(false)}><Desktop size={16} />{en ? "Desktop" : "桌面"}</button>
          <button type="button" aria-pressed={device} onClick={() => setDevice(true)}><DeviceMobile size={16} />{en ? "Mobile" : "手机"}</button></div>
        <small>{filtered.length}{en ? " releases" : " 个版本"}</small>
      </div>
      {!filtered.length && <section className="vh-empty"><h2>{en ? "No matching versions" : "没有找到匹配的版本"}</h2>
        <button type="button" onClick={() => { setSelected(""); setQuery(""); }}>{en ? "Show all versions" : "查看全部版本"}</button></section>}
      {filtered.map(r => {
        const [heading,...notes] = en ? r.en : r.zh;
        const anchor = "release-" + id(r);
        const highlight = selected || matchingFrame(r) || "";
        return <article key={id(r)} id={anchor} className={"vh-release" + (!r.pictures.length ? " text-only" : "")}>
          <div className="vh-info">
            <div className="vh-meta"><a href={"#" + anchor}>{r.version}</a>
              <time dateTime={r.date}>{r.date.replaceAll("-", ".")}</time>
              {r === rows[0] && <span className="vh-now">{en ? "Latest" : "最新"}</span>}
              {r.rebuilt && <span>{en ? "Reconstruction" : "历史重建"}</span>}
            </div>
            <h2>{heading}</h2>
            {notes.map(note => <p key={note}>{note}</p>)}
            {r.rebuilt && <small>{en ? "This homepage was reconstructed from saved HTML and matching site files." : "当时未留存截图，图中首页由保存的网页和同版资源重建。"}</small>}
          </div>
          <Gallery key={highlight + String(device)} row={r} selected={highlight} mobile={device} en={en} />
        </article>;
      })}
    </main>
  </>;
}
