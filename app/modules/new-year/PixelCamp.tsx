import { useState, useEffect, useRef } from "react";
import {
  ChatCircleDots,
  MoonStars,
  Archive,
  Star,
  Play,
  Pause,
  SpeakerHigh,
  SpeakerSlash,
  Shuffle,
  StarFour,
  Video,
  PaperPlaneTilt,
  X,
  CaretDown,
  Waveform,
  Fire,
  Check,
  ArrowsOutSimple,
  ArrowsInSimple,
  ArrowCounterClockwise,
  Trash,
  Microphone,
} from "@phosphor-icons/react/ssr";
import { call, type LiveBoard } from "./board";
import { KeywordWall } from "./KeywordWall";
import { useChannel } from "./FireRadio";
import { Support } from "./Celebration";
import { Hearth } from "./Hearth";
import { makeFireSound } from "./pixel-fire";
import { FireLog, useHeat, actionText, Badge } from "./FireLog";
import { SweetStick, save, sync } from "./Roast";
import { allWords } from "./words";
import { Clip, Recorder } from "./Recorder";
import { History } from "./Messages";
import { fireMaxMs, films, rounds, topics, voiceUrl, two, type FireItem } from "./live-model";
import { FilmPlayer } from "./Screening";
import { drawStory, storyFor } from "./fireside-deck";
import { getName, setName, useName, useLog, isMessage, rooms } from "./participation-log";
import { thread } from "./sugar";
import { useImmersion } from "./Immersion";
import { Plate, SugarTray } from "./SugarTray";
import { Keepsake } from "./Keepsake";
import { Controls } from "./Participation";

type Props = {
  zh: boolean;
  live: LiveBoard;
  host?: boolean;
  inline?: boolean;
  wrap?: (room: React.ReactNode) => React.ReactNode;
};
type Panel = "topic" | "log" | "words" | "film" | "name" | "sugar" | null;
function Note({ row, zh, lane }: { row: FireItem; zh: boolean; lane: number }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, play] = useState(false),
    [duration, length] = useState(0),
    [error, fail] = useState(false);
  const voice = row.kind === "voice" && !!row.ref;

  const message = row.kind === "chat" || voice;
  const text = message
    ? (row.author ? row.author + " · " : "") + row.body
    : actionText(row, zh) + (row.body ? " · " + row.body : "");
  const face = voice
    ? 2
    : row.author
      ? Array.from(row.author).reduce((s, v) => s + v.charCodeAt(0), 0) % 3
      : Math.abs(row.id) % 2;
  const lines = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = lines.current;
    if (!el || !text) return;
    const step = () => {
      if (!document.hidden && el.scrollHeight > el.clientHeight + 2)
        el.scrollTop =
          el.scrollTop + el.clientHeight + 2 >= el.scrollHeight ? 0 : el.scrollTop + el.clientHeight;
    };
    const timer = setInterval(step, 6100);
    return () => clearInterval(timer);
  }, [text]);
  async function listen() {
    const audio = ref.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    fail(false);
    try {
      await audio.play();
    } catch {
      fail(true);
    }
  }
  return (
    <div className={"px-note px-n" + lane} data-voice={!!voice} data-playing={playing}>
      <button
        type="button"
        onClick={voice ? () => void listen() : undefined}
        tabIndex={voice ? 0 : -1}
        role={voice ? "button" : "presentation"}
        title={text || actionText(row, zh)}
        aria-label={
          voice ? (playing ? (zh ? "暂停语音" : "Pause voice") : zh ? "播放语音" : "Play voice") : text
        }
      >
        {message ? <span aria-hidden="true" className={"px-face face" + face} /> : <Badge row={row} />}
        {text && (
          <span className="px-lines" ref={lines}>
            {text}
          </span>
        )}
        {voice && (
          <>
            <span className="px-play">{playing ? <Pause weight="fill" /> : <Play weight="fill" />}</span>
            <span className="px-wave">
              <Waveform />
              <Waveform weight="bold" />
              <Waveform />
            </span>
            {error ? (zh ? "重试" : "Retry") : duration ? duration + "″" : zh ? "语音" : "Voice"}
          </>
        )}
      </button>
      {voice && (
        <audio
          ref={ref}
          preload="metadata"
          src={voiceUrl(row.ref!)}
          onLoadedMetadata={(e) => length(Math.ceil(e.currentTarget.duration) || 0)}
          onPause={() => play(false)}
          onPlaying={() => play(true)}
          onEnded={() => play(false)}
        />
      )}
    </div>
  );
}
function Sky({ live, zh }: { live: LiveBoard; zh: boolean }) {
  const rows = live.board?.fire?.recent ?? [];
  // Roasting affects the fire and the ledger. It never gets a toast.
  const notes = rows.filter((r) => r.kind !== "roast").slice(0, 3);
  const voiceLast = notes[2]?.kind === "voice" && notes[1]?.kind !== "voice" && notes[0]?.kind !== "voice";
  return (
    <div aria-live="polite" aria-relevant="additions" className="px-sky" data-voice-last={voiceLast}>
      {notes.map((row, i) => (
        <Note key={row.id} row={row} lane={i} zh={zh} />
      ))}
    </div>
  );
}
function KeywordShelf({ live, zh, pick }: { live: LiveBoard; zh: boolean; pick: (id: string) => void }) {
  const [editing, edit] = useState(false),
    [err, warn] = useState(""),
    [busy, wait] = useState(false);
  return (
    <>
      {live.board?.open && (
        <button className="px-text" onClick={() => edit(!editing)}>
          {editing ? (zh ? "取消" : "Cancel") : zh ? "＋ 补一个词" : "＋ Add a word"}
        </button>
      )}
      {editing && (
        <form
          className="px-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const data = new FormData(e.currentTarget);
            wait(true);
            warn("");
            try {
              const row = await live.submit({
                kind: "keyword",
                author: getName(),
                body: String(data.get("word")).trim(),
                detail: String(data.get("detail")).trim(),
              });
              edit(false);
              pick(String(row.id));
            } catch (e) {
              warn(e instanceof Error ? e.message : "请重试");
            } finally {
              wait(false);
            }
          }}
        >
          <input required name="word" placeholder={zh ? "年度关键词" : "Keyword"} maxLength={24} />
          <input
            name="detail"
            placeholder={zh ? "关于它的问题（选填）" : "Question (optional)"}
            maxLength={80}
          />
          <button disabled={busy} className="px-text">
            {zh ? "公开到关键词墙" : "Post publicly"}
          </button>
          {err}
        </form>
      )}
      <div className="px-tags">
        {allWords(live.board?.entries).map((w) => (
          <button type="button" key={w.id} data-word={w.id} onClick={() => pick(w.id)}>
            {(w.achievement || w.souvenir) && <Keepsake name={w.id} />}
            {w.title[zh ? 0 : 1]}
          </button>
        ))}
      </div>
      {live.board?.entries
        .filter((r) => r.kind === "keyword" && r.mine)
        .map((row) => (
          <div className="ny-tools" key={row.id}>
            {row.body}
            <Controls zh={zh} live={live} row={row} />
          </div>
        ))}
    </>
  );
}
export function PixelCamp({ zh, live, host = false, inline = false, wrap = (room) => room }: Props) {
  const [recording, mic] = useState(false);
  const { mode } = useChannel();
  const listening = mode === "listening";
  const [obscured, hide] = useState(false);
  const currentName = useName();
  const lang = zh ? 0 : 1;
  const [panel, set] = useState<Panel>(null),
    [expanded, expand] = useState(false);
  const [id, pick] = useState("fire-0"),
    [branch, focus] = useState<number>();
  const [full, enlarge] = useState(false),
    [film, watch] = useState(1),
    [onlyChat, chatOnly] = useState(false);
  const [roasting, roast] = useState(false);
  const [auto, automatic] = useState(true),
    [used, consume] = useState<number[]>([]);
  const [sound, enable] = useState(false),
    [speech, speaking] = useState(false);
  const [issue, warn] = useState(""),
    [sending, wait] = useState(false),
    [draft, write] = useState("");
  const [retry, keep] = useState<Blob>(),
    [permission, allow] = useState(false);
  const [byline, sign] = useState<string>(),
    [target, select] = useState(""),
    [agreement, ask] = useState<"text" | "voice" | null>(null);
  const name = byline ?? currentName;
  const [publishing, publishingNow] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null),
    ambient = useRef<ReturnType<typeof makeFireSound> | undefined>(undefined);
  const root = useRef<HTMLDivElement>(null);
  const immersion = useImmersion(root);
  const reload = live.refresh,
    board = live.board,
    fire = board?.fire,
    onAir = board?.topic;
  const { ms, heat, sticks } = useHeat(fire);
  const own = useLog()
    .filter((v) => v.kind === "roast")
    .sort((a, b) => (b.recipe?.start ?? 0) - (a.recipe?.start ?? 0));
  const queue = (board?.entries ?? [])
    .filter((r) => r.visible && isMessage(r) && !used.includes(r.id))
    .slice()
    .reverse()
    .slice(0, 3);
  const colors = thread(own.length, auto ? [] : queue.map((v) => Math.abs(v.id)));
  const word = id.startsWith("word-")
    ? allWords(board?.entries).find((w) => w.id === id.slice(5))
    : undefined;
  const story = storyFor(id);
  const topic = story?.theme ?? (id.startsWith("fire-") ? Number(id.slice(5)) : 0);
  const opts = word?.prompts ?? story?.questions ?? rounds[topic].questions;
  const room = id + (branch === undefined ? "" : "-" + branch);
  const prompt =
    branch === undefined
      ? (word?.title ?? story?.title ?? topics[topic])[lang]
      : (opts[branch]?.[lang] ?? topics[topic][lang]);
  const hiding = panel === "film" && full;
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (new URLSearchParams(location.search).get("roast") === "1") roast(true);
      try {
        allow(sessionStorage.getItem("cmi:fire:public") === "yes");
      } catch {
        /* tab only */
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);
  const toPanel = (next: Panel) => {
    set(next);
    expand(false);
    enlarge(false);
  };
  function toggle(next: Panel) {
    if (next === "film" && panel !== "film")
      watch(
        Math.max(
          0,
          films.findIndex((f) => f.prompt === topic),
        ),
      );
    toPanel(panel === next ? null : next);
  }
  function choose(next: string) {
    const parts = next.split("-");
    pick(parts.slice(0, 2).join("-"));
    focus(parts[2] === undefined ? undefined : Number(parts[2]));
    select("");
    expand(false);
  }
  async function publish(next: string) {
    publishingNow(true);
    try {
      await call("/air", true, { topic: next });
      await live.refresh();
    } catch {
      warn(zh ? "话题同步失败，请重试" : "Could not sync topic");
    } finally {
      publishingNow(false);
    }
  }
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
      if (recording) return;
      if (full) enlarge(false);
      else if (panel) toPanel(null);
      else roast(false);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [panel, full, recording]);
  useEffect(() => {
    if (!board?.open) return;
    const flush = () => {
      if (!document.hidden) void sync();
    };
    const timer = setInterval(flush, 20000);
    const refresh = () => void reload();
    flush();
    window.addEventListener("online", flush);
    window.addEventListener("nye:roasted", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", flush);
      window.removeEventListener("nye:roasted", refresh);
    };
  }, [board?.open, reload]);
  useEffect(() => {
    const el = root.current!;
    const play = (e: Event) => {
      el.querySelectorAll("audio").forEach((a) => {
        if (a !== e.target) a.pause();
      });
      speaking(true);
    };
    const pause = () => speaking([...el.querySelectorAll("audio")].some((a) => !a.paused));
    el.addEventListener("play", play, true);
    el.addEventListener("pause", pause, true);
    const observer = new MutationObserver(pause);
    observer.observe(el, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      el.removeEventListener("play", play, true);
      el.removeEventListener("pause", pause, true);
    };
  }, []);
  useEffect(() => {
    if (recording || obscured) {
      root.current?.querySelectorAll("audio").forEach((a) => a.pause());
    }

    const adjust = () =>
      ambient.current?.level(
        obscured || recording || !sound || !heat || document.hidden
          ? 0
          : listening || speech || panel === "film"
            ? 0.18
            : 0.88,
      );
    adjust();
    document.addEventListener("visibilitychange", adjust);
    return () => document.removeEventListener("visibilitychange", adjust);
  }, [obscured, recording, sound, heat, listening, speech, panel]);
  useEffect(
    () => () => {
      ambient.current?.dispose();
      ambient.current = undefined;
    },
    [],
  );
  useEffect(() => {
    const stage = root.current?.closest<HTMLElement>(".ny-stage");
    if (!stage) return;
    const view = window.visualViewport;
    const resize = () => {
      const typing =
        stage.contains(document.activeElement) && document.activeElement?.matches("textarea,input");
      const small = typing && view && view.height < innerHeight * 0.83;
      stage.dataset.typing = small ? "true" : "false";
      stage.style.setProperty("--visible", small ? view.height + "px" : "");
      stage.style.setProperty("--offset", small ? view.offsetTop + "px" : "0px");
    };
    const observer =
      inline && typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(([entry]) => hide(!entry.isIntersecting))
        : undefined;
    observer?.observe(stage);
    view?.addEventListener("resize", resize);
    view?.addEventListener("scroll", resize);
    document.addEventListener("focusin", resize);
    document.addEventListener("focusout", resize);
    return () => {
      observer?.disconnect();
      view?.removeEventListener("resize", resize);
      view?.removeEventListener("scroll", resize);
      document.removeEventListener("focusin", resize);
      document.removeEventListener("focusout", resize);
      delete stage.dataset.typing;
      stage.style.removeProperty("--visible");
      stage.style.removeProperty("--offset");
    };
  }, [inline]);
  function audible() {
    if (sound) {
      enable(false);
      return;
    }
    try {
      const audio = (ambient.current ??= makeFireSound());
      void audio
        .resume()
        .then(() => {
          audio.pop();
          enable(true);
        })
        .catch(() => warn(zh ? "请允许网页播放声音" : "Audio blocked"));
    } catch {
      warn(zh ? "此浏览器不支持环境音" : "Audio unavailable");
    }
  }
  useEffect(() => {
    if (!issue) return;
    const timer = setTimeout(() => warn(""), 4800);
    return () => clearTimeout(timer);
  }, [issue]);
  async function send(file?: Blob, approved = permission) {
    if (sending || (!draft.trim() && !file) || (!file && retry)) return;
    if (!approved) {
      ask(file ? "voice" : "text");
      return;
    }
    wait(true);
    warn("");
    try {
      const result = await live.submit(
        {
          kind: file ? "voice" : "chat",
          author: name.trim(),
          body: file ? "" : draft.trim().replace(/\r\n?/g, "\n").replace(/\t/g, " "),
          detail: target || room,
        },
        file,
      );
      if (!file) write("");
      if (result.visible) area.current?.blur();
      keep(undefined);
      toPanel(null);
    } catch (e) {
      keep(file);
      warn(e instanceof Error ? e.message : "请重试");
    } finally {
      wait(false);
    }
  }
  const raw = ms === null ? null : Math.ceil(ms / 1000);
  const count =
    raw === null
      ? zh
        ? "暖场"
        : "Ready"
      : raw === 0
        ? zh
          ? "已熄灭"
          : "Out"
        : two(Math.floor(raw / 60)) + ":" + two(raw % 60);
  const titles = {
    topic: word?.title[lang] ?? rounds[topic].name[lang],
    log: zh ? "篝火记录" : "Fire log",
    words: zh ? "年度关键词" : "Yearbook",
    film: zh ? "放段视频" : "Watch a clip",
    name: zh ? "发言设置" : "Posting",
    sugar: zh ? "围炉糖盘" : "Fireside plate",
  };
  const links = [
    ["topic", ChatCircleDots, zh ? "话题" : "Topics"],
    ["log", Archive, zh ? "记录" : "History"],
    ["words", Star, zh ? "关键词" : "Words"],
    ["film", Video, zh ? "视频" : "Videos"],
  ] as const;
  const long = prompt.length > (zh ? 14 : 31);
  return (
    <>
      {wrap(
        <div
          className="px-room"
          ref={root}
          tabIndex={immersion.active ? -1 : undefined}
          onClick={
            immersion.active
              ? (e) => {
                  if (!(e.target as HTMLElement).closest("button")) immersion.controls();
                }
              : undefined
          }
          data-panel={panel ?? ""}
          data-full={hiding}
          data-topic={room}
          data-roast={roasting || immersion.active}
        >
          <div className="px-prompt">
            <small className="px-theme" title={zh ? "过去 · 当下 · 未来" : "Past · Present · Future"}>
              {zh ? "聊聊你的 2026 和 2027" : "Your 2026 and 2027"}
            </small>
            <h2 data-long={long} data-xl={prompt.length > (zh ? 26 : 55)} aria-live="polite">
              <button type="button" onClick={() => toggle("topic")}>
                <span key={room}>{prompt}</span>
              </button>
            </h2>
            <div className="px-links">
              <button onClick={() => (branch !== undefined ? focus(undefined) : toggle("topic"))}>
                <StarFour weight="fill" />
                {branch !== undefined
                  ? zh
                    ? "回到这一问"
                    : "Main question"
                  : panel === "topic"
                    ? zh
                      ? "收起"
                      : "Close"
                    : zh
                      ? "展开聊聊"
                      : "Explore"}
              </button>
              <button
                onClick={() => {
                  choose(drawStory(id));
                  toPanel(null);
                }}
              >
                <Shuffle />
                {zh ? "换个话题" : "Next topic"}
              </button>
              {host && board?.open ? (
                <button disabled={publishing || room === onAir} onClick={() => void publish(room)}>
                  {room === onAir ? "已同步" : "同步话题给线上"}
                </button>
              ) : onAir && onAir !== room ? (
                <button onClick={() => choose(onAir)}>{zh ? "跟上现场" : "Live"}</button>
              ) : null}
            </div>
          </div>
          <Hearth
            zh={zh}
            paused={obscured}
            heat={heat}
            sticks={sticks}
            sound={ambient}
            colors={colors}
            idle={immersion.active}
            roasting={roasting || immersion.active}
            threaded={!auto}
            done={(recipe) => {
              save(board?.open ?? true, recipe, getName());
              if (recipe.chat && recipe.result !== "back")
                consume((old) => [...old, ...queue.map((v) => v.id)]);
            }}
          />
          {immersion.bar(zh)}
          {panel !== "log" && (!immersion.active || immersion.comments) && <Sky live={live} zh={zh} />}
          <Plate zh={zh} board={board} own={own} active={panel === "sugar"} open={() => toggle("sugar")} />
          {!roasting && (
            <div className="px-heat">
              <Support zh={zh} live={live} compact />
              {fire && (
                <button onClick={() => toPanel("name")}>
                  {zh ? "添柴 " + fire.total + " 次" : fire.total + " sparks"}　·　{count}
                  <span
                    className="px-glow"
                    style={{ width: (ms === null ? 100 : Math.min(100, (ms / fireMaxMs) * 100)) + "%" }}
                  />
                </button>
              )}
            </div>
          )}
          <div className="px-rail">
            {links.map(([key, Icon, label]) => (
              <button key={key} type="button" aria-expanded={panel === key} onClick={() => toggle(key)}>
                <Icon />
                {label}
              </button>
            ))}
            <button
              type="button"
              className="px-immerse"
              disabled={recording}
              title={zh ? "完全沉浸模式" : "Immersive mode"}
              onClick={() => {
                toPanel(null);
                ask(null);
                immersion.enter();
              }}
            >
              <MoonStars />
              {zh ? "沉浸" : "Focus"}
            </button>
            <button
              type="button"
              title={zh ? "篝火声" : "Campfire sound"}
              aria-label={zh ? "篝火声" : "Campfire sound"}
              aria-pressed={sound}
              onClick={audible}
            >
              {sound ? <SpeakerHigh /> : <SpeakerSlash />}
            </button>
          </div>
          {panel && (
            <aside className={"px-drawer px-" + panel} aria-label={titles[panel]}>
              <header>
                {panel === "topic" ? (
                  <button onClick={() => expand(!expanded)} aria-expanded={expanded}>
                    {titles.topic}
                    <CaretDown />
                  </button>
                ) : (
                  <strong>{titles[panel]}</strong>
                )}
                {panel === "film" && (
                  <button aria-label={zh ? "放大或缩小" : "Resize"} onClick={() => enlarge(!full)}>
                    {full ? <ArrowsInSimple /> : <ArrowsOutSimple />}
                  </button>
                )}
                <button aria-label={zh ? "收起面板" : "Close panel"} onClick={() => toPanel(null)}>
                  <X />
                </button>
              </header>
              {panel === "topic" &&
                (expanded ? (
                  <div className="px-options">
                    {rounds.map((r, i) => (
                      <button
                        key={i}
                        data-main={!!r.star}
                        aria-pressed={id === "fire-" + i}
                        onClick={() => choose("fire-" + i)}
                      >
                        {r.name[lang]}
                      </button>
                    ))}
                  </div>
                ) : (
                  <>
                    {word && <p>{word.lead[lang]}</p>}
                    <div className="px-options">
                      {opts.map((question, j) => (
                        <button
                          key={j}
                          aria-pressed={branch === j}
                          onClick={() => {
                            focus(branch === j ? undefined : j);
                            select("");
                            toPanel(null);
                          }}
                        >
                          {question[lang]}
                        </button>
                      ))}
                    </div>
                    {!word && !story && (
                      <details>
                        <summary>{zh ? "引子" : "Context"}</summary>
                        {rounds[topic].lead[lang]}
                      </details>
                    )}
                  </>
                ))}
              {panel === "log" && (
                <>
                  <div className="px-options px-pair">
                    <button aria-pressed={!onlyChat} onClick={() => chatOnly(false)}>
                      {zh ? "全部" : "All"}
                    </button>
                    <button aria-pressed={onlyChat} onClick={() => chatOnly(true)}>
                      {zh ? "弹幕与语音" : "Chat & voice"}
                    </button>
                  </div>
                  {onlyChat ? (
                    <History live={live} zh={zh} sent={0} />
                  ) : (
                    <FireLog live={live} zh={zh} display={host} />
                  )}
                </>
              )}
              {panel === "words" && (
                <KeywordShelf
                  zh={zh}
                  live={live}
                  pick={(v) => {
                    choose("word-" + v);
                    toPanel("topic");
                    if (host && board?.open) void publish("word-" + v);
                  }}
                />
              )}
              {panel === "film" && (
                <>
                  <select aria-label="选择影片" value={film} onChange={(e) => watch(Number(e.target.value))}>
                    {films.map((v, i) => (
                      <option key={v.id} value={i}>
                        {zh ? v.title : v.en}
                      </option>
                    ))}
                  </select>
                  <FilmPlayer index={film} zh={zh} close={() => toPanel(null)} />
                </>
              )}
              {panel === "sugar" && (
                <>
                  <SugarTray
                    board={board}
                    own={own}
                    zh={zh}
                    log={() => {
                      chatOnly(false);
                      toPanel("log");
                    }}
                  />
                  <div className="px-options px-pair">
                    <button
                      aria-pressed={auto}
                      onClick={() => {
                        automatic(true);
                        toPanel(null);
                      }}
                    >
                      {zh ? "自动穿串" : "Auto"}
                    </button>
                    <button
                      aria-pressed={!auto}
                      onClick={() => {
                        automatic(false);
                        toPanel(null);
                      }}
                    >
                      {zh ? "弹幕串糖" : "Chat candy"}
                    </button>
                  </div>
                </>
              )}
              {panel === "name" && (
                <div className="px-form">
                  <p>{zh ? "每条留言或语音都会给篝火添柴。" : "Each post feeds the fire."}</p>
                  <input
                    aria-label="署名"
                    value={name}
                    onChange={(e) => sign(e.target.value)}
                    maxLength={24}
                    placeholder={zh ? "匿名（可填昵称）" : "Name (optional)"}
                  />
                  <select aria-label="参与环节" value={target} onChange={(e) => select(e.target.value)}>
                    <option value="">{zh ? "跟随当前问题" : "Current topic"}</option>
                    {rooms.map((r) => (
                      <option key={r[0]} value={r[0]}>
                        {r[lang + 1]}
                      </option>
                    ))}
                    {rounds.map((r, i) => (
                      <option key={i} value={"fire-" + i}>
                        {r.name[lang]}
                      </option>
                    ))}
                    {allWords(board?.entries).map((w) => (
                      <option key={w.id} value={"word-" + w.id}>
                        {w.title[lang]}
                      </option>
                    ))}
                  </select>
                  {
                    <label>
                      <input
                        type="checkbox"
                        checked={permission}
                        onChange={(e) => {
                          allow(e.target.checked);
                          try {
                            sessionStorage.setItem("cmi:fire:public", e.target.checked ? "yes" : "no");
                          } catch {
                            /* ephemeral */
                          }
                        }}
                      />
                      {zh ? "同意公开文字、语音和昵称" : "Share text, voice and name publicly"}
                    </label>
                  }
                  <button
                    className="px-text"
                    onClick={() => {
                      setName(name);
                      toPanel(null);
                      area.current?.focus();
                    }}
                  >
                    <Check />
                    {zh ? "去留言" : "Write"}
                  </button>
                  <button className="px-text" onClick={() => toPanel("sugar")}>
                    <SweetStick />
                    {zh ? "穿串方式与记录" : "Skewers & stats"}
                  </button>
                </div>
              )}
            </aside>
          )}
          <div className="px-composer" data-recording={recording}>
            <button
              className="px-sweet"
              aria-label={zh ? "烤棉花糖" : "Roast marshmallows"}
              aria-pressed={roasting}
              onClick={() => {
                roast(!roasting);
                if (panel === "sugar") toPanel(null);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                toggle("sugar");
              }}
            >
              <SweetStick />
            </button>
            <button
              type="button"
              className="px-fuel"
              aria-label={zh ? "添柴" : "Add wood"}
              aria-expanded={panel === "name"}
              onClick={() => toggle("name")}
            >
              <Fire weight="fill" />
              <span>{zh ? "添柴" : "Add wood"}</span>
            </button>
            <div className="px-input">
              <textarea
                ref={area}
                disabled={sending || recording || !board?.open}
                rows={1}
                enterKeyHint="enter"
                maxLength={500}
                aria-label={zh ? "发弹幕" : "Send message"}
                placeholder={
                  !board?.open
                    ? live.sync === "error"
                      ? "连接中…"
                      : board
                        ? "只可回看"
                        : "…"
                    : zh
                      ? "发条弹幕…"
                      : "Message…"
                }
                value={draft}
                onChange={(e) => write(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    (e.ctrlKey || e.metaKey) &&
                    !e.nativeEvent.isComposing &&
                    e.keyCode !== 229
                  ) {
                    e.preventDefault();
                    void send();
                  }
                }}
              />
              <button
                type="button"
                aria-label={zh ? "发送" : "Send"}
                disabled={!!retry || !draft.trim() || sending || recording}
                onClick={() => void send()}
              >
                <PaperPlaneTilt weight="fill" />
              </button>
            </div>
            {permission ? (
              <Recorder
                inline
                send
                zh={zh}
                receive={(file) => void send(file)}
                disabled={!board?.open || sending || !!retry}
                onBusy={mic}
              />
            ) : (
              <button className="px-permit" disabled={!board?.open} onClick={() => ask("voice")}>
                <Microphone />
                {zh ? "按住说话" : "Hold to talk"}
              </button>
            )}
            {agreement && (
              <div className="px-notice">
                <span>
                  {zh ? "文字、语音和昵称将在公屏展示。" : "Your text, voice and name will be public."}
                </span>
                <button
                  onClick={() => {
                    allow(true);
                    try {
                      sessionStorage.setItem("cmi:fire:public", "yes");
                    } catch {
                      /* private mode */
                    }
                    if (agreement === "text") void send(undefined, true);
                    ask(null);
                  }}
                >
                  {agreement === "text"
                    ? zh
                      ? "同意并发送"
                      : "Agree & send"
                    : zh
                      ? "同意，继续按住说话"
                      : "Allow voice"}
                </button>
                <button onClick={() => ask(null)} aria-label="取消">
                  <X />
                </button>
              </div>
            )}
            {retry && (
              <div className="px-notice">
                <Clip file={retry} />
                <button onClick={() => void send(retry)}>
                  <ArrowCounterClockwise />
                  {zh ? "重试" : "Retry"}
                </button>
                <button aria-label="删除录音" onClick={() => keep(undefined)}>
                  <Trash />
                </button>
              </div>
            )}
            {issue && !retry && (
              <button role="status" className="px-notice" onClick={() => warn("")}>
                {issue}
              </button>
            )}
          </div>
        </div>,
      )}
      {inline && (
        <div className="ny-width ny-section" id="words">
          <KeywordWall
            live={live}
            zh={zh}
            pick={(word) => {
              choose("word-" + word);
              toPanel("topic");
              document.getElementById("fire")?.scrollIntoView({ block: "start" });
            }}
          />
        </div>
      )}
    </>
  );
}
