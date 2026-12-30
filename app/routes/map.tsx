import { lazy, Suspense, useEffect, useState } from "react";
import { useLocation } from "react-router";
import {
  ArrowUpRight,
  SquaresFour,
  MagnifyingGlass,
  MapTrifold,
  Shuffle,
  X,
} from "@phosphor-icons/react/ssr";
import type { Route } from "./+types/map";
import { Navigation } from "../modules/welcome/Navigation";
import { linkWindow } from "../modules/welcome/interaction";
import { cloudflareContext } from "../shared/cloudflare-context";
import { actorKey, places } from "../modules/places/store.server";
import { categories, filterPlaces, label, pathFor, sharedList } from "../modules/places/model";
import { PlaceCard, useReady } from "../modules/places/Cards";
import "../modules/welcome/collection.css";
import "../modules/places/map.css";
const Explorer = lazy(() => import("../modules/places/Explorer"));
const headings = ["清迈吃喝玩乐地图", "Our Chiang Mai map"];
const groups = { all: ["全部", "All"], ...categories };
const copy = [
  "在清迈生活这么多年，我们从一次次聚餐、出游和日常走访中，挑出了自己喜欢的地方。这里先分享一部分，往后遇到好去处，我们会继续添进来。",
  "After years of living in Chiang Mai, we’ve picked a few favourites from our shared meals, days out and daily routines. We’ll keep adding places we love.",
];
export function meta({ location }: Route.MetaArgs) {
  const i = new URLSearchParams(location.search).get("lang") === "en" ? 1 : 0;
  return [
    { title: headings[i] + " · CMI Community" },
    { name: "description", content: copy[i] },
    { tagName: "link", rel: "canonical", href: "https://cmi.community/map" + (i ? "?lang=en" : "") },
  ];
}
export const headers = () => ({ "Cache-Control": "private, no-store" });
export async function loader({ request, context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const voter = await actorKey(request, env, "vote").catch(() => "");
  return {
    catalogue: await places(env.DB, voter),
    mapsKey: env.MAPS_BROWSER_KEY || "",
    mapId: env.MAPS_MAP_ID || "",
  };
}
export default function CommunityMap({ loaderData }: Route.ComponentProps) {
  const ready = useReady();
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const en = params.get("lang") === "en";
  const i = en ? 1 : 0;
  const [list, setList] = useState(loaderData.catalogue);
  const [query, setQuery] = useState((params.get("q") || "").slice(0, 120));
  const [group, setGroup] = useState(
    Object.hasOwn(groups, params.get("category") || "") ? params.get("category")! : "all",
  );
  const [tag, setTag] = useState((params.get("tag") || "").slice(0, 80));
  const [order, setOrder] = useState(
    ["comments", "votes"].includes(params.get("sort") || "") ? params.get("sort")! : "original",
  );
  const [map, setMap] = useState(params.get("view") === "map");
  const matches = filterPlaces(list, query, group, tag, order);
  const filters = new URLSearchParams(search);
  for (const [key, value] of Object.entries({
    q: query,
    category: group === "all" ? "" : group,
    tag,
    sort: order === "original" ? "" : order,
    view: map ? "map" : "",
  }))
    if (value) filters.set(key, value);
    else filters.delete(key);
  const currentSearch = filters.toString();
  useEffect(() => {
    const url = new URL(location.href);
    url.search = currentSearch;
    if (url.href !== location.href) history.replaceState(history.state, "", url);
  }, [currentSearch]);
  useEffect(() => {
    // Back/forward cache can otherwise show counts from before a detail-page visit.
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);
  useEffect(() => {
    if (map && ready) document.querySelector(".places-tools")?.scrollIntoView({ block: "start" });
  }, [map, ready]);
  const up = (id: number, votes: number) =>
    setList((rows) => rows.map((p) => (p.id === id ? { ...p, votes, voted: true } : p)));
  const reset = () => {
    setQuery("");
    setTag("");
    setGroup("all");
    setOrder("original");
  };
  function byTag(t: string) {
    reset();
    setTag(t);
    document.querySelector(".places-tools")?.scrollIntoView({ block: "start" });
  }
  function surprise() {
    if (matches.length) location.assign(pathFor(matches[Math.floor(Math.random() * matches.length)].id, en));
  }
  return (
    <>
      <Navigation current="map" lang={en ? "en" : "zh"} search={ready ? currentSearch : search} />
      <main className="cm-collection cm-places" id="places">
        <header className="places-intro">
          <div className="places-head">
            <div className="places-kicker">
              <span>CMI</span>
              {en ? "Community picks" : "社区推荐"} <b aria-hidden>✳</b> CHIANG MAI
            </div>
            <h1>{headings[i]}</h1>
            <p>{copy[i]}</p>
            <div className="places-save">
              <a href={sharedList} {...linkWindow(sharedList)}>
                {en ? "Open list in Google Maps" : "在 Google 地图打开清单"}
                <ArrowUpRight weight="bold" size={16} aria-hidden />
              </a>
              <span>{en ? "Pick a tag to explore similar places." : "点地点标签，发现更多同类去处"}</span>
            </div>
          </div>
          <div className="places-scenery" aria-hidden="true" />
        </header>
        <section className="places-tools" aria-busy={!ready} aria-label={en ? "Find places" : "找地点"}>
          <div className="place-searchline">
            <label className="place-search">
              <MagnifyingGlass size={22} weight="bold" aria-hidden />
              <input
                type="search"
                aria-label={en ? "Search places" : "搜索地点"}
                disabled={!ready}
                maxLength={120}
                placeholder={
                  ready
                    ? en
                      ? "Try bird’s nest, shampoo, brunch…"
                      : "想去哪里，想买什么？试试燕窝、洗发水…"
                    : en
                      ? "Loading search…"
                      : "正在加载搜索…"
                }
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <button
              className="place-surprise"
              type="button"
              onClick={surprise}
              disabled={!ready || !matches.length}
            >
              <Shuffle size={20} weight="bold" />
              {en ? "Surprise me" : "随便逛逛"}
            </button>
            <div className="place-toggle">
              <button aria-pressed={!map} disabled={!ready} onClick={() => setMap(false)}>
                <SquaresFour size={19} weight="fill" />
                {en ? "List" : "列表"}
              </button>
              <button aria-pressed={map} disabled={!ready} onClick={() => setMap(true)}>
                <MapTrifold size={20} weight="bold" />
                {en ? "Map" : "地图"}
              </button>
            </div>
          </div>
          <div className="places-filters">
            <div className="place-categories" role="group" aria-label={en ? "Category" : "地点分类"}>
              {Object.entries(groups).map(([key, v]) => (
                <button
                  key={key}
                  type="button"
                  disabled={!ready}
                  aria-pressed={group === key}
                  onClick={() => setGroup(key)}
                >
                  {v[i]}
                </button>
              ))}
            </div>
            <select
              value={order}
              disabled={!ready}
              aria-label={en ? "Sort" : "排序"}
              onChange={(e) => setOrder(e.target.value)}
            >
              <option value="original">{en ? "CMI order" : "清单顺序"}</option>
              <option value="votes">{en ? "Most liked" : "点赞最多"}</option>
              <option value="comments">{en ? "Most discussed" : "留言最多"}</option>
            </select>
          </div>
          <div className="places-summary">
            <strong role="status">
              {en
                ? matches.length + (matches.length === 1 ? " place" : " places")
                : matches.length + " 个地点"}
            </strong>
            {tag && (
              <button onClick={() => setTag("")} disabled={!ready}>
                {label(tag, en)}
                <X size={14} />
              </button>
            )}
            {query.trim() ? (
              <a href={"/search?" + new URLSearchParams({ q: query, lang: en ? "en" : "zh" })}>
                {en ? "Search all of CMI" : "搜全站"} ↗
              </a>
            ) : (
              <a href={sharedList} {...linkWindow(sharedList)}>
                {en ? "Photos from Google Maps" : "图片来自 Google 地图"}
              </a>
            )}
          </div>
        </section>
        {query.trim() && matches.some((p) => p.category === "shop") && (
          <p className="place-hint">
            {en
              ? "Product keywords help you find shops. Check stock with the shop before visiting."
              : "商品词帮你找店，出发前请向商家确认是否有货。"}
          </p>
        )}
        {!matches.length ? (
          <div className="places-empty">
            <p>{en ? "No places match this search." : "没找到符合条件的地点。"}</p>
            <button onClick={reset}>{en ? "Show all places" : "查看全部地点"}</button>
          </div>
        ) : map && ready ? (
          <Suspense fallback={<p>{en ? "Opening map…" : "正在展开地图…"}</p>}>
            <Explorer
              list={matches}
              en={en}
              focus={Number(params.get("focus"))}
              mapsKey={loaderData.mapsKey}
              mapId={loaderData.mapId}
              up={up}
            />
          </Suspense>
        ) : (
          <ul className="places-list">
            {matches.map((p, n) => (
              <PlaceCard key={p.id} p={p} en={en} onVote={up} onTag={byTag} eager={n < 3} />
            ))}
          </ul>
        )}
        <a className="places-top" href="#places">
          {en ? "Back to top" : "回到顶部"} ↑
        </a>
      </main>
    </>
  );
}
