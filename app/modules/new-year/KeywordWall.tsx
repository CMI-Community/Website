import { useState } from "react";
import { StarFour, Plus } from "@phosphor-icons/react/ssr";
import { Controls, Modal } from "./Participation";
import { getName } from "./participation-log";
import { type LiveBoard } from "./board";
import { allWords } from "./words";

export function KeywordWall({
  live,
  zh,
  pick,
  tv = false,
  host = false,
}: {
  live: LiveBoard;
  zh: boolean;
  pick: (key: string) => void;
  tv?: boolean;
  host?: boolean;
}) {
  const [editing, open] = useState(false),
    [busy, wait] = useState(false),
    [info, say] = useState("");
  const choices = allWords(live.board?.entries);
  const mine = live.board?.entries.filter((e) => e.kind === "keyword" && e.mine);
  const lang = zh ? 0 : 1;
  return (
    <div className="ny-words">
      <div className="ny-tools ny-bar">
        <div>
          <div className="ny-eyebrow">
            <StarFour weight="fill" /> CMI　 /　 YEARBOOK 2026
          </div>
          <h2>{zh ? "我们一起做成的事" : "What we made together"}</h2>
        </div>
        {!tv && (
          <button
            className="ny-action"
            disabled={!live.board?.open}
            onClick={() => {
              say("");
              open(true);
            }}
          >
            <Plus />
            {zh ? "补一个词" : "Add a word"}
          </button>
        )}
      </div>
      <p>
        {host
          ? zh
            ? "点选后同步给线上朋友，并为录播标记时间。"
            : "Choose a word to share live and mark its time."
          : zh
            ? "选一件事，带到篝火边聊聊。"
            : "Pick a memory for the fire."}
      </p>
      <div className="ny-milestones">
        {choices
          .filter((w) => w.achievement)
          .map((w) => (
            <button type="button" key={w.id} onClick={() => pick(w.id)}>
              <strong>{w.title[lang]} ↗</strong>
              <span>{w.lead[lang]}</span>
            </button>
          ))}
      </div>
      <h3>{zh ? "CMI 的 2026 关键词" : "Our words for 2026"}</h3>
      <div className="ny-word-list">
        {choices
          .filter((w) => !w.achievement)
          .map((w) => (
            <button type="button" key={w.id} onClick={() => pick(w.id)} title={w.lead[lang]}>
              {w.title[lang]}
            </button>
          ))}
      </div>
      {info && <p role="status">{info}</p>}
      {!tv &&
        mine?.map((r) => (
          <div className="ny-tools" key={r.id}>
            <strong>{r.body}</strong>
            <Controls live={live} zh={zh} row={r} />
          </div>
        ))}
      {editing && (
        <Modal
          title={zh ? "给 2026 补一个词" : "A word for 2026"}
          close={() => {
            if (!busy) open(false);
          }}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              const data = new FormData(e.currentTarget),
                get = (k: string) => String(data.get(k) || "").trim();
              wait(true);
              say("");
              try {
                const direct = await live.submit({
                  kind: "keyword",
                  body: get("word"),
                  author: get("name"),
                  detail: get("question"),
                });
                say(
                  direct
                    ? zh
                      ? "已经上墙。"
                      : "Added."
                    : zh
                      ? "已送审，通过后就能一起聊。"
                      : "Awaiting review.",
                );
                open(false);
              } catch (err) {
                say(err instanceof Error ? err.message : "请重试");
              } finally {
                wait(false);
              }
            }}
          >
            <label>
              {zh ? "关键词" : "Word"}
              <input name="word" maxLength={24} required />
            </label>
            <label>
              {zh ? "想请大家回忆哪件事？" : "What should we remember?"}
              <input name="question" maxLength={64} />
            </label>
            <label>
              {zh ? "署名 · 留空匿名" : "Optional name"}
              <input name="name" defaultValue={getName()} maxLength={24} />
            </label>
            <label className="ny-consent">
              <input type="checkbox" required />
              {zh
                ? "同意公开关键词、问题和署名，加入共同参与名单。"
                : "Share publicly and include my name in the credits."}
            </label>
            {info && <p role="alert">{info}</p>}
            <button type="submit" disabled={busy} className="ny-action">
              {live.board?.direct ? (zh ? "上墙" : "Post") : zh ? "送交审核" : "Submit for review"}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
