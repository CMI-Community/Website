import { useState, useSyncExternalStore } from "react";
import {
  ArrowUpRight,
  ChatCircle,
  Check,
  Heart,
  NavigationArrow,
  ShareNetwork,
  X,
} from "@phosphor-icons/react/ssr";
import { linkWindow } from "../welcome/interaction";
import { categories, intro, label, mapsFor, pathFor, pin, type Place } from "./model";
const subscribe = () => () => {};
export const useReady = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

export function Photo({ p, eager = false }: { p: Place; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  const empty = failed || !p.photo;
  return (
    <span className={empty ? "place-photo place-pin" : "place-photo"}>
      <img
        loading={eager ? "eager" : "lazy"}
        src={empty ? "/welcome/chiang-mai-map.svg" : p.photo!}
        alt=""
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
      {empty && pin(p) && <span>{pin(p).replace(",", ", ")}</span>}
    </span>
  );
}
type Props = { p: Place; en: boolean };
export function Category({ p, en }: Props) {
  return (
    <small className={"place-category is-" + p.category}>
      {categories[p.category][en ? 1 : 0]}
      {p.note && " · " + p.note}
    </small>
  );
}
export function Share({ p, en }: Props) {
  const [notice, setNotice] = useState("");
  const [manual, setManual] = useState("");
  const ready = useReady();
  async function share() {
    const url = new URL(pathFor(p.id, en), location.origin).href;
    if (navigator.share) {
      try {
        await navigator.share({ title: p.title + " · CMI", text: intro(p, en), url });
        return;
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setNotice(en ? "Link copied" : "链接已复制");
      setTimeout(() => setNotice(""), 2400);
    } catch {
      setManual(url);
    }
  }
  return (
    <span className="place-share">
      <button
        type="button"
        disabled={!ready}
        title={en ? "Share" : "分享"}
        aria-label={(en ? "Share " : "分享") + p.title}
        onClick={share}
      >
        {notice ? <Check size={19} /> : <ShareNetwork size={19} weight="bold" />}
        <span>{en ? "Share" : "分享"}</span>
      </button>
      {notice && <span role="status">{notice}</span>}
      {manual && (
        <span className="place-copy">
          <input
            aria-label={en ? "Copy this link" : "复制链接"}
            readOnly
            value={manual}
            onFocus={(e) => e.target.select()}
          />
          <button type="button" aria-label={en ? "Close" : "关闭"} onClick={() => setManual("")}>
            <X />
          </button>
        </span>
      )}
    </span>
  );
}
export function Actions({
  p,
  en,
  onVote,
  detail = false,
}: Props & { onVote: (id: number, votes: number) => void; detail?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = useReady();
  const { route } = mapsFor(p);
  async function vote() {
    if (busy || p.voted) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/v1/places/" + p.id + "/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!res.ok) throw new Error();
      onVote(p.id, ((await res.json()) as { votes: number }).votes);
    } catch {
      setError(en ? "Couldn’t like this place. Try again." : "暂时没能点赞，请稍后重试。");
    } finally {
      setBusy(false);
    }
  }
  const like = p.voted ? (en ? "Liked" : "已点赞") : en ? "Like" : "点赞";
  const messages = en ? "Comments" : "留言";
  return (
    <div className="place-actions">
      <button
        className="place-like"
        type="button"
        title={like}
        aria-label={like + " " + p.votes}
        aria-pressed={p.voted}
        disabled={!ready || busy || p.voted}
        onClick={vote}
      >
        <Heart size={20} weight={p.voted ? "fill" : "bold"} aria-hidden />
        {detail && <span className="detail-label">{like}</span>} {p.votes}
      </button>
      <a
        href={(detail ? "" : pathFor(p.id, en)) + "#comments"}
        title={messages}
        aria-label={messages + " " + p.comments}
      >
        <ChatCircle size={20} weight="bold" aria-hidden />
        {detail && <span className="detail-label">{messages}</span>} {p.comments}
      </a>
      <Share en={en} p={p} />
      <a
        className="place-route"
        href={route}
        {...linkWindow(route)}
        aria-label={(en ? "Directions to " : "导航到") + p.title}
      >
        <NavigationArrow size={17} weight="fill" aria-hidden />
        {en ? "Directions" : "导航"}
      </a>
      {error && <em role="alert">{error}</em>}
    </div>
  );
}
export function PlaceCard({
  p,
  en,
  onVote,
  onTag,
  eager,
}: Props & { onVote: (id: number, votes: number) => void; onTag: (tag: string) => void; eager: boolean }) {
  return (
    <li className="place-card" id={"place-" + p.id}>
      <a className="place-info" href={pathFor(p.id, en)}>
        <Photo p={p} eager={eager} />
        <div className="place-name">
          <Category p={p} en={en} />
          <h2 dir="auto">{p.title}</h2>
          <ArrowUpRight size={21} weight="bold" aria-hidden />
        </div>
        <p>{intro(p, en)}</p>
      </a>
      <div className="place-tags">
        {p.tags.map((t) => (
          <button type="button" key={t} onClick={() => onTag(t)}>
            {label(t, en)}
          </button>
        ))}
      </div>
      <Actions p={p} en={en} onVote={onVote} />
    </li>
  );
}
