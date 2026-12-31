import { useState } from "react";
import { StarFour, Plus } from "@phosphor-icons/react/ssr";
import { Controls, Modal } from "./Participation";
import { getName } from "./participation-log";
import { type LiveBoard } from "./board";
import { allWords, words } from "./words";
import { Keepsake } from "./Keepsake";
import { Bonfire } from "./Bonfire";

export function KeywordWall({
  live,
  zh,
  pick,
  tv = false,
}: {
  live: LiveBoard;
  zh: boolean;
  pick: (key: string) => void;
  tv?: boolean;
}) {
  const [editing, open] = useState(false),
    [busy, wait] = useState(false),
    [info, say] = useState("");
  const choices = allWords(live.board?.entries);
  const mine = live.board?.entries.filter((e) => e.kind === "keyword" && e.mine);
  const lang = zh ? 0 : 1;
  const extras = choices.slice(words.length);
  return (
    <div className="ny-words">
      <div className="ny-moments">
        <Bonfire />
        <div className="ny-memory-title">
          <h2>
            <em>
              <StarFour weight="fill" />
              2026
              <StarFour weight="fill" />
            </em>
            {zh ? "我们一起做成的事" : "Things we made together"}
          </h2>
          {!tv && (
            <button
              className="ny-action"
              disabled={!live.board?.open}
              onClick={() => {
                say("");
                open(true);
              }}
            >
              <Plus weight="bold" />
              {zh ? "补一个词" : "Add a word"}
            </button>
          )}
        </div>
        <div className="ny-milestones">
          {words
            .filter((w) => w.achievement)
            .map((w) => (
              <button type="button" key={w.id} data-keepsake={w.id} onClick={() => pick(w.id)}>
                <span>
                  <Keepsake name={w.id} />
                  <strong>{w.title[lang]}</strong>
                </span>
              </button>
            ))}
        </div>
        <div className="ny-word-list">
          {words
            .filter((w) => !w.achievement && !w.souvenir && w.id !== "cross")
            .map((w) => (
              <button type="button" key={w.id} data-keepsake={w.id} onClick={() => pick(w.id)}>
                <span>{w.title[lang]}</span>
              </button>
            ))}
        </div>
      </div>
      <button type="button" className="ny-cross" onClick={() => pick("cross")}>
        <svg aria-hidden viewBox="0 0 88 64" fill="none" strokeWidth="2">
          <ellipse cx="32" cy="32" rx="25" ry="24" stroke="#ffbf83" />
          <ellipse cx="56" cy="32" rx="25" ry="24" stroke="#92dcc7" />
          <path d="M44 11Q44 31 26 32Q44 33 44 53Q44 33 62 32Q44 31 44 11" fill="#ffe8a5" />
        </svg>
        <span>{words.find((w) => w.id === "cross")?.title[lang]}</span>
        <StarFour weight="fill" />
      </button>
      <div className="ny-souvenirs">
        {words
          .filter((w) => w.souvenir)
          .map((w) => (
            <button type="button" key={w.id} onClick={() => pick(w.id)} data-souvenir={w.id}>
              <span>
                <Keepsake name={w.id} />
                <strong>{w.title[lang]}</strong>
              </span>
            </button>
          ))}
      </div>
      {!!extras.length && (
        <div className="ny-word-list ny-more-words">
          {extras.map((w) => (
            <button type="button" key={w.id} onClick={() => pick(w.id)}>
              <span>
                <StarFour weight="fill" />
                {w.title[lang]}
              </span>
            </button>
          ))}
        </div>
      )}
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
                await live.submit({
                  kind: "keyword",
                  body: get("word"),
                  author: get("name"),
                  detail: get("question"),
                });
                say(zh ? "已经上墙。" : "Added.");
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
              {zh ? "上墙" : "Post"}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
