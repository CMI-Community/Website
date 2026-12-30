import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { ArrowUpRight, MapPin, PaperPlaneTilt, Quotes } from "@phosphor-icons/react/ssr";
import type { Route } from "./+types/place";
import { cloudflareContext } from "../shared/cloudflare-context";
import { Navigation } from "../modules/welcome/Navigation";
import { linkWindow } from "../modules/welcome/interaction";
import { actorKey, parseId, places, related, thread } from "../modules/places/store.server";
import {
  distanceKm,
  intro,
  label,
  mapsFor,
  pathFor,
  pin,
  story,
  type Message,
  type Place,
} from "../modules/places/model";
import { Actions, Category, Photo, useReady } from "../modules/places/Cards";
import { googleReady } from "../modules/places/google";
import "../modules/welcome/collection.css";
import "../modules/places/map.css";

export const headers = () => ({ "Cache-Control": "private, no-store" });
export async function loader({ params, context, request }: Route.LoaderArgs) {
  const id = parseId(params.id);
  if (!id) throw new Response(null, { status: 404 });
  const { env } = context.get(cloudflareContext);
  const list = await places(env.DB, await actorKey(request, env, "vote").catch(() => ""));
  const place = list.find((x) => x.id === id);
  if (!place) throw new Response(null, { status: 404 });
  const [conversation, connections] = await Promise.all([thread(env.DB, id), related(env.DB, id)]);
  const options = list.filter((p) => p.id !== id);
  const nearby = options
    .map((p) => ({ p, km: distanceKm(place, p) }))
    .filter((x) => x.km <= 5 && x.km > 0.03)
    .sort((a, b) => a.km - b.km)
    .slice(0, 3);
  const similar = nearby.length
    ? []
    : options
        .map((p) => ({
          p,
          weight:
            p.tags.filter((t) => place.tags.includes(t)).length + (p.category === place.category ? 1 : 0),
        }))
        .filter((x) => x.weight)
        .sort((a, b) => b.weight - a.weight)
        .slice(0, 3)
        .map(({ p }) => ({ p, km: 0 }));
  return {
    place,
    conversation,
    connections,
    nearby: nearby.length ? nearby : similar,
    mapsKey: env.MAPS_BROWSER_KEY || "",
  };
}
export function meta({ loaderData: data, location }: Route.MetaArgs) {
  if (!data) return [{ title: "地点不存在 · CMI" }];
  const p = data.place,
    en = new URLSearchParams(location.search).get("lang") === "en";
  const url = "https://cmi.community" + pathFor(p.id, en),
    title = p.title + " · " + (en ? "CMI Chiang Mai" : "CMI 清迈地图");
  const description = (story(p, en) || intro(p, en)).slice(0, 155);
  return [
    { title },
    { name: "description", content: description },
    { tagName: "link", rel: "canonical", href: url },
    { property: "og:type", content: "website" },
    { property: "og:url", content: url },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:site_name", content: "CMI Community" },
    { property: "og:image", content: p.photo || "https://cmi.community/brand/cmi-community-logo.png" },
    { property: "og:image:alt", content: p.title },
    { name: "twitter:card", content: "summary_large_image" },
  ];
}
function LiveDetails({ id, apiKey, en }: { id: string; apiKey: string; en: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [failure, setFailure] = useState(false);
  useEffect(() => {
    if (!open) return;
    let active = true;
    void googleReady(apiKey, en)
      .then(() => google.maps.importLibrary("places"))
      .then(() => {
        if (!host.current || !active) return;
        const card = document.createElement("gmp-place-details");
        const request = document.createElement("gmp-place-details-place-request");
        request.setAttribute("place", id);
        card.appendChild(request);
        card.appendChild(document.createElement("gmp-place-standard-content"));
        card.addEventListener("gmp-error", () => {
          if (active) setFailure(true);
        });
        host.current.replaceChildren(card);
      })
      .catch(() => {
        if (active) setFailure(true);
      });
    return () => {
      active = false;
    };
  }, [id, apiKey, en, open]);
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{en ? "Business details & reviews on Google Maps" : "查看 Google 地图商家资料和评价"}</summary>
      {open && <div ref={host} />}
      {failure && (
        <p>
          {en
            ? "Unavailable. Try the Google Maps link above."
            : "暂时无法载入，请从上方 Google 地图链接查看。"}
        </p>
      )}
    </details>
  );
}
function Comments({
  id,
  initial,
  en,
  count,
  update,
}: {
  id: number;
  initial: { messages: Message[]; more: boolean };
  en: boolean;
  count: number;
  update: (n: number) => void;
}) {
  const [name, setName] = useState(""),
    [body, setBody] = useState("");
  const [rows, setRows] = useState(initial.messages),
    [more, setMore] = useState(initial.more);
  const [pending, setPending] = useState(false),
    [status, setStatus] = useState("");
  const ready = useReady();
  const path = "/api/v1/places/" + id + "/comments";
  async function request(older: boolean) {
    if (pending) return;
    setPending(true);
    setStatus("");
    try {
      if (older) {
        const res = await fetch(path + "?before=" + rows.at(-1)!.id);
        if (!res.ok) throw new Error();
        const next = (await res.json()) as typeof initial;
        setRows((old) => old.concat(next.messages));
        setMore(next.more);
      } else {
        const res = await fetch(path, {
          method: "POST",
          body: JSON.stringify({ name, body }),
          headers: { "Content-Type": "application/json" },
        });
        if (res.status === 429) {
          setStatus(en ? "Please wait before posting again." : "留言有点频繁，请稍等再试。");
          return;
        }
        if (!res.ok) throw new Error();
        const result = (await res.json()) as { message: Message; comments: number };
        update(result.comments);
        setRows((old) => [result.message, ...old]);
        setBody("");
        setStatus(en ? "Comment posted." : "留言已发布。");
      }
    } catch {
      setStatus(en ? "Please try again. Your draft is still here." : "暂时没成功，文字还在，请稍后再试。");
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="place-discussion" id="comments">
      <h2>
        {en ? "Comments" : "留言"} <small>{count}</small>
      </h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void request(false);
        }}
      >
        <textarea
          aria-label={en ? "Comment" : "留言内容"}
          required
          maxLength={800}
          placeholder={
            en
              ? "What would you tell someone coming here for the first time?"
              : "第一次来这里的人，有什么值得提前知道？"
          }
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <div>
          <input
            aria-label={en ? "Name (optional)" : "署名（选填）"}
            maxLength={32}
            placeholder={en ? "Name (optional)" : "署名（选填）"}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button disabled={!ready || !body.trim() || pending} type="submit">
            <PaperPlaneTilt size={18} weight="fill" />
            {en ? "Post" : "发布留言"}
          </button>
        </div>
        <small>
          {en
            ? "Public text only. Leave your name blank to post anonymously."
            : "纯文字公开展示，留空姓名即可匿名。"}{" "}
          <a href="/privacy">{en ? "Privacy" : "隐私说明"}</a>
        </small>
        <span role="status">{status}</span>
      </form>
      {rows.map((m) => (
        <article key={m.id}>
          <strong dir="auto">{m.name || (en ? "Anonymous" : "匿名")}</strong>
          <time dateTime={new Date(m.created * 1000).toISOString()}>
            {new Date(m.created * 1000 + 7 * 3600000).toISOString().slice(0, 16).replace("T", " ")}
          </time>
          <p dir="auto">{m.body}</p>
        </article>
      ))}
      {more && (
        <button disabled={pending} onClick={() => request(true)}>
          {en ? "Older comments" : "更早的留言"}
        </button>
      )}
    </section>
  );
}
export default function PlacePage({ loaderData }: Route.ComponentProps) {
  const { search } = useLocation();
  const en = new URLSearchParams(search).get("lang") === "en";
  const [p, setPlace] = useState<Place>(loaderData.place);
  const { map } = mapsFor(p);
  const { connections, nearby, mapsKey } = loaderData;
  const note = story(p, en);
  return (
    <>
      <Navigation current="place" lang={en ? "en" : "zh"} search={search} />
      <main className="cm-collection cm-places place-page">
        <article className="place-cover">
          <Photo p={p} eager />
          <div className="place-profile">
            <Category p={p} en={en} />
            <h1 dir="auto">{p.title}</h1>
            <div className="place-tags">
              {p.tags.map((t) => (
                <a key={t} href={"/map?" + new URLSearchParams({ tag: t, lang: en ? "en" : "zh" })}>
                  {label(t, en)}
                </a>
              ))}
            </div>
            <p>{intro(p, en)}</p>
            <div className="place-position">
              {pin(p) && (
                <a href={"/map?view=map&focus=" + p.id + (en ? "&lang=en" : "")}>
                  <MapPin size={18} weight="fill" />
                  {p.pointSource.startsWith("overture") ? (en ? "Approx. " : "约 ") : ""}
                  {pin(p).replace(",", ", ")}
                </a>
              )}
              <a href={map} {...linkWindow(map)}>
                Google Maps <ArrowUpRight size={15} />
              </a>
            </div>
            <Actions
              p={p}
              en={en}
              detail
              onVote={(_, votes) => setPlace((old) => ({ ...old, voted: true, votes }))}
            />
          </div>
        </article>
        <div className="place-columns">
          <div>
            {(note || p.met) && (
              <section className="place-story">
                <Quotes size={30} weight="fill" />
                <h2>{en ? "A note from CMI" : "我们为什么推荐"}</h2>
                {p.met && (
                  <small>
                    {en ? "First visit · " : "初遇 · "}
                    {p.met}
                  </small>
                )}
                {note && <p dir="auto">{note}</p>}
              </section>
            )}
            {connections.length > 0 && (
              <section className="place-links">
                <h2>{en ? "Here with CMI" : "这里与 CMI 的故事"}</h2>
                {connections.map((c) => (
                  <a key={c.key} href={c.href + (en && !c.image ? "?lang=en" : "")}>
                    {c.image && <img src={c.image} alt="" />}
                    {c.title} ↗
                  </a>
                ))}
              </section>
            )}
            <Comments
              id={p.id}
              en={en}
              count={p.comments}
              initial={loaderData.conversation}
              update={(comments) => setPlace((old) => ({ ...old, comments }))}
            />
          </div>
          <aside>
            {nearby.length > 0 && (
              <section className="place-next">
                <h2>
                  {nearby[0].km > 0
                    ? en
                      ? "Also nearby"
                      : "附近还可以去"
                    : en
                      ? "You may also like"
                      : "你可能也喜欢"}
                </h2>
                {nearby.map(({ p: other, km }) => (
                  <a key={other.id} href={pathFor(other.id, en)}>
                    <Photo p={other} />
                    <div>
                      <strong dir="auto">{other.title}</strong>
                      <small>
                        {km
                          ? (en ? "Straight line · " : "直线约 ") +
                            (km >= 1 ? km.toFixed(1) + " km" : Math.round(km * 100) * 10 + " m")
                          : label(other.tags[0] || "", en)}
                      </small>
                    </div>
                  </a>
                ))}
              </section>
            )}
            {mapsKey && p.placeId && <LiveDetails id={p.placeId} apiKey={mapsKey} en={en} />}
            <small className="place-source">
              {p.photo && (en ? "Photo · Google Maps. " : "图片来自 Google 地图。")}
              {p.pointSource.startsWith("overture") && (
                <a href="https://docs.overturemaps.org/attribution/">© Overture Maps Foundation</a>
              )}
            </small>
          </aside>
        </div>
      </main>
    </>
  );
}
