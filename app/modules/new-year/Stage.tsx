import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ArrowsOut, CaretLeft, CaretRight, Pause, Play, X } from "@phosphor-icons/react/ssr";
import { Lantern, Compose } from "./Participation";
import { CollectionEntry } from "./Contribute";
import { Captured } from "./PhotoDate";
import { Toy } from "./Toys";
import { Conversation } from "./Messages";
import { call, useBoard, type LiveBoard } from "./board";
import { Share, WelcomeScreen } from "./Celebration";
import { FireRadio } from "./FireRadio";
import { Link } from "react-router";
import { PixelCamp } from "./PixelCamp";
import { Agenda, Cinema, screenUrl } from "./Show";
import { labels, localClock, screens, remaining, partyClock, bells, type Scene } from "./live-model";
import { collectionUrl, fallbackArt, useCollection, type Collection } from "./collections";
import { archivePrints, wallPhotos } from "./wall-photos";
import { eventPath } from "./season";

export function PartyBrand({ zh, now, scene }: { zh: boolean; now: number; scene: Scene }) {
  return (
    <>
      {" "}
      <div className="ny-signature">
        <img src="/brand/cmi-community-logo.png" width="52" height="52" alt="CMI" />
        <b>CMI Community</b>
        <span>{labels[scene][zh ? 0 : 1]}</span>
      </div>
      <div className="ny-party-clock" data-year={now >= bells ? "2027" : "2026"}>
        <img
          src="/new-year/2026/favicon.svg"
          width="40"
          height="40"
          alt={zh ? "CMI 节日版" : "CMI New Year"}
        />
        <span>
          {now >= bells ? (
            <>
              欢迎来到 2027 年<small lang="en">Welcome to 2027</small>
            </>
          ) : zh ? (
            "距 2027"
          ) : (
            "Until 2027"
          )}
        </span>
        <time dateTime={new Date(now).toISOString()}>{partyClock(now)}</time>
      </div>
    </>
  );
}
export function useTime(initial: number) {
  const [now, setNow] = useState(initial);
  useEffect(() => {
    // Resynchronise each tick so crossing midnight doesn't lag a whole interval.
    function update() {
      clearTimeout(id);
      const time = Date.now();
      setNow(time);
      id = window.setTimeout(update, 1000 - (time % 1000));
    }
    let id = window.setTimeout(update, 0);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(id);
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
  const collection = scene === "photos" ? "memory" : scene === "logo" ? "logo" : undefined;
  const url =
    origin +
    (collection ? collectionUrl(collection, zh) : eventPath + (zh ? "" : "?lang=en")) +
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
            {scene === "photos"
              ? zh
                ? "扫码上传照片"
                : "Scan to add photos"
              : host
                ? zh
                  ? "现场一起参与"
                  : "Join on mobile"
                : zh
                  ? "扫码参与"
                  : "Join on another phone"}
          </span>
        </>
      )}
    </div>
  );
}

function StageEntry({
  scene,
  zh,
  live,
  collection,
}: {
  scene: Scene;
  zh: boolean;
  live: LiveBoard;
  collection: ReturnType<typeof useCollection>;
}) {
  const [chat, talk] = useState(false);
  if (scene === "fire") return null;
  const key = scene === "wishes" || scene === "clock" ? "wish" : undefined;
  return (
    <div className="ny-stage-object">
      {scene === "logo" || scene === "photos" ? (
        <CollectionEntry
          zh={zh}
          kind={scene === "photos" ? "memory" : "logo"}
          live={live}
          accepting={collection.page?.accepting}
          refresh={collection.refresh}
        />
      ) : key ? (
        <Compose kind={key} zh={zh} live={live} />
      ) : (
        <button className="ny-object" onClick={() => talk(true)}>
          <Toy name="mic" />
          {zh ? "说几句" : "Join chat"}
        </button>
      )}
      {scene === "wishes" && (
        <a className="ny-object" href={eventPath + (zh ? "" : "?lang=en") + "#letter"}>
          <Toy name="letter" />
          {zh ? "写信" : "Letter"}
        </a>
      )}
      {chat && (
        <Conversation
          zh={zh}
          live={live}
          room={scene === "cinema" ? "film" : "hello"}
          close={() => talk(false)}
        />
      )}
    </div>
  );
}

// Keep one large image still enough to read. The surrounding prints share its pause state.
function Surround({ urls, at, paused }: { urls: string[]; at: number; paused: boolean }) {
  if (urls.length < 2) return null;
  const around = (at < 0 ? urls : [...urls.slice(at + 1), ...urls.slice(0, at)]).slice(0, 10);
  return (
    <div className="ny-film-border" data-paused={paused} aria-hidden="true">
      {[0, 1].map((side) => (
        <div key={side}>
          {around
            .filter((_, i) => i % 2 === side)
            .map((src) => (
              <img alt="" key={src} src={src} onError={(e) => fallbackArt(e.currentTarget)} />
            ))}
        </div>
      ))}
    </div>
  );
}

type ScreenProps = {
  zh: boolean;
  host: boolean;
  initial: Scene;
  initialNow: number;
  origin: string;
};
export function Stage({ zh, host, initial, initialNow, origin }: ScreenProps) {
  const now = useTime(initialNow);
  const [scene, change] = useState(initial);
  const [beijing, choose] = useState(false);
  const [pinned, pin] = useState<number>();
  const frozen = pinned !== undefined;
  const [index, setIndex] = useState(0);
  const [problem, warn] = useState(false);
  const live = useBoard(false, true);
  const board = live.board;
  const collection = scene === "photos" ? "memory" : scene === "logo" ? "logo" : undefined;
  const headPage = useCollection(
    live.sync === "waiting" ? undefined : collection,
    "public",
    undefined,
    false,
    true,
  );
  const wishes = board?.entries.filter((e) => e.visible && e.kind === "wish") || [];
  const total = scene === "wishes" ? wishes.length : 0;
  const frozenAt = wishes.findIndex((it) => it.id === pinned);
  const current = frozenAt >= 0 ? frozenAt : total ? index % total : 0;
  function pause(value: boolean, at = current) {
    pin(value ? wishes[at]?.id : undefined);
  }
  const item = wishes[current];
  const head = wishes[0]?.id;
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
      if (document.documentElement.hasAttribute("data-camp-quiet")) return;
      if (e.target instanceof HTMLElement && e.target.closest("input,textarea,select,[contenteditable]"))
        return;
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
  useEffect(() => {
    const tab = document.querySelector<HTMLElement>(".ny-scene-tabs button[aria-pressed=true]");
    const nav = tab?.parentElement;
    if (!tab || !nav) return;
    const align = () => {
      if (nav.scrollWidth > nav.clientWidth)
        nav.scrollLeft = tab.offsetLeft - (nav.clientWidth - tab.offsetWidth) / 2;
    };
    align();
    window.addEventListener("resize", align);
    return () => window.removeEventListener("resize", align);
  }, [scene]);
  const home = eventPath + (host ? "?host=1" : zh ? "" : "?lang=en");
  const isTime = scene === "clock";
  return (
    <div className="ny-stage" data-host={host} data-scene={scene}>
      <header className="ny-stage-head">
        <PartyBrand zh={zh} now={now} scene={scene} />
        {!host && scene !== "welcome" && scene !== "fire" && (
          <StageEntry key={scene} scene={scene} zh={zh} live={live} collection={headPage} />
        )}
        <div className="ny-tools">
          {live.sync === "error" && (
            <span className="ny-reconnecting">{zh ? "重新连接中" : "Reconnecting"}</span>
          )}
          <FireRadio zh={zh} liveOnly={scene !== "fire"} />
          <span className="ny-stage-time">
            <span className="ny-city">{zh ? "清迈" : "Chiang Mai"} </span>
            {localClock(now)}
          </span>
          <Share zh={zh} icon />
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
          <Link
            className="ny-icon px-exit"
            to={home + (!host && scene === "fire" ? "#fire" : "")}
            aria-label={zh ? "退出大屏" : "Exit"}
          >
            <X />
          </Link>
        </div>
      </header>
      {problem && (
        <button className="ny-warning" onClick={() => warn(false)}>
          {zh ? "当前浏览器不支持全屏，可用浏览器菜单放大。" : "Use your browser to enter full screen."} ×
        </button>
      )}
      <main className="ny-stage-center">
        {collection && <Reel head={headPage} key={collection} kind={collection} zh={zh} live={live} />}
        {scene === "welcome" && <WelcomeScreen live={live} zh={zh} now={now} />}
        {scene === "schedule" && (
          <Agenda zh={zh} now={now} tv select={select} beijing={beijing} choose={choose} />
        )}
        {scene === "fire" && <PixelCamp zh={zh} live={live} host={host} />}
        {scene === "cinema" && <Cinema zh={zh} tv />}
        {scene === "wishes" && (
          <div className="ny-blessing" key={item?.id}>
            <Lantern />
            <blockquote data-long={(item?.body.length || 0) > 45}>
              {item?.body ||
                (zh ? "愿你明年此刻，身边还有一圈朋友。" : "May friends gather around you again next year.")}
            </blockquote>
            <Captured zh={zh} value={item?.taken_at} />
            <span>—　{item?.author || (item ? (zh ? "匿名" : "Anonymous") : "CMI Community")}</span>
          </div>
        )}
        {isTime && (
          <div className="ny-midnight">
            <div className="ny-eyebrow">CHIANG MAI　 /　 CMI STUDIO</div>
            <p>
              {now >= bells
                ? zh
                  ? "欢迎来到 2027 年"
                  : "Welcome to 2027"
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
        {!isTime &&
          scene !== "cinema" &&
          scene !== "welcome" &&
          (board?.open || scene === "photos" || scene === "logo") && (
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
          <button key={s} data-scene={s} onClick={() => select(s)} aria-pressed={s === scene}>
            {s === "fire" && (
              <svg className="px-mark" viewBox="0 0 20 22" aria-hidden="true">
                <path
                  fill="#d4562d"
                  d="M9 0h2v3h2v4h2v5h2V9h1v4h2v5h-2v2h-3v2H5v-2H2v-2H0v-6h2V8h2v4h2V7h2V4h1Z"
                />
                <path fill="#ff992b" d="M9 6h2v3h2v5h2v-2h1v6h-2v2H6v-2H4v-4h2v2h1v-5h2Z" />
                <path fill="#fff7b1" d="M9 12h2v4h2v4H7v-4h2Z" />
              </svg>
            )}
            {labels[s][zh ? 0 : 1]}
          </button>
        ))}
      </nav>
    </div>
  );
}

// The projected slideshow always uses the public view, even on a host device.
function Reel({
  kind,
  zh,
  head,
  live,
}: {
  kind: Collection;
  zh: boolean;
  head: ReturnType<typeof useCollection>;
  live: LiveBoard;
}) {
  const [before, turn] = useState<number>();
  const next = useCollection(before ? kind : undefined, "public", before, false, true);
  const page = before ? next.page : head.page;
  const wall = kind === "memory";
  const old = wall ? live.board?.entries : undefined;
  const top = wallPhotos(head.page, old);
  const batch = before ? wallPhotos(page, old, false, false) : top;
  const prints = [...batch.photos, ...(wall && !page?.more ? archivePrints(zh) : [])];
  const [slot, select] = useState(0);
  const [pin, pause] = useState<string>();
  const [seen, remember] = useState("");
  const newest = top.photos[0]?.src ?? "";
  const pinned = prints.findIndex((p) => p.src === pin);
  const size = prints.length;
  const index = pinned >= 0 ? pinned : size ? slot % size : 0;
  const item = prints[index];
  const last = page?.entries.at(-1)?.id;
  const more = page?.more;
  const ready = !!page;
  // Interrupt even a later page when a photo arrives. A removed print can never stay pinned.
  useEffect(() => {
    if (!ready && seen === newest) return;
    const restart = seen !== newest || (!!before && ready && !last);
    if (!restart && pinned >= 0) return;
    const id = window.setTimeout(
      () => {
        if (restart) {
          remember(newest);
          turn(undefined);
          select(0);
          pause(undefined);
        } else if (index + 1 >= size) {
          turn(more ? last : undefined);
          select(0);
        } else select(index + 1);
      },
      restart ? 0 : 8500,
    );
    return () => clearTimeout(id);
  }, [ready, seen, newest, before, last, pinned, index, size, more]);
  const caption = item?.body ?? (wall ? "" : zh ? "给三颗玻璃球换一身跨年装。" : "Dress up the CMI Logo.");
  return (
    <>
      <Surround urls={prints.map((p) => p.src)} at={index} paused={pinned >= 0} />
      <div className="ny-slide ny-keepsake">
        {(head.failed || next.failed) && <p role="status">{zh ? "正在重新同步…" : "Reconnecting…"}</p>}
        {!item && wall ? (
          <p>CMI · 2026</p>
        ) : (
          <figure key={item?.src ?? "glass"} data-source={item?.source}>
            <img
              alt={caption || (zh ? "跨年照片" : "New Year photo")}
              onError={(e) => fallbackArt(e.currentTarget)}
              src={item?.src ?? "/welcome/glass/still-v2.webp"}
            />
            <figcaption data-long={caption.length > 80}>
              {caption}
              <small>
                {item ? item.author || (zh ? "匿名" : "Anonymous") : "CMI　/　COSPLAY"}
                {item?.taken_at && (
                  <>
                    　<Captured value={item.taken_at} zh={zh} />
                  </>
                )}
              </small>
            </figcaption>
          </figure>
        )}
        <div className="ny-turn">
          <button
            className="ny-icon"
            aria-label={pinned >= 0 ? (zh ? "继续轮播" : "Play") : zh ? "暂停轮播" : "Pause"}
            disabled={!item}
            onClick={() => pause(pinned >= 0 ? undefined : item?.src)}
          >
            {pinned >= 0 ? <Play /> : <Pause />}
          </button>
          <span role="status">
            {wall ? (zh ? "跨年照片墙" : "New Year photo wall") : labels.logo[zh ? 0 : 1]}　·　
            {head.page ? top.total : "…"} {wall && zh ? "张投稿" : zh ? "件投稿" : "entries"}
          </span>
        </div>
      </div>
    </>
  );
}
