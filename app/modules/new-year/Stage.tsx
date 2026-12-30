import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ArrowsOut, CaretLeft, CaretRight, Pause, Play, X } from "@phosphor-icons/react/ssr";
import { Basket, Lantern } from "./Participation";
import { call, useBoard } from "./board";
import { Agenda, Camp, Cinema, screenUrl } from "./Show";
import { labels, screens, pictureUrl, remaining, bells, localClock, type Scene } from "./live-model";
import {
  collectionUrl,
  fileUrl,
  oldPhotoUrl,
  fallbackArt,
  oldPhotos,
  useCollection,
  type Collection,
} from "./collections";
import { eventPath } from "./season";

export function useTime(initial: number) {
  const [now, setNow] = useState(initial);
  useEffect(() => {
    const update = () => setNow(Date.now());
    const first = setTimeout(update, 0),
      id = window.setInterval(update, 1000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(first);
      clearInterval(id);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return now;
}

function Pass({ host, zh, scene, origin }: { host: boolean; zh: boolean; scene: Scene; origin: string }) {
  const [code, set] = useState("");
  useEffect(() => {
    if (!host) return;
    let active = true;
    async function issue() {
      try {
        const ticket = await call<{ code: string }>("/ticket", true, {});
        if (active) set(ticket.code);
      } catch {
        if (active) set("");
      }
    }
    const id = window.setInterval(issue, 90000);
    void issue();
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [host]);
  const collection = scene === "memory" || scene === "logo";
  const url =
    origin +
    (collection ? collectionUrl(scene, zh) : eventPath + (zh ? "" : "?lang=en")) +
    (host && code ? "#onsite=" + code : collection ? "" : "#" + scene);
  return (
    <div className="ny-pass">
      {host && !code ? (
        <span>{zh ? "现场码连接中" : "Connecting…"}</span>
      ) : (
        <>
          <QRCodeSVG
            value={url}
            size={160}
            level="M"
            marginSize={4}
            title={zh ? "扫码参与" : "Join on mobile"}
          />
          <span>
            {host
              ? zh
                ? "扫码直接上墙"
                : "Scan to post live"
              : zh
                ? "扫码投稿 · 需审核"
                : "Scan · Host review"}
          </span>
        </>
      )}
    </div>
  );
}

type ScreenProps = {
  zh: boolean;
  radio: boolean;
  host: boolean;
  initial: Scene;
  initialNow: number;
  origin: string;
};
export function Stage({ zh, radio, host, initial, initialNow, origin }: ScreenProps) {
  const now = useTime(initialNow);
  const [scene, change] = useState(initial);
  const [pinned, pin] = useState<number>();
  const frozen = pinned !== undefined;
  const [index, setIndex] = useState(0);
  const [problem, warn] = useState(false);
  const live = useBoard(false, true);
  const board = live.board;
  const visible = board?.entries.filter((e) => !!e.visible) || [];
  const photos = visible.filter((e) => e.kind === "photo"),
    wishes = visible.filter((e) => e.kind === "wish");
  const total =
    scene === "photos"
      ? photos.length
      : scene === "wishes"
        ? wishes.length
        : scene === "basket"
          ? Math.ceil(visible.filter((r) => r.kind === "grocery").length / 5)
          : 0;
  const slideList = scene === "photos" ? photos : wishes;
  const frozenAt = scene === "basket" ? -1 : slideList.findIndex((it) => it.id === pinned);
  const current = frozenAt >= 0 ? frozenAt : total ? index % total : 0;
  function pause(value: boolean, at = current) {
    pin(value ? (scene === "basket" ? 0 : slideList[at]?.id) : undefined);
  }
  const item = (scene === "photos" ? photos : wishes)[current];
  const head = scene === "photos" ? photos[0]?.id : scene === "wishes" ? wishes[0]?.id : undefined;
  function select(s: Scene) {
    change(s);
    setIndex(0);
    pause(false);
    history.replaceState(history.state, "", screenUrl(zh, s, host));
  }
  useEffect(() => {
    if (!total || frozen) return;
    const reset = window.setTimeout(() => setIndex(0), 0);
    const interval = window.setInterval(() => setIndex((i) => (i + 1) % total), 8500);
    return () => {
      clearTimeout(reset);
      clearInterval(interval);
    };
  }, [total, frozen, head, scene]);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || document.querySelector("dialog[open]")) return;
      const p = screens.indexOf(scene);
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        const next = screens[(p + (e.key === "ArrowRight" ? 1 : -1) + screens.length) % screens.length];
        change(next);
        setIndex(0);
        pin(undefined);
        history.replaceState(history.state, "", screenUrl(zh, next, host));
        e.preventDefault();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [scene, zh, host]);
  useEffect(() => {
    let handle: WakeLockSentinel | undefined,
      active = true;
    async function hold() {
      if (document.visibilityState !== "visible" || !navigator.wakeLock) return;
      try {
        const lock = await navigator.wakeLock.request("screen");
        if (active) handle = lock;
        else await lock.release();
      } catch {
        /* optional on TVs */
      }
    }
    void hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", hold);
      void handle?.release();
    };
  }, []);
  const home = eventPath + (host ? "?host=1" : zh ? "" : "?lang=en");
  const isTime = scene === "clock";
  return (
    <div className="ny-stage" data-scene={scene}>
      <header className="ny-stage-head">
        <div>
          <b>
            CMI <i>Community</i>
          </b>
          <span>　 /　 {labels[scene][zh ? 0 : 1]}</span>
        </div>
        <div className="ny-tools">
          {live.sync === "error" && <span>{zh ? "重新连接中" : "Reconnecting"}</span>}
          <span className="ny-stage-time">
            {zh ? "清迈" : "CHIANG MAI"}　{localClock(now)}
          </span>
          <button
            className="ny-icon"
            aria-label={zh ? "切换全屏" : "Fullscreen"}
            onClick={async () => {
              try {
                if (document.fullscreenElement) await document.exitFullscreen();
                else await document.documentElement.requestFullscreen();
              } catch {
                warn(true);
              }
            }}
          >
            <ArrowsOut />
          </button>
          <a className="ny-icon" href={home} aria-label={zh ? "退出大屏" : "Exit"}>
            <X />
          </a>
        </div>
      </header>
      {problem && (
        <button className="ny-warning" onClick={() => warn(false)}>
          {zh ? "当前浏览器不支持全屏，可用浏览器菜单放大。" : "Use your browser to enter full screen."} ×
        </button>
      )}
      <main className="ny-stage-center">
        {(scene === "memory" || scene === "logo") && <Reel key={scene} kind={scene} zh={zh} />}
        {scene === "schedule" && <Agenda zh={zh} now={now} tv select={select} />}
        {scene === "fire" && <Camp zh={zh} radio={radio} tv live={live} host={host} />}
        {scene === "cinema" && <Cinema zh={zh} tv />}
        {scene === "basket" && <Basket live={live} zh={zh} tv offset={current} />}
        {scene === "photos" &&
          (item ? (
            <figure className="ny-slide" key={item.id}>
              <img src={pictureUrl(item.id)} alt={item.body} />
              <figcaption>
                <b>{item.body}</b>　{item.author}　{localClock(item.created * 1000)}
              </figcaption>
            </figure>
          ) : (
            <div className="ny-await">
              <div className="ny-eyebrow">CMI STUDIO　·　31 DEC 2026</div>
              <h2>{zh ? "今天，一起拍。" : "A day in pictures."}</h2>
              <p>{zh ? "从第一袋年货，到最后一簇火光。" : "From the first market bag to the last ember."}</p>
            </div>
          ))}
        {scene === "wishes" && (
          <div className="ny-blessing" key={item?.id}>
            <Lantern />
            <blockquote data-long={(item?.body.length || 0) > 45}>
              {item?.body ||
                (zh ? "愿你明年此刻，身边还有一圈朋友。" : "May friends gather around you again next year.")}
            </blockquote>
            <span>—　{item?.author || (item ? (zh ? "匿名" : "Anonymous") : "CMI Community")}</span>
          </div>
        )}
        {isTime && (
          <div className="ny-midnight">
            <div className="ny-eyebrow">CHIANG MAI　 /　 CMI STUDIO</div>
            <p>
              {now >= bells
                ? zh
                  ? "新年快乐！"
                  : "Happy New Year!"
                : zh
                  ? "一起倒数，迎接 2027"
                  : "Until 2027"}
            </p>
            <strong>
              {now >= bells
                ? "2027"
                : bells - now <= 10000
                  ? Math.ceil((bells - now) / 1000)
                  : remaining(now)}
            </strong>
          </div>
        )}
        {!isTime && scene !== "cinema" && (board?.open || scene === "memory" || scene === "logo") && (
          <Pass host={host && !!board?.open} zh={zh} scene={scene} origin={origin} />
        )}
      </main>
      <nav className="ny-scene-tabs" aria-label={zh ? "切换大屏" : "Choose display"}>
        {total > 1 && (
          <div className="ny-turn">
            <button
              className="ny-icon"
              aria-label="上一张 Previous"
              onClick={() => {
                pause(true, (current + total - 1) % total);
                setIndex((current + total - 1) % total);
              }}
            >
              <CaretLeft />
            </button>
            <button
              className="ny-icon"
              aria-label={frozen ? "轮播 Play" : "暂停 Pause"}
              onClick={() => pause(!frozen)}
            >
              {frozen ? <Play weight="fill" /> : <Pause weight="fill" />}
            </button>
            <span>
              {current + 1}/{total}
            </span>
            <button
              className="ny-icon"
              aria-label="下一张 Next"
              onClick={() => {
                pause(true, (current + 1) % total);
                setIndex((current + 1) % total);
              }}
            >
              <CaretRight />
            </button>
          </div>
        )}
        {screens.map((s) => (
          <button key={s} onClick={() => select(s)} aria-pressed={s === scene}>
            {labels[s][zh ? 0 : 1]}
          </button>
        ))}
      </nav>
    </div>
  );
}

// The projected slideshow always uses the public view, even on a host device.
function Reel({ kind, zh }: { kind: Collection; zh: boolean }) {
  const [before, turn] = useState<number>();
  const head = useCollection(kind, "public", undefined, false, true);
  const next = useCollection(before ? kind : undefined, "public", before, false, true);
  const page = before ? next.page : head.page;
  const [slot, select] = useState(0);
  const [pin, pause] = useState<number>();
  const [newest, remember] = useState(0);
  const first = head.page?.entries[0]?.id || 0;
  const samples = kind === "memory" ? oldPhotos.length : 1;
  const size = page?.entries.length || samples;
  const current = pin !== undefined && pin > 0 ? page?.entries.findIndex((row) => row.id === pin) : -1;
  const index = current !== undefined && current >= 0 ? current : slot % size;
  const item = page?.entries[index];
  const last = page?.entries.at(-1)?.id;
  const more = page?.more;
  const ready = !!page;
  const empty = page?.entries.length === 0;
  useEffect(() => {
    if (pin !== undefined) return;
    const id = window.setTimeout(
      () => {
        if (newest !== first || (empty && before)) {
          remember(first);
          turn(undefined);
          select(0);
          return;
        }
        if (!ready) return;
        if (index === size - 1) {
          turn(more ? last : undefined);
          select(0);
        } else select(index + 1);
      },
      newest !== first || (empty && before) ? 0 : 9000,
    );
    return () => clearTimeout(id);
  }, [index, size, pin, first, newest, before, ready, more, last, empty]);
  const demo = oldPhotos[index % oldPhotos.length];
  const memory = kind === "memory";
  const caption = item
    ? item.body
    : memory
      ? demo[zh ? 1 : 2]
      : zh
        ? "给三颗玻璃球换一身跨年装。"
        : "Dress up the CMI Logo.";
  return (
    <div className="ny-slide ny-keepsake">
      {head.failed || next.failed ? <p role="status">{zh ? "正在重新同步…" : "Reconnecting…"}</p> : null}
      {before && !page ? (
        <p>CMI · 2026</p>
      ) : (
        <figure key={item?.id ?? "sample" + index}>
          <img
            alt={caption}
            onError={(e) => fallbackArt(e.currentTarget)}
            src={item ? fileUrl(item.id) : memory ? oldPhotoUrl(demo[0]) : "/welcome/glass/still-v2.webp"}
          />
          <figcaption data-long={caption.length > 80}>
            {caption}
            <small>
              {item
                ? item.author || (zh ? "匿名" : "Anonymous")
                : memory
                  ? zh
                    ? "CMI 社区过往相册 · 欢迎分享你的 2026"
                    : "From our archive · Share your 2026"
                  : "CMI　/　COSPLAY"}
            </small>
          </figcaption>
        </figure>
      )}
      <div className="ny-turn">
        <button
          className="ny-icon"
          aria-label="轮播开关 Play / pause"
          onClick={() => pause(pin === undefined ? (item?.id ?? 0) : undefined)}
        >
          {pin === undefined ? <Pause /> : <Play />}
        </button>
        <span>
          {labels[kind][zh ? 0 : 1]}　·　{head.page?.total ?? "…"} {zh ? "件投稿" : "entries"}
        </span>
        <button
          className="ny-icon"
          aria-label="下一张 Next"
          onClick={() => {
            pause(undefined);
            if (index + 1 >= size) {
              turn(more ? last : undefined);
              select(0);
            } else select(index + 1);
          }}
        >
          <CaretRight />
        </button>
      </div>
    </div>
  );
}
