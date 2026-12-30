import { useEffect, useRef, useState } from "react";
import { ArrowSquareOut, Pause, Play, ArrowClockwise } from "@phosphor-icons/react/ssr";
import { radioStart } from "./timeline";
import { Toy } from "./Toys";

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

export function FireRadio({ zh, radio }: { zh: boolean; radio: boolean }) {
  const [show, setShow] = useState<Show>({ key: "talk", state: radio ? "loading" : "offline" });
  const [mode, setMode] = useState<"idle" | "loading" | "listening" | "retry">("idle");
  const audio = useRef<HTMLAudioElement>(null);
  const session = useRef<{ id: string; engine?: Engine } | undefined>(undefined);
  const playing = mode === "listening" || mode === "loading";
  const live = show.state === "live" && !!show.id;
  const url = (radio ? "" : "https://cmi.community") + "/radio?ch=talk";
  function stop(retry = false) {
    teardown(session, audio.current);
    setMode(retry ? "retry" : "idle");
  }
  useEffect(() => {
    if (!radio) return;
    const element = audio.current;
    let disposed = false,
      timer = 0,
      checking = false,
      visible = !("IntersectionObserver" in window);
    // The radio runs independently. Check once on arrival, then only while
    // the player is near the viewport or an audio session needs monitoring.
    const interested = () => !!session.current || (visible && !document.hidden);
    function reconsider() {
      clearTimeout(timer);
      if (interested()) void poll();
    }
    async function poll() {
      if (checking || disposed) return;
      checking = true;
      let channel: Show | undefined;
      try {
        const res = await fetch("/radio/now", { cache: "no-store", signal: AbortSignal.timeout(6000) });
        if (res.ok) channel = ((await res.json()) as Show[]).find((c) => c.key === "talk");
      } catch {
        /* A brief status lookup failure shouldn't interrupt audio. */
      }
      checking = false;
      if (disposed) return;
      if (channel && channel.state !== "error") {
        if (session.current && channel.id !== session.current.id) stop();
        setShow(channel);
        if (channel.state === "live" && !element?.canPlayType("application/vnd.apple.mpegurl"))
          void loadPlayer().catch(() => {});
      } else if (!session.current) setShow({ key: "talk", state: "error" });
      if (!interested()) return;
      const interval = channel?.state === "offline" ? 20000 : channel?.state === "live" ? 12000 : 6000;
      timer = window.setTimeout(reconsider, interval + Math.random() * 1500);
    }
    const observer = visible
      ? undefined
      : new IntersectionObserver(
          ([entry]) => {
            if (entry.isIntersecting === visible) return;
            visible = entry.isIntersecting;
            reconsider();
          },
          { rootMargin: "100px" },
        );
    if (element?.parentElement) observer?.observe(element.parentElement);
    document.addEventListener("visibilitychange", reconsider);
    window.addEventListener("online", reconsider);
    void poll();
    return () => {
      disposed = true;
      observer?.disconnect();
      document.removeEventListener("visibilitychange", reconsider);
      window.removeEventListener("online", reconsider);
      clearTimeout(timer);
      teardown(session, element);
    };
  }, [radio]);
  async function toggle() {
    if (session.current) {
      stop();
      return;
    }
    const element = audio.current;
    if (!live || !show.id || !element) return;
    const ticket: { id: string; engine?: Engine } = { id: show.id };
    session.current = ticket;
    setMode("loading");
    const path = "/radio/live/talk/" + encodeURIComponent(show.id) + "/index.m3u8";
    try {
      if (element.canPlayType("application/vnd.apple.mpegurl")) element.src = path;
      else {
        const Player = await loadPlayer();
        if (session.current !== ticket) return;
        if (!Player.isSupported()) throw Error();
        const engine = (ticket.engine = new Player({
          liveSyncDurationCount: 3,
          enableWorker: false,
          backBufferLength: 12,
          lowLatencyMode: false,
        }));
        engine.on(Player.Events.ERROR, (_, e) => {
          if (e.fatal && session.current === ticket) stop(true);
        });
        engine.loadSource(path);
        engine.attachMedia(element);
      }
      await element.play();
    } catch {
      if (session.current === ticket) stop(true);
    }
  }
  const title = show.title || (zh ? "赛博篝火夜聊" : "Cyber campfire");
  const status = live
    ? zh
      ? "正在直播"
      : "Live"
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
            ? "正在重连"
            : "Reconnecting"
          : show.state === "loading"
            ? zh
              ? "连接中"
              : "Connecting"
            : zh
              ? "未开播"
              : "Off air";
  const action = playing
    ? zh
      ? "暂停收听"
      : "Pause"
    : mode === "retry"
      ? zh
        ? "重试收听"
        : "Retry"
      : zh
        ? "收听直播"
        : "Play live";
  return (
    <div className="ny-tuner" data-state={show.state} data-mode={mode} role="group" aria-label="CMI Radio">
      <audio
        ref={audio}
        preload="none"
        onPlaying={() => {
          if (session.current) setMode("listening");
        }}
        onWaiting={() => {
          if (session.current) setMode("loading");
        }}
        onPause={(e) => {
          if (session.current && e.currentTarget.paused && e.currentTarget.currentTime > 0) stop();
        }}
        onEnded={() => stop()}
        onError={(e) => {
          if (session.current && e.currentTarget.error) stop(true);
        }}
      />
      <a className="ny-now" href={url} target="_blank" rel="noreferrer" title={title + " · CMI Radio"}>
        <Toy name="radio" />
        <span>
          <small role="status">
            <i />
            {status} <b>CMI RADIO</b>
          </small>
          <strong>{title}</strong>
        </span>
      </a>
      {show.started && <Elapsed started={show.started} zh={zh} />}
      {live || playing ? (
        <button
          type="button"
          className="ny-listen"
          aria-label={action}
          title={action}
          onClick={() => void toggle()}
        >
          {playing ? <Pause weight="fill" /> : mode === "retry" ? <ArrowClockwise /> : <Play weight="fill" />}
        </button>
      ) : (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="ny-listen"
          aria-label={zh ? "打开社区电台" : "Open CMI Radio"}
        >
          <ArrowSquareOut />
        </a>
      )}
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
