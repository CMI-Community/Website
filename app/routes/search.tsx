import { useLocation } from "react-router";
import { MagnifyingGlass } from "@phosphor-icons/react/ssr";
import { cloudflareContext } from "../shared/cloudflare-context";
import { searchSite } from "../modules/places/store.server";
import { Navigation } from "../modules/welcome/Navigation";
import type { Route } from "./+types/search";
import "../modules/welcome/collection.css";
import "../modules/places/map.css";
export function meta() {
  return [{ title: "搜索 · Search · CMI Community" }, { name: "robots", content: "noindex,follow" }];
}
export const headers = () => ({ "Cache-Control": "no-store" });
export async function loader({ request, context }: Route.LoaderArgs) {
  const params = new URL(request.url).searchParams;
  const en = params.get("lang") === "en",
    q = params.get("q")?.trim().slice(0, 120) || "";
  return { q, en, ...(await searchSite(context.get(cloudflareContext).env.DB, q, en)) };
}
const titles: Record<string, string[]> = {
  place: ["地点", "Place"],
  event: ["活动", "Event"],
  series: ["栏目", "Series"],
  photo: ["照片", "Photo"],
  blog: ["文章", "Article"],
};
export default function Search({ loaderData }: Route.ComponentProps) {
  const { search } = useLocation();
  const { q, en, matches, others } = loaderData;
  return (
    <>
      <Navigation current="search" lang={en ? "en" : "zh"} search={search} />
      <main className="cm-collection cm-places site-search">
        <h1>{en ? "Search CMI" : "全站搜索"}</h1>
        <form method="get">
          <label className="place-search">
            <MagnifyingGlass size={22} />
            <input
              type="search"
              aria-label={en ? "Search" : "搜索"}
              name="q"
              key={q}
              defaultValue={q}
              maxLength={120}
              placeholder={en ? "Places, events, photos, series and posts" : "地点、活动、照片、栏目和文章"}
            />
          </label>
          {en && <input type="hidden" name="lang" value="en" />}
          <button type="submit">{en ? "Search" : "搜索"}</button>
        </form>
        {!q && (
          <div className="place-tags">
            {(en ? ["Bird’s nest", "Hair care", "3D printing"] : ["燕窝", "护发素", "3D 打印"]).map((w) => (
              <a key={w} href={"?" + new URLSearchParams({ q: w, lang: en ? "en" : "zh" })}>
                {w}
              </a>
            ))}
          </div>
        )}
        {q && !matches.length && !others.length && (
          <p>{en ? "No results. Try another phrase." : "暂无结果，换个词试试。"}</p>
        )}
        {[matches, others].map((rows, i) =>
          rows.length ? (
            <section key={i}>
              <h2>
                {i ? (en ? "Community" : "社区内容") : en ? "Places" : "地点"} · {rows.length}
              </h2>
              {rows.map((o) => (
                <a key={o.key} href={o.href}>
                  <small>{titles[o.key.split(":")[0]][en ? 1 : 0]}</small>
                  <div>
                    <strong dir="auto">{o.title}</strong>
                    {o.summary && <p>{o.summary}</p>}
                  </div>
                  <b>↗</b>
                </a>
              ))}
            </section>
          ) : null,
        )}
      </main>
    </>
  );
}
