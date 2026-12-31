import { useEffect, useState, useRef, type ChangeEvent } from "react";
import { call, type LiveBoard } from "./board";
import { pictureUrl, voiceUrl, type FireItem, type Entry } from "./live-model";
import { fileUrl } from "./collections";
import { asFireItem, type Chat } from "./room";
import { absolute, promptLabel } from "./participation-log";
import { downloadFile } from "./letters";
import { Controls } from "./Participation";
import { messages } from "./Messages";
import { cueSheet, radioStart, stamp, validLine, type Cue, type Line, type Mark } from "./timeline";

type Part = { file: File; start: number; duration: number };
const fileStart = (t: number) => absolute(t).replace(" ", "T");
const when = (s: string) => Date.parse(s + "+07:00");
const cache = "nye-26:radio-start";
function duration(file: File) {
  return new Promise<number>((resolve, reject) => {
    const a = new Audio(),
      src = URL.createObjectURL(file);
    const timer = setTimeout(() => end(false), 15000);
    function end(ok: boolean) {
      clearTimeout(timer);
      URL.revokeObjectURL(src);
      if (ok && Number.isFinite(a.duration) && a.duration > 0) resolve(Math.round(1000 * a.duration));
      else reject(Error(file.name));
    }
    a.onloadedmetadata = () => end(true);
    a.onerror = () => end(false);
    a.preload = "metadata";
    a.src = src;
  });
}
async function peaks(file: File) {
  // Avoid creating a decoded multi-hour buffer. Long tapes still have timecoded playback.
  if (file.size > 64 * 1024 * 1024) return [];
  const sound = await new OfflineAudioContext(1, 1, 8000).decodeAudioData(await file.arrayBuffer());
  const data = sound.getChannelData(0);
  const bins = Array.from({ length: 180 }, () => 0);
  for (let k = 0; k < data.length; k += 5) {
    const pos = Math.floor((k * 180) / data.length);
    bins[pos] = Math.max(bins[pos], Math.abs(data[k]));
  }
  return bins;
}
async function pages<T extends { id: number }>(endpoint: string, onCount?: (count: number) => void) {
  const entries: T[] = [];
  let before = 0;
  for (;;) {
    const page = await call<{ entries: T[]; more: boolean; hearts?: number }>(
      endpoint + (before ? "?before=" + before : ""),
      false,
    );
    if (!before && page.hearts !== undefined) onCount?.(page.hearts);
    entries.push(...page.entries);
    if (!page.more || !page.entries.length) return entries;
    before = page.entries[page.entries.length - 1].id;
  }
}

// Export in the host's browser. Media stays behind the usual visibility checks.
function ExportNight({ live }: { live: LiveBoard }) {
  const [busy, wait] = useState(false),
    [status, say] = useState("");
  async function save() {
    wait(true);
    say("");
    try {
      let hearts = 0;
      const [stream, chat, { markers }] = await Promise.all([
        pages<FireItem>("/stream"),
        pages<Chat>("/chat", (value) => {
          hearts = value;
        }),
        call<{ markers: Mark[] }>("/markers", true),
      ]);
      const entries = [...stream, ...chat.map(asFireItem)].sort((a, b) => a.at - b.at || a.id - b.id);
      const events = entries.map((r) => {
        const media = r.ref
          ? r.kind === "voice"
            ? voiceUrl(r.ref)
            : r.kind === "photo"
              ? pictureUrl(r.ref)
              : r.kind === "memory" || r.kind === "logo"
                ? fileUrl(r.ref)
                : undefined
          : undefined;
        const item =
          r.kind === "grocery"
            ? live.snapshot?.entries.find((i) => i.kind === "grocery" && i.id === r.ref)
            : undefined;
        return {
          id: r.id,
          kind: r.kind,
          at: r.at,
          localTime: absolute(r.at),
          takenAt: r.taken_at || undefined,
          roast: r.recipe,
          author: r.author,
          body: r.body,
          detail: r.detail,
          topic:
            r.kind === "chat" || r.kind === "voice"
              ? promptLabel(r.detail, true, live.snapshot?.entries)
              : undefined,
          media: media ? new URL(media, location.origin).href : undefined,
          bought: item?.bought,
          priceSatang: item?.price,
        };
      });
      const data = {
        zone: "Asia/Bangkok",
        timeUnit: "ms",
        hearts,
        exportedAt: Date.now(),
        events,
        markers,
      };
      downloadFile(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
        "CMI-2026-public-timeline.json",
      );
      say("已导出 " + events.length + " 条公开动态和 " + markers.length + " 个话题标记。");
    } catch {
      say("没有读完全部记录，请稍后重试。");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <button type="button" className="ny-link" disabled={busy || !live.snapshot} onClick={save}>
        {busy ? "正在整理…" : "导出全场公开记录 JSON"}
      </button>
      {status && <span role="status">{status}</span>}
    </>
  );
}

export function RadioTimeline({ live }: { live: LiveBoard }) {
  const [opened, toggle] = useState(false);
  return (
    <div className="ny-timeline">
      <div className="ny-tools">
        <button type="button" className="ny-action" aria-expanded={opened} onClick={() => toggle(!opened)}>
          {opened ? "收起录播对照" : "电台录播 · 弹幕时间轴"}
        </button>
        <ExportNight live={live} />
      </div>
      {opened && <Review live={live} />}
    </div>
  );
}
function Review({ live }: { live: LiveBoard }) {
  const [messagesList, store] = useState<Entry[]>([]),
    [marks, remember] = useState<Mark[]>([]),
    [lines, caption] = useState<Line[]>([]);
  const [start, set] = useState(() => {
    try {
      return localStorage.getItem(cache) || "";
    } catch {
      return "";
    }
  });
  const [channel, read] = useState(0),
    [wall, stampWall] = useState(false),
    [delay, tune] = useState(0);
  const [notice, say] = useState(""),
    [stale, warn] = useState(false),
    [reading, wait] = useState(false);
  const [parts, put] = useState<Part[]>([]),
    [part, pick] = useState(0),
    [position, locate] = useState(0),
    [energy, plot] = useState<number[]>([]);
  const [filter, query] = useState(""),
    [play, mix] = useState(false);
  const player = useRef<HTMLAudioElement>(null),
    voice = useRef<HTMLAudioElement>(null),
    target = useRef(0),
    resume = useRef(false),
    previous = useRef(-1);
  const current = parts[part],
    base = when(start),
    hasStart = Number.isFinite(base);
  const cues = cueSheet(
    [...new Map([...messagesList, ...live.room.entries].map((row) => [row.id, row])).values()],
    marks,
    hasStart ? base : 0,
    Math.round(delay * 1000),
    live.board?.entries || [],
    wall,
  );
  const recent = cues.filter((x) => x.offsetMs <= position && x.offsetMs >= position - 8000).slice(-3);
  const line = lines.find((x) => x.start * 1000 <= position && x.end * 1000 >= position);
  const found = cues.filter((c) =>
    (c.topic + c.body + c.name).toLowerCase().includes(filter.trim().toLowerCase()),
  );
  useEffect(() => {
    let active = true;
    let revision = 0;
    const withdrawn = new Set<number>();
    const withdraw = (event: Event) => {
      withdrawn.add((event as CustomEvent<number>).detail);
      store((rows) => rows.filter((row) => !withdrawn.has(row.id)));
    };
    async function update() {
      try {
        const id = ++revision;
        const [data, m, chat] = await Promise.all([
          messages(Infinity),
          call<{ markers: Mark[] }>("/markers", true),
          pages<Chat>("/chat"),
        ]);
        if (active && id === revision) {
          store([...data.entries, ...chat].filter((row) => !withdrawn.has(row.id)));
          remember(m.markers);
          warn(false);
        }
      } catch {
        if (active) warn(true);
      }
    }
    window.addEventListener("nye:voice", update);
    window.addEventListener("nye:air", update);
    window.addEventListener("nye:withdraw", withdraw);
    void update();
    return () => {
      active = false;
      window.removeEventListener("nye:voice", update);
      window.removeEventListener("nye:air", update);
      window.removeEventListener("nye:withdraw", withdraw);
    };
  }, [live.room.epoch]);
  useEffect(() => {
    let active = true;
    async function listen() {
      try {
        const resp = await fetch("/radio/now", { cache: "no-store" });
        if (!resp.ok) throw Error();
        const channels = (await resp.json()) as { key: string; state: string; started: number }[];
        const show = channels.find((c) => c.key === "talk" && ["live", "interrupted"].includes(c.state));
        if (active) read(radioStart(show?.started));
      } catch {
        if (active) read(0);
      }
    }
    void listen();
    const timer = window.setInterval(listen, 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    if (!current) return;
    const a = player.current!,
      url = URL.createObjectURL(current.file);
    let active = true;
    a.onloadedmetadata = () => {
      a.currentTime = target.current / 1000;
      previous.current = -1;
      if (resume.current) void a.play().catch(() => say("请点播放继续。"));
      resume.current = false;
    };
    a.src = url;
    if (current.duration <= 1200000)
      void peaks(current.file)
        .then((data) => {
          if (active) plot(data);
        })
        .catch(() => {
          if (active) plot([]);
        });
    return () => {
      active = false;
      a.pause();
      a.onloadedmetadata = null;
      URL.revokeObjectURL(url);
    };
  }, [current]);
  function applyTime(s: string) {
    set(s);
    try {
      if (s && Number.isFinite(when(s))) localStorage.setItem(cache, s);
      else localStorage.removeItem(cache);
    } catch {
      /* One session only. */
    }
  }
  async function load(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    wait(true);
    say("");
    try {
      const tracks = files
        .filter((f) => /\.(wav|m4a|mp3|mp4|webm|aac)$/i.test(f.name))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      const next: Part[] = [];
      let offset = 0;
      for (const f of tracks) {
        const len = await duration(f);
        next.push({ file: f, start: offset, duration: len });
        offset += len;
      }
      let origin = 0,
        transcript: Line[] | undefined;
      for (const f of files.filter((f) => /\.json$/i.test(f.name))) {
        if (f.size > 40 * 1024 * 1024) throw Error();
        const meta = JSON.parse(await f.text());
        origin = radioStart(meta.started, Array.isArray(meta.chunks)) || origin;
        if (Array.isArray(meta.segments)) transcript = meta.segments.filter(validLine);
      }
      if (next.length) {
        player.current?.pause();
        voice.current?.pause();
        target.current = 0;
        resume.current = false;
        previous.current = -1;
        pick(0);
        locate(0);
        plot([]);
        put(next);
        caption([]);
      }
      if (transcript) caption(transcript);
      if (origin) applyTime(fileStart(origin));
      say(
        [
          next.length ? next.length + " 段录音" : "",
          origin ? "已读取开始时间" : "",
          transcript ? transcript.length + " 段转写" : "",
          next.length && !origin ? "请核对录音起点，尤其是单独导入中间分段时。" : "",
        ]
          .filter(Boolean)
          .join(" · ") || "未识别到录音或时间信息。",
      );
    } catch {
      say("读取失败，请选择浏览器可播放的原录音和对应的节目资料。");
    } finally {
      wait(false);
    }
  }
  function jump(ms: number) {
    const i = parts.findIndex((x) => ms >= x.start && ms < x.start + x.duration);
    if (i < 0) {
      say("这条记录在当前音频范围以外。");
      return;
    }
    const a = player.current!;
    previous.current = -1;
    target.current = ms - parts[i].start;
    voice.current?.pause();
    locate(ms);
    if (i !== part) {
      resume.current = !a.paused;
      plot([]);
      pick(i);
    } else a.currentTime = target.current / 1000;
  }
  function tick() {
    const a = player.current;
    if (!current || !a) return;
    const ms = current.start + Math.round(a.currentTime * 1000);
    if (
      play &&
      hasStart &&
      previous.current >= 0 &&
      ms - previous.current < 1200 &&
      !a.paused &&
      !a.seeking
    ) {
      const clip = cues.find((c) => c.kind === "voice" && c.offsetMs > previous.current && c.offsetMs <= ms);
      if (clip && voice.current?.paused) {
        voice.current.src = voiceUrl(clip.id!, true);
        void voice.current.play().catch(() => say("浏览器未自动播放语音，请点对应的语音试听。"));
      }
    }
    previous.current = ms;
    locate(ms);
  }
  function exportCues() {
    const data = {
      zone: "Asia/Bangkok",
      timeUnit: "ms",
      recordingStart: hasStart ? base : null,
      delayMs: Math.round(delay * 1000),
      align: wall ? "published" : "received",
      events: cues.map((c) => ({
        ...c,
        offsetMs: hasStart ? c.offsetMs : null,
        utc: new Date(c.at).toISOString(),
        voice: c.kind === "voice" ? voiceUrl(c.id!) : undefined,
      })),
    };
    downloadFile(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      "CMI-2026-cues.json",
    );
  }
  function label(c: Cue) {
    return c.kind === "marker"
      ? "✦ " + c.topic
      : (c.name || "匿名") + "　" + (c.kind === "voice" ? "◖ 语音 " : "") + c.body;
  }
  return (
    <section>
      <h2>赛博篝火 · 录播对照</h2>
      <p>
        仅管理员可见。电脑导播选 review.wav 和 session.json，原生版选同一场全部顺序录音和 take.json。可附带
        index.json 或 review.json 原始转写。录音和转写只在这台设备分析。
      </p>
      <div className="ny-tools">
        <input
          type="file"
          aria-label="导入本地录播"
          multiple
          accept="audio/*,.json,.m4a,.wav"
          onChange={load}
          disabled={reading}
        />
        <button className="ny-link" disabled={!channel} onClick={() => applyTime(fileStart(channel))}>
          {channel ? "采用「院子」开播时间 " + absolute(channel).slice(11) : "院子未开播或暂不可读"}
        </button>
      </div>
      <div className="ny-tools">
        <label>
          录音起点 · 清迈时间
          <input
            aria-label="录音起点"
            type="datetime-local"
            step=".001"
            value={start}
            onChange={(e) => applyTime(e.target.value)}
          />
        </label>
        <label>
          对齐
          <select value={wall ? "wall" : "sent"} onChange={(e) => stampWall(e.target.value === "wall")}>
            <option value="sent">收到时间</option>
            <option value="wall">公开时间</option>
          </select>
        </label>
        <label>
          减去收听延迟（秒）
          <input type="number" step=".1" value={delay} onChange={(e) => tune(Number(e.target.value) || 0)} />
        </label>
      </div>
      <p role="status">
        {reading ? "正在读取…" : notice} {stale ? "刷新失败，正在重试。" : ""}
      </p>
      <div hidden={!current} className="ny-replay">
        <div className="ny-wave" aria-hidden>
          {energy.map((p, i) => (
            <i
              key={i}
              style={{
                height: Math.max(3, p * 100) + "%",
                opacity:
                  current && position - current.start > (current.duration * i) / energy.length ? 1 : 0.35,
              }}
            />
          ))}
        </div>
        <audio
          controls
          ref={player}
          onTimeUpdate={tick}
          onSeeking={() => {
            previous.current = -1;
            voice.current?.pause();
          }}
          onPause={() => voice.current?.pause()}
          onEnded={() => {
            if (part + 1 < parts.length) {
              plot([]);
              resume.current = true;
              target.current = 0;
              pick(part + 1);
            }
          }}
        />
        <span>
          　{stamp(position)}　{current?.file.name}
        </span>
        <p>{line?.text}</p>
        {hasStart && recent.map((c) => <p key={c.kind + "-" + (c.id || c.at)}>{label(c)}</p>)}
        <label>
          <input
            type="checkbox"
            checked={play}
            onChange={(e) => {
              mix(e.target.checked);
              if (!e.target.checked) voice.current?.pause();
            }}
          />{" "}
          同步试听已公开语音（重叠时只播第一段）
        </label>
        <audio ref={voice} controls hidden={!play} />
      </div>
      <div className="ny-tools">
        <strong>
          共 {messagesList.length} 条发言 · {marks.length} 个话题标记
        </strong>
        <input
          type="search"
          value={filter}
          placeholder="搜关键词、署名或弹幕"
          onChange={(e) => query(e.target.value)}
        />
        <button className="ny-action" onClick={exportCues} disabled={stale || !cues.length}>
          导出全部时间标记 JSON
        </button>
      </div>
      <div className="ny-cues">
        {found.map((c, i) => {
          const row = messagesList.find((r) => r.id === c.id);
          return (
            <article
              key={c.kind + "-" + (c.id || c.at) + "-" + i}
              data-active={hasStart && recent.includes(c)}
            >
              <button type="button" onClick={() => jump(c.offsetMs)} disabled={!current || !hasStart}>
                {hasStart ? stamp(c.offsetMs) : "未对齐"}　{label(c)}
              </button>
              <small>
                收到 {absolute(c.at)} · 公开 {c.wall ? absolute(c.wall) : "—"}　{c.topic}
              </small>
              {c.kind === "voice" && <audio controls preload="none" src={voiceUrl(c.id!, true)} />}
              {row && <Controls row={row} live={live} zh />}
            </article>
          );
        })}
      </div>
    </section>
  );
}
