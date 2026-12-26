import { useState, useSyncExternalStore } from "react";
import { useLocation } from "react-router";
import { ArrowUpRight, MagnifyingGlass, NavigationArrow } from "@phosphor-icons/react/ssr";
import type { Route } from "./+types/map";
import { Navigation } from "../modules/welcome/Navigation";
import { linkWindow } from "../modules/welcome/interaction";
import places from "../modules/places/places.json";
import "../modules/welcome/collection.css";
import "../modules/places/map.css";

const sharedList = "https://maps.app.goo.gl/Fd9xLMAEsUwrQQ9q8?g_st=i";
const headings = ["清迈吃喝玩乐地图", "Our Chiang Mai map"];
const groups: Record<string, string[]> = {
  all: ["全部", "All"], food: ["美食", "Food"], cafe: ["咖啡饮品", "Drinks"],
  outing: ["游玩", "Explore"], shop: ["逛街", "Shops"], life: ["生活", "Daily life"],
};
const intro = [
  "在清迈生活这么多年，我们从一次次聚餐、出游和日常走访中，挑出了自己喜欢的地方。这里先分享一部分，往后遇到好去处，我们会继续添进来。",
  "After years of living in Chiang Mai, we’ve picked a few favourites from our shared meals, days out and daily routines. We’ll keep adding places we love.",
];

export function meta({ location }: Route.MetaArgs) {
  const language = new URLSearchParams(location.search).get("lang") === "en" ? 1 : 0;
  return [{ title: headings[language] + " · CMI Community" },
    { name: "description", content: intro[language] },
    { tagName: "link", rel: "canonical", href: "https://cmi.community/map" + (language ? "?lang=en" : "") }];
}

type Place = (typeof places)[number];
const normalize = (name: string) => name.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f\u200b]/g, "");

function PlaceRow({ place, en }: { place: Place; en: boolean }) {
  const { title, note, center, placeId, photo, category } = place;
  const [unavailable, setUnavailable] = useState(false);
  // A dropped pin has coordinates but no place ID. Never resolve it by a nearby business name.
  const destination = placeId ? title : center!;
  const details = new URLSearchParams({ api: "1", query: destination });
  const route = new URLSearchParams({ api: "1", destination });
  if (placeId) {
    details.set("query_place_id", placeId);
    route.set("destination_place_id", placeId);
  }
  const maps = "https://www.google.com/maps/search/?" + details;
  const directions = "https://www.google.com/maps/dir/?" + route;
  const pin = !photo || unavailable;
  return <li>
    <a className="place-info" href={maps} {...linkWindow(maps)}>
      <span className={pin ? "place-photo place-pin" : "place-photo"}>
        <img src={pin ? "/welcome/chiang-mai-map.svg" : photo} alt="" loading="lazy" decoding="async"
          referrerPolicy="no-referrer" onError={() => setUnavailable(true)} />
        {pin && center && <span>{center.replace(",", ", ")}</span>}
      </span>
      <span className="place-name">
        <small>{groups[category][en ? 1 : 0]}{note && " · " + note}</small>
        <strong dir="auto">{title}</strong>
      </span>
    </a>
    <a className="place-route" href={directions} {...linkWindow(directions)}
      aria-label={(en ? "Directions to " : "导航到") + title}>
      <NavigationArrow size={16} weight="fill" aria-hidden />{en ? "Directions" : "导航"}
    </a>
  </li>;
}

// Keep the list and native Maps links usable while React is starting.
const subscribe = () => () => {};
export default function CommunityMap() {
  const interactive = useSyncExternalStore(subscribe, () => true, () => false);
  const { search } = useLocation();
  const en = new URLSearchParams(search).get("lang") === "en";
  const lang = en ? 1 : 0;
  const [group, setGroup] = useState("all");
  const [query, setQuery] = useState("");
  const terms = normalize(query.trim()).split(/\s+/);
  const matches = places.filter(place => {
    if (group !== "all" && place.category !== group) return false;
    const text = normalize([place.title, place.note, place.center, ...groups[place.category]].join(" "));
    return terms.every(term => text.includes(term));
  });
  return <>
    <Navigation current="map" lang={en ? "en" : "zh"} search={search} />
    <main className="cm-collection cm-places" id="places">
      <header className="places-intro">
        <div>
          <div className="places-kicker"><b>{en ? "Thailand" : "泰国特色"}</b>{en ? "CMI Community picks" : "CMI 社区推荐"}</div>
          <h1>{headings[lang]}</h1>
          <p>{intro[lang]}</p>
        </div>
        <div className="places-save">
          <a href={sharedList} {...linkWindow(sharedList)}>
            {en ? "Open list in Google Maps" : "在 Google 地图打开清单"}<ArrowUpRight weight="bold" size={19} aria-hidden />
          </a>
          <span>{en ? "Tap “Save list” in the app to keep all the places." : "在 App 里点「保存列表」，把整份清单带走"}</span>
        </div>
      </header>
      <div className="places-tools" aria-busy={!interactive}>
        <label>
          <MagnifyingGlass size={20} aria-hidden />
          <input type="search" aria-label={en ? "Search places" : "搜索地点"} disabled={!interactive}
            placeholder={interactive ? (en ? "Search places" : "搜索地点或备注") : (en ? "Loading search…" : "正在加载搜索…")}
            value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <div role="group" aria-label={en ? "Category" : "地点分类"}>
          {Object.entries(groups).map(([key, label]) =>
            <button key={key} type="button" disabled={!interactive} aria-pressed={group === key} onClick={() => setGroup(key)}>{label[lang]}</button>)}
        </div>
      </div>
      <div className="places-summary">
        <strong role="status">{en ? matches.length + (matches.length === 1 ? " place" : " places") : matches.length + " 个地点"}</strong>
        <a href={sharedList} {...linkWindow(sharedList)}>{en ? "Photos from Google Maps" : "图片来自 Google 地图"}</a>
      </div>
      {matches.length ? <ul className="places-list">
        {matches.map(place => <PlaceRow key={place.id} place={place} en={en} />)}
      </ul> : <div className="places-empty">
        <p>{en ? "No places match this search." : "没找到符合条件的地点。"}</p>
        <button type="button" onClick={() => { setGroup("all"); setQuery(""); }}>{en ? "Show all places" : "查看全部地点"}</button>
      </div>}
      <a className="places-top" href="#places">{en ? "Back to top" : "回到顶部"} ↑</a>
    </main>
  </>;
}
