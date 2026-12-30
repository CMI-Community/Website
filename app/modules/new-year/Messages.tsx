import { useEffect, useRef, useState, type CSSProperties } from "react";
import { PaperPlaneTilt, Microphone, Play, Pause } from "@phosphor-icons/react/ssr";
import { Badge, actionText } from "./FireLog";
import { tint } from "./sugar";
import { call, type LiveBoard } from "./board";
import { topics, followUps, voiceUrl, type Entry, type FireItem } from "./live-model";
import { allWords } from "./words";
import { absolute, getName, isMessage, promptLabel, rooms } from "./participation-log";
import { Modal, Controls } from "./Participation";
import { Recorder, Clip } from "./Recorder";
type Props = { zh: boolean; live: LiveBoard };

// Keep the latest cards in the sky until a newer contribution replaces them.
// Long posts turn a few complete lines at a time, even on an unattended TV.
function FloatingNote({ row, zh, lane }: { row: FireItem; zh: boolean; lane: number }) {
  const [playing, play] = useState(false),
    [failed, fail] = useState(false);
  const player = useRef<HTMLAudioElement>(null);
  const lines = useRef<HTMLSpanElement>(null);
  const voice = row.kind === "voice" && !!row.ref;
  const label = actionText(row, zh);
  const title = label + (row.body ? " · " + row.body : "");
  useEffect(() => {
    const el = lines.current;
    if (!el || !row.body) return;
    const next = () => {
      if (document.hidden || el.clientHeight === 0 || el.scrollHeight <= el.clientHeight + 1) return;
      const height = parseFloat(getComputedStyle(el).lineHeight);
      const step = Math.max(1, Math.floor((el.clientHeight + 1) / height)) * height;
      el.scrollTop = el.scrollTop + el.clientHeight + 1 >= el.scrollHeight ? 0 : el.scrollTop + step;
    };
    const t = window.setInterval(next, 6800);
    return () => clearInterval(t);
  }, [row.body]);
  async function listen() {
    const audio = player.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    fail(false);
    for (const other of audio.closest(".ny-sparks")?.querySelectorAll("audio") ?? []) {
      if (other !== audio) (other as HTMLAudioElement).pause();
    }
    try {
      await audio.play();
    } catch {
      fail(true);
    }
  }
  const contents = (
    <>
      <Badge row={row} />
      <span className="ny-speech" ref={lines}>
        <strong>{label}</strong>
        {row.body && <>　{row.body}</>}
        {failed && (zh ? " · 点击重试" : " · Retry")}
      </span>
    </>
  );
  return (
    <div
      className={"ny-spark ny-lane-" + lane}
      data-kind={row.kind}
      data-playing={playing}
      style={
        {
          color: tint(row.ref ?? row.id),
          "--drift": ((row.id * 47) % 17) - 8 + "px",
          "--spin": row.id % 2 ? 1 : -1,
        } as CSSProperties
      }
    >
      {voice ? (
        <>
          <button
            type="button"
            className="ny-voice-note"
            aria-label={(playing ? (zh ? "暂停 " : "Pause ") : zh ? "播放 " : "Play ") + title}
            onClick={listen}
          >
            {contents}
            {playing ? <Pause weight="fill" /> : <Play weight="fill" />}
          </button>
          <audio
            ref={player}
            src={voiceUrl(row.ref!)}
            preload="none"
            onPlay={() => play(true)}
            onPause={() => play(false)}
            onEnded={() => play(false)}
            onError={() => fail(true)}
          />
        </>
      ) : (
        contents
      )}
    </div>
  );
}
export function Sparks({ zh, live, compact = false }: Props & { compact?: boolean }) {
  const fire = live.board?.fire;
  const rows =
    fire?.recent ??
    (live.board?.entries ?? [])
      .filter((r) => r.visible && isMessage(r))
      .map((r) => ({ ...r, ref: r.id, at: r.created_ms }));
  const list = rows.slice(0, 3).reverse();
  const sky = useRef<HTMLDivElement>(null);
  const order = list.map((row) => row.id).join(",");
  useEffect(() => {
    const el = sky.current;
    if (!el || compact) return;
    // Keep as many complete cards as fit. Never let an older card cover the question.
    function fit() {
      if (!el) return;
      const cards = [...el.querySelectorAll<HTMLElement>(".ny-spark")].reverse();
      let used = 0;
      const gap = parseFloat(getComputedStyle(el).rowGap) || 0;
      for (const [i, card] of cards.entries()) {
        used += card.offsetHeight + (i ? gap : 0);
        const hide = i > 0 && used > el.clientHeight + 1;
        card.style.visibility = hide ? "hidden" : "";
        card.inert = hide;
      }
    }
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    for (const item of el.children) observer.observe(item);
    fit();
    return () => observer.disconnect();
  }, [order, compact]);
  if (compact)
    return (
      <div className="ny-sparks" aria-hidden>
        {list.map((row, i) => (
          <button
            type="button"
            disabled
            className={"ny-spark ny-lane-" + i}
            style={{ color: tint(row.ref ?? row.id) }}
            key={row.id}
          >
            <i />
            <span>
              {actionText(row, zh)} {row.body}
            </span>
          </button>
        ))}
      </div>
    );
  return (
    <div className="ny-sparks ny-floating" ref={sky} aria-live="polite" aria-relevant="additions">
      {list.map((row, i) => (
        <FloatingNote row={row} zh={zh} key={row.id} lane={list.length - 1 - i} />
      ))}
    </div>
  );
}
type Page = { entries: Entry[]; more: boolean };
export async function messages(pages: number) {
  const entries: Entry[] = [];
  let more = true;
  for (let i = 0; i < pages && more; i++) {
    const before = entries.at(-1)?.id;
    const page = await call<Page>("/history" + (before ? "?before=" + before : ""), false);
    entries.push(...page.entries);
    more = page.more && page.entries.length > 0;
  }
  return { entries, more };
}
export function History({ zh, live, sent }: Props & { sent: number }) {
  const panel = useRef<HTMLDivElement>(null);
  const [pages, load] = useState(0),
    [older, store] = useState<Page>();
  const [error, fail] = useState(false),
    [pinned, back] = useState(true),
    [loading, busy] = useState(false);
  const lastHeight = useRef(0),
    bottom = useRef(true);
  const fresh = live.board?.entries.filter((r) => r.visible && isMessage(r)) || [];
  const rows = [...new Map([...(older?.entries || []), ...fresh].map((r) => [r.id, r])).values()].sort(
    (a, b) => a.created_ms - b.created_ms || a.id - b.id,
  );
  useEffect(() => {
    if (!pages) return;
    let on = true;
    void messages(pages)
      .then((result) => {
        if (on) {
          fail(false);
          store(result);
        }
      })
      .catch(() => {
        if (on) fail(true);
      })
      .finally(() => {
        if (on) busy(false);
      });
    return () => {
      on = false;
    };
  }, [live.snapshot, pages]);
  useEffect(() => {
    const el = panel.current!;
    if (lastHeight.current && older) {
      el.scrollTop += el.scrollHeight - lastHeight.current;
      lastHeight.current = 0;
    } else if (bottom.current) el.scrollTop = el.scrollHeight;
  }, [older, live.board]);
  const delivered = sent !== 0 && rows.some((row) => row.id === sent);
  useEffect(() => {
    if (!delivered) return;
    const el = panel.current!;
    lastHeight.current = 0;
    bottom.current = true;
    const show = () => {
      const row = el.querySelector<HTMLElement>('[data-sent="true"]');
      if (!row) return;
      el.scrollTop = el.scrollHeight;
      row.focus({ preventScroll: true });
      row.scrollIntoView({ block: "nearest", behavior: "instant" });
    };
    const id = window.requestAnimationFrame(show);
    return () => cancelAnimationFrame(id);
  }, [sent, delivered]);
  return (
    <div className="ny-history">
      <div
        className="ny-stream"
        tabIndex={0}
        ref={panel}
        onScroll={(e) => {
          const el = e.currentTarget;
          bottom.current = el.scrollHeight - el.clientHeight - el.scrollTop < 36;
          back(bottom.current);
        }}
      >
        {(live.room.more || (older?.more ?? fresh.filter((r) => r.kind === "voice").length >= 60)) && (
          <button
            type="button"
            className="ny-earlier"
            disabled={loading}
            onClick={() => {
              lastHeight.current = panel.current!.scrollHeight;
              busy(true);
              if (live.room.more)
                void live.room
                  .earlier()
                  .catch(() => fail(true))
                  .finally(() => busy(false));
              if (older?.more ?? fresh.filter((r) => r.kind === "voice").length >= 60) load((n) => n + 1);
            }}
          >
            {zh ? "查看更早消息" : "Earlier messages"}
          </button>
        )}
        {error && <p>{zh ? "暂时无法加载历史，正在重试。" : "Retrying history…"}</p>}
        {!rows.length && (
          <p>{zh ? "还没有人发言。你在哪里，和谁一起跨年？" : "Where are you celebrating tonight?"}</p>
        )}
        {rows.map((r) => (
          <article key={r.id} data-sent={r.id === sent} tabIndex={-1}>
            <div>
              <strong>{r.author || (zh ? "匿名" : "Anonymous")}</strong>{" "}
              <time dateTime={new Date(r.created_ms).toISOString()} title={absolute(r.created_ms) + " UTC+7"}>
                {absolute(r.created_ms).slice(5, 19)}
              </time>
            </div>
            <small>{promptLabel(r.detail, zh, live.board?.entries)}</small>
            {r.body && <p>{r.body}</p>}
            {r.kind === "voice" && <audio controls preload="none" src={voiceUrl(r.id, live.admin)} />}
            <Controls row={r} live={live} zh={zh} />
          </article>
        ))}
      </div>
      {!pinned && (
        <button
          type="button"
          className="ny-newest"
          onClick={() => {
            const el = panel.current!;
            el.scrollTop = el.scrollHeight;
            bottom.current = true;
            back(true);
          }}
        >
          {zh ? "回到最新 ↓" : "Jump to latest ↓"}
        </button>
      )}
    </div>
  );
}
export function Conversation({
  live,
  zh,
  room,
  close,
  readOnly = false,
}: { room: string; close: () => void; readOnly?: boolean } & Props) {
  const [topic, select] = useState(room),
    [name, sign] = useState(getName);
  const [text, write] = useState(""),
    [consent, allow] = useState(false),
    [recording, mic] = useState(false);
  const [failed, keep] = useState<Blob>(),
    [status, show] = useState(""),
    [busy, wait] = useState(false);
  const [sent, animate] = useState(0);
  const active = live.board?.open && !busy;
  const options = topics.flatMap((_, i) => [
    "fire-" + i,
    ...followUps[i].map((_, j) => "fire-" + i + "-" + j),
  ]);
  async function send(file?: Blob) {
    if (!active || !consent || (!file && !text.trim())) return;
    wait(true);
    show("");
    try {
      const posted = await live.submit(
        {
          kind: file ? "voice" : "chat",
          author: name.trim(),
          body: text.replace(/\r\n?/g, "\n").replace(/\t/g, " ").trim(),
          detail: topic,
        },
        file,
      );
      write("");
      keep(undefined);
      animate(posted.id);
      show(zh ? "已发送，可以在上面回看。" : "Posted. See history above.");
    } catch (e) {
      keep(file);
      show(e instanceof Error ? e.message : "请重试");
    } finally {
      wait(false);
    }
  }
  return (
    <Modal
      title={zh ? "赛博篝火 · 弹幕与语音" : "Campfire chat"}
      style="ny-chat"
      close={() => {
        if (!busy) close();
      }}
    >
      <History live={live} zh={zh} sent={sent} />
      <small>{zh ? "清迈时间 · 向上翻看" : "Chiang Mai time · Scroll back"}</small>
      {readOnly ? null : !live.board?.open ? (
        <p>{zh ? "当前只可回看。" : "Read only."}</p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!recording) void send(failed);
          }}
        >
          <div className="ny-sender">
            <input
              name="nickname"
              aria-label={zh ? "本次署名" : "Name"}
              maxLength={24}
              value={name}
              disabled={busy || recording}
              placeholder={zh ? "匿名" : "Name"}
              onChange={(e) => sign(e.target.value)}
            />
            <select
              aria-label={zh ? "参与环节" : "Topic"}
              value={topic}
              disabled={recording || busy}
              onChange={(e) => select(e.target.value)}
            >
              {live.board.topic && (
                <option value={live.board.topic}>
                  {zh ? "正在聊 · " : "On air · "}
                  {promptLabel(live.board.topic, zh, live.board.entries)}
                </option>
              )}
              {rooms.map(([key, cn, en]) => (
                <option key={key} value={key}>
                  {zh ? cn : en}
                </option>
              ))}
              <optgroup label={zh ? "年度关键词" : "Yearbook"}>
                {allWords(live.board?.entries).map((w) => (
                  <option key={w.id} value={"word-" + w.id}>
                    {w.title[zh ? 0 : 1]}
                  </option>
                ))}
                {topic.startsWith("word-") && topic.split("-").length === 3 && (
                  <option value={topic}>{promptLabel(topic, zh, live.board?.entries)}</option>
                )}
              </optgroup>
              <optgroup label={zh ? "篝火夜聊" : "Prompts"}>
                {topic.startsWith("story-") && topic !== live.board.topic && (
                  <option value={topic}>{promptLabel(topic, zh)}</option>
                )}
                {options
                  .filter((k) => k !== live.board?.topic)
                  .map((k) => (
                    <option key={k} value={k}>
                      {k.length > 6 ? "　↳ " : ""}
                      {promptLabel(k, zh)}
                    </option>
                  ))}
              </optgroup>
            </select>
          </div>
          <div className="ny-say" data-recording={recording}>
            <textarea
              name="chat"
              maxLength={500}
              rows={3}
              aria-label={zh ? "发弹幕" : "Message"}
              placeholder={zh ? "想对火边的人说点什么？" : "What would you like to tell us?"}
              value={text}
              disabled={busy || recording}
              onChange={(e) => {
                write(e.target.value);
                show("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  if (!recording) void send(failed);
                }
              }}
            />
            <div className="ny-say-controls">
              {failed ? (
                <div className="ny-clip">
                  <Clip file={failed} />
                  <button type="button" onClick={() => keep(undefined)}>
                    {zh ? "删除录音" : "Discard"}
                  </button>
                </div>
              ) : (
                <Recorder
                  zh={zh}
                  send
                  onBusy={mic}
                  disabled={busy || !consent}
                  receive={(clip) => void send(clip)}
                />
              )}
              {!failed && !recording && <small className="ny-limit">{text.length} / 500</small>}
              <button
                type="submit"
                className="ny-action"
                disabled={busy || recording || !consent || (!text.trim() && !failed)}
              >
                <PaperPlaneTilt weight="fill" />
                {zh ? (failed ? "重试" : "发送") : "Send"}
              </button>
            </div>
          </div>
          <label className="ny-consent">
            <input
              type="checkbox"
              disabled={recording || busy}
              checked={consent}
              onChange={(e) => allow(e.target.checked)}
            />
            <span>
              {zh ? "同意公开文字、语音和昵称。" : "Share my words, audio and name publicly."}{" "}
              {zh ? "发出即上墙。" : "Posted immediately."}
            </span>
          </label>
          {sent > 0 && (
            <span key={sent} className="ny-biu" aria-hidden>
              <Microphone weight="fill" /> ✦
            </span>
          )}
          <div role="status">{busy ? (zh ? "正在发送…" : "Sending…") : status}</div>
        </form>
      )}
    </Modal>
  );
}
