import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ArrowsOut, CaretLeft, CaretRight, Pause, Play, X } from "@phosphor-icons/react/ssr";
import { Basket, Lantern, Compose } from "./Participation";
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
import {
  labels,
  screens,
  pictureUrl,
  remaining,
  partyClock,
  bells,
  localClock,
  type Scene,
} from "./live-model";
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
            {host ? (zh ? "现场一起参与" : "Join on mobile") : zh ? "扫码参与" : "Join on another phone"}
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
  const key =
    scene === "photos"
      ? "photo"
      : scene === "basket"
        ? "grocery"
        : scene === "wishes" || scene === "clock"
          ? "wish"
          : undefined;
  return (
    <div className="ny-stage-object">
      {scene === "logo" || scene === "memory" ? (
        <CollectionEntry
          zh={zh}
          kind={scene}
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
  const headPage = useCollection(
    scene === "memory" || scene === "logo" ? scene : undefined,
    "public",
    undefined,
    false,
    true,
  );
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
        {(scene === "memory" || scene === "logo") && (
          <Reel head={headPage} key={scene} kind={scene} zh={zh} />
        )}
        {scene === "welcome" && <WelcomeScreen live={live} zh={zh} now={now} />}
        {scene === "schedule" && (
          <Agenda zh={zh} now={now} tv select={select} beijing={beijing} choose={choose} />
        )}
        {scene === "fire" && <PixelCamp zh={zh} live={live} host={host} />}
        {scene === "cinema" && <Cinema zh={zh} tv />}
        {scene === "basket" && <Basket live={live} zh={zh} tv offset={current} />}
        {scene === "photos" && (
          <Surround
            urls={
              photos.length ? photos.map((p) => pictureUrl(p.id)) : oldPhotos.map((p) => oldPhotoUrl(p[0]))
            }
            at={item ? current : -1}
            paused={frozen}
          />
        )}
        {scene === "photos" &&
          (item ? (
            <figure className="ny-slide" key={item.id}>
              <img src={pictureUrl(item.id)} alt={item.body} />
              <figcaption>
                <b>{item.body}</b>　{item.author}　
                {item.taken_at ? <Captured zh={zh} value={item.taken_at} /> : localClock(item.created * 1000)}
              </figcaption>
            </figure>
          ) : (
            <div className="ny-await">
              <div className="ny-eyebrow">CMI STUDIO　·　31 DEC 2026</div>
              <h2>{zh ? "今天，一起拍。" : "A day in pictures."}</h2>
              <p>
                {zh
                  ? "翻翻 CMI 的旧相册，等你放进今天的第一张。"
                  : "From the CMI archive, until today’s first photo arrives."}
              </p>
            </div>
          ))}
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
          (board?.open || scene === "memory" || scene === "logo") && (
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
function Reel({ kind, zh, head }: { kind: Collection; zh: boolean; head: ReturnType<typeof useCollection> }) {
  const [before, turn] = useState<number>();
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
    <>
      <Surround
        urls={
          page?.entries.length
            ? page.entries.map((row) => fileUrl(row.id))
            : memory && empty
              ? oldPhotos.map((row) => oldPhotoUrl(row[0]))
              : []
        }
        at={index}
        paused={pin !== undefined}
      />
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
    </>
  );
}
