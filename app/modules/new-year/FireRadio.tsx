import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Pause, Play, ArrowClockwise, Waveform } from "@phosphor-icons/react/ssr";
import { radioStart } from "./timeline";

type Show = { key: string; state: string; id?: string; title?: string; started?: number };
type Engine = {
  attachMedia(audio: HTMLAudioElement): void;
  loadSource(path: string): void;
  destroy(): void;
  on(event: string, cb: (event: string, data: { fatal: boolean }) => void): void;
};
type Hls = {
  new (options: Record<string, number | boolean>): Engine;
  isSupported(): boolean;
  Events: { ERROR: string };
};
// The radio route already serves the player for browsers without native HLS.
let loading: Promise<Hls> | undefined;
function loadPlayer() {
  const read = () => (window as Window & { Hls?: Hls }).Hls;
  const existing = read();
  if (existing) return Promise.resolve(existing);
  return (loading ??= new Promise<Hls>((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = "/radio/hls.js";
    const failed = () => {
      loading = undefined;
      tag.remove();
      reject(new Error("HLS unavailable"));
    };
    tag.onload = () => {
      const engine = read();
      if (engine) resolve(engine);
      else failed();
    };
    tag.onerror = failed;
    document.head.appendChild(tag);
  }));
}

function Elapsed({ started, zh }: { started?: number; zh: boolean }) {
  const [now, tick] = useState(0);
  useEffect(() => {
    const update = () => tick(Date.now());
    update();
    const i = window.setInterval(update, 1000);
    return () => clearInterval(i);
  }, []);
  const from = radioStart(started);
  const s = Math.max(0, Math.floor((now - from) / 1000));
  const time =
    from && now
      ? [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
          .map((n) => String(n).padStart(2, "0"))
          .join(":")
      : "--:--:--";
  return <time aria-label={(zh ? "已开播 " : "On air for ") + time}>{time}</time>;
}

type Mode = "idle" | "loading" | "listening" | "retry" | "blocked";
const Channel = createContext<{ show: Show; mode: Mode; toggle: () => void }>({
  show: { key: "talk", state: "offline" },
  mode: "idle",
  toggle: () => {},
});
export const useChannel = () => useContext(Channel);
const pauseKey = "cmi:2026:radioPaused";

// Keep the stream outside the scene. Switching between the wall, fire and
// schedule never remounts the player, nor does opening the sound controls.
export function RadioProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [show, setShow] = useState<Show>({ key: "talk", state: enabled ? "loading" : "offline" });
  const [mode, setMode] = useState<Mode>("idle");
  const element = useRef<HTMLAudioElement>(null);
  const control = useRef<() => void>(() => {});
  useEffect(() => {
    if (!enabled || !element.current) return;
    const audio = element.current;
    const ref: { current: { id: string; engine?: Engine } | undefined } = { current: undefined };
    let channel: Show | undefined,
      disposed = false,
      checking = false,
      timer = 0,
      timeout = 0,
      declined = "",
      blocked = "";
    try {
      declined = sessionStorage.getItem(pauseKey) || "";
    } catch {
      /* private tab */
    }
    const halt = (next: Mode = "idle") => {
      clearTimeout(timeout);
      teardown(ref, audio);
      if (!disposed) setMode(next);
    };
    function manualPause() {
      declined = channel?.id || "";
      try {
        sessionStorage.setItem(pauseKey, declined);
      } catch {
        /* session only */
      }
      halt();
    }
    async function start(id: string) {
      if (disposed || ref.current || !id) return;
      const ticket: { id: string; engine?: Engine } = { id };
      ref.current = ticket;
      setMode("loading");
      timed();
      const path = "/radio/live/talk/" + encodeURIComponent(id) + "/index.m3u8";
      try {
        if (audio.canPlayType("application/vnd.apple.mpegurl")) audio.src = path;
        else {
          const Player = await loadPlayer();
          if (ref.current !== ticket) return;
          if (!Player.isSupported()) throw Error();
          const engine = (ticket.engine = new Player({
            liveSyncDurationCount: 3,
            enableWorker: false,
            backBufferLength: 12,
            lowLatencyMode: false,
          }));
          engine.on(Player.Events.ERROR, (_, e) => {
            if (e.fatal && ref.current === ticket) halt("retry");
          });
          engine.loadSource(path);
          engine.attachMedia(audio);
        }
        await audio.play();
      } catch (e) {
        if (ref.current !== ticket) return;
        if (e instanceof DOMException && e.name === "NotAllowedError") {
          blocked = id;
          halt("blocked");
        } else halt("retry");
      }
    }
    function timed() {
      clearTimeout(timeout);
      timeout = window.setTimeout(() => {
        if (ref.current) halt("retry");
      }, 22000);
    }
    function playing() {
      if (ref.current) {
        clearTimeout(timeout);
        setMode("listening");
      }
    }
    function waiting() {
      if (ref.current) {
        setMode("loading");
        timed();
      }
    }
    function paused() {
      if (ref.current && audio.paused && !audio.ended && !audio.error && audio.currentTime > 0) manualPause();
    }
    function failed() {
      if (ref.current && (audio.ended || audio.error)) halt("retry");
    }
    control.current = () => {
      if (ref.current) return manualPause();
      if (channel?.state !== "live" || !channel.id) return;
      declined = blocked = "";
      try {
        sessionStorage.removeItem(pauseKey);
      } catch {
        /* session only */
      }
      void start(channel.id);
    };
    function refresh() {
      clearTimeout(timer);
      if (!document.hidden || ref.current) void check();
    }
    async function check() {
      if (checking || disposed) return;
      checking = true;
      let info: Show | undefined;
      try {
        const res = await fetch("/radio/now", { cache: "no-store", signal: AbortSignal.timeout(6000) });
        if (res.ok) info = ((await res.json()) as Show[]).find((c) => c.key === "talk");
      } catch {
        /* Keep playing across status outages. */
      }
      checking = false;
      if (disposed) return;
      if (info && info.state !== "error") {
        if (info.state === "offline" || (info.id && channel?.id && info.id !== channel.id)) {
          blocked = "";
          halt();
        }
        channel = info;
        setShow(info);
        if (info.state === "live" && info.id && info.id !== declined && info.id !== blocked)
          void start(info.id);
      } else if (!channel) setShow({ key: "talk", state: "error" });
      const delay = info?.state === "offline" ? 20000 : info?.state === "live" ? 12000 : 6000;
      timer = window.setTimeout(refresh, delay + Math.random() * 1500);
    }
    const events = { playing, waiting, pause: paused, ended: failed, error: failed };
    for (const [key, fn] of Object.entries(events)) audio.addEventListener(key, fn);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    void check();
    return () => {
      disposed = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
      for (const [key, fn] of Object.entries(events)) audio.removeEventListener(key, fn);
      halt();
    };
  }, [enabled]);
  return (
    <Channel.Provider value={{ show, mode, toggle: () => control.current() }}>
      <audio ref={element} data-radio="talk" preload="none" />
      {children}
    </Channel.Provider>
  );
}

export function FireRadio({
  zh,
  floating = false,
  liveOnly = false,
}: {
  zh: boolean;
  floating?: boolean;
  liveOnly?: boolean;
}) {
  const { show, mode, toggle } = useChannel();
  const live = show.state === "live" && !!show.id;
  const playing = mode === "listening" || mode === "loading";
  const [inView, set] = useState(false);
  useEffect(() => {
    if (!floating || !live || typeof IntersectionObserver === "undefined") return;
    const target = document.querySelector(".px-inline .px-radio");
    if (!target) return;
    const observer = new IntersectionObserver(([e]) => set(e.isIntersecting), {
      rootMargin: "-130px 0px 0px",
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [floating, live]);
  if ((floating && inView) || ((floating || liveOnly) && !live && !playing)) return null;
  const title = show.title || (zh ? "赛博篝火夜聊" : "Cyber campfire");
  const status =
    mode === "blocked"
      ? zh
        ? "点此收听"
        : "Tap to listen"
      : mode === "retry"
        ? zh
          ? "重试"
          : "Retry"
        : mode === "loading"
          ? zh
            ? "连接中"
            : "Tuning"
          : live
            ? zh
              ? "直播"
              : "LIVE"
            : show.state === "interrupted"
              ? zh
                ? "信号中断"
                : "Interrupted"
              : show.state === "buffering"
                ? zh
                  ? "准备开播"
                  : "Starting"
                : show.state === "error"
                  ? zh
                    ? "重连中"
                    : "Retrying"
                  : zh
                    ? "未开播"
                    : "Off air";
  const action = playing ? (zh ? "暂停收听" : "Pause") : live ? (zh ? "收听直播" : "Play live") : status;
  return (
    <div
      className={"px-radio" + (floating ? " px-floating" : "")}
      data-state={show.state}
      data-mode={mode}
      data-playing={playing}
    >
      <button
        type="button"
        onClick={toggle}
        disabled={!live && !playing}
        aria-label={action + " · " + title}
        title={title + " · " + action}
      >
        <i aria-hidden="true" />
        <b>CMI RADIO</b>
        <span role="status">{status}</span>
        {playing && <Waveform weight="bold" />}
        {live || playing ? (
          playing ? (
            <Pause weight="fill" />
          ) : mode === "retry" ? (
            <ArrowClockwise />
          ) : (
            <Play weight="fill" />
          )
        ) : null}
      </button>
      <div className="px-broadcast-info">
        {title}
        {show.started && <Elapsed started={show.started} zh={zh} />}
      </div>
    </div>
  );
}
function teardown(
  ref: { current: { engine?: Engine; id: string } | undefined },
  audio: HTMLAudioElement | null,
) {
  const current = ref.current;
  ref.current = undefined;
  current?.engine?.destroy();
  if (audio && current) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }
}
