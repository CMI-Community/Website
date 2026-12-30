import { useEffect, useRef, useState } from "react";
import { PaperPlaneTilt, Waveform, Microphone, ChatCircleText } from "@phosphor-icons/react/ssr";
import { tint } from "./sugar";
import { call, type LiveBoard } from "./board";
import { topics, followUps, voiceUrl, type Entry } from "./live-model";
import { allWords } from "./words";
import { absolute, getName, isMessage, promptLabel, rooms } from "./participation-log";
import { Modal, Controls } from "./Participation";
import { Recorder, Clip } from "./Recorder";
type Props = { zh: boolean; live: LiveBoard };

// Show at most three voices. Never queue an old wall as if it had just been posted.
export function Sparks({ zh, live, open }: { zh: boolean; live: LiveBoard; open?: () => void }) {
  const pending = useRef<Entry[]>([]);
  const [slots, set] = useState<{ row: Entry; lane: number }[]>([]);
  const seen = useRef(new Set<number>()),
    ready = useRef(false),
    lane = useRef(0);
  useEffect(() => {
    if (!live.board) return;
    const publicRows = live.board.entries.filter((r) => r.visible && isMessage(r));
    const incoming = publicRows
      .filter((r) => !seen.current.has(r.id) && (ready.current || Date.now() - (r.published_ms ?? 0) < 30000))
      .sort((a, b) => a.published_ms! - b.published_ms!);
    seen.current = new Set(publicRows.map((x) => x.id));
    ready.current = true;
    pending.current = pending.current
      .filter((r) => seen.current.has(r.id))
      .concat(incoming)
      .slice(-10);
    set((list) => list.filter((x) => seen.current.has(x.row.id)));
  }, [live.board]);
  useEffect(() => {
    const next = () => {
      if (document.hidden) {
        pending.current = [];
        set([]);
        return;
      }
      const r = pending.current.shift(),
        i = lane.current++ % 3;
      set((list) => {
        const kept = list.filter((x) => x.lane !== i);
        if (r) kept.push({ row: r, lane: i });
        return kept;
      });
    };
    const timer = window.setInterval(next, 2650);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="ny-sparks">
      {slots.map(({ row, lane }) => (
        <button
          type="button"
          className={"ny-spark ny-lane-" + lane}
          onClick={open}
          disabled={!open}
          style={{ color: tint(row.id) }}
          key={row.id}
          title={row.body}
          aria-label={zh ? "查看弹幕历史" : "Open message history"}
        >
          {row.kind === "voice" ? <Waveform weight="bold" /> : <ChatCircleText weight="fill" />}
          <i aria-hidden="true" />{" "}
          <span>
            {row.author ? row.author + " · " : ""}
            {row.body || (zh ? "一段语音" : "Voice note")}
          </span>
        </button>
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
export function History({ zh, live }: { zh: boolean; live: LiveBoard }) {
  const panel = useRef<HTMLDivElement>(null);
  const [pages, load] = useState(0),
    [older, store] = useState<Page>();
  const [error, fail] = useState(false),
    [pinned, back] = useState(true),
    [loading, busy] = useState(false);
  const lastHeight = useRef(0),
    bottom = useRef(true);
  const fresh = live.board?.entries.filter(isMessage) || [];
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
  }, [live.board, pages]);
  useEffect(() => {
    const el = panel.current!;
    if (lastHeight.current && older) {
      el.scrollTop += el.scrollHeight - lastHeight.current;
      lastHeight.current = 0;
    } else if (bottom.current) el.scrollTop = el.scrollHeight;
  }, [older, live.board]);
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
        {(older?.more ?? fresh.filter((r) => r.visible).length >= 60) && (
          <button
            type="button"
            className="ny-earlier"
            disabled={loading}
            onClick={() => {
              lastHeight.current = panel.current!.scrollHeight;
              busy(true);
              load((n) => n + 1);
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
          <article key={r.id}>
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
      const shared = await live.submit(
        {
          kind: file ? "voice" : "chat",
          author: name.trim(),
          body: text.replace(/[\r\n\t]+/g, " ").trim(),
          detail: topic,
        },
        file,
      );
      write("");
      keep(undefined);
      animate((n) => n + 1);
      show(
        shared
          ? zh
            ? "已发送，上墙后可在上方回听。"
            : "Posted. See history above."
          : zh
            ? "已送审，目前仅你和管理员可见。"
            : "Sent for review. Private until approved.",
      );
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
      <History live={live} zh={zh} />
      <small>
        {zh ? "清迈时间 · 可向上翻阅，语音点开才播放。" : "Chiang Mai time · Scroll back. Tap to listen."}
      </small>
      {readOnly ? null : !live.board?.open ? (
        <p>{zh ? "当前只可回看。" : "Read only."}</p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!recording) void send(failed);
          }}
        >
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
          <div className="ny-say">
            <input
              name="nickname"
              aria-label={zh ? "本次署名" : "Name"}
              maxLength={24}
              value={name}
              disabled={busy || recording}
              placeholder={zh ? "匿名" : "Name"}
              onChange={(e) => sign(e.target.value)}
            />
            <input
              name="chat"
              maxLength={120}
              aria-label={zh ? "发弹幕" : "Message"}
              placeholder={zh ? "写一句弹幕或语音配文" : "Message or voice caption"}
              value={text}
              disabled={busy || recording}
              onChange={(e) => write(e.target.value)}
            />
            <button
              type="submit"
              className="ny-action"
              disabled={busy || recording || !consent || (!text.trim() && !failed)}
            >
              <PaperPlaneTilt weight="fill" />
              {zh ? (failed ? "重试" : "发送") : "Send"}
            </button>
          </div>
          <label className="ny-consent">
            <input
              type="checkbox"
              disabled={recording || busy}
              checked={consent}
              onChange={(e) => allow(e.target.checked)}
            />
            <span>
              {zh
                ? "同意公开本次对话的文字、语音和署名，供活动投屏和回看。"
                : "Share this conversation, audio & credit for display and review."}{" "}
              {live.board.direct ? (zh ? "现场直接上墙。" : "Live.") : zh ? "审核后展示。" : "Moderated."}
            </span>
          </label>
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
