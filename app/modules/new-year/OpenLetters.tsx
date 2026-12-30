import { useEffect, useState } from "react";
import { EnvelopeOpen } from "@phosphor-icons/react/ssr";
import { call, type LiveBoard } from "./board";
import { absolute } from "./participation-log";

type OpenLetter = {
  id: number;
  author: string;
  at: number;
  year: "2026" | "2027";
  body: string;
  mine: number;
};
type Page = { entries: OpenLetter[]; more: boolean };
export function OpenLetters({ live, zh }: { live: LiveBoard; zh: boolean }) {
  const [page, set] = useState<Page>();
  const [before, older] = useState(0),
    [revision, refresh] = useState(0);
  const [withdraw, ask] = useState(0),
    [error, fail] = useState(false);
  const active = !!live.snapshot;
  useEffect(() => {
    if (!active) return;
    let alive = true,
      seq = 0;
    async function update() {
      const n = ++seq;
      try {
        const data = await call<Page>("/letters" + (before ? "?before=" + before : ""), false);
        if (alive && seq === n) {
          set(data);
          fail(false);
        }
      } catch {
        if (alive && seq === n) fail(true);
      }
    }
    void update();
    window.addEventListener("nye:letters", update);
    return () => {
      alive = false;
      window.removeEventListener("nye:letters", update);
    };
  }, [active, before, revision, live.room.epoch]);
  useEffect(() => {
    function recent() {
      older(0);
      refresh((i) => i + 1);
    }
    window.addEventListener("nye:published", recent);
    return () => window.removeEventListener("nye:published", recent);
  }, []);
  async function hide(id: number) {
    if (withdraw !== id) {
      ask(id);
      return;
    }
    try {
      await call("/signal/hide", false, { id });
      ask(0);
      refresh((n) => n + 1);
      await live.refresh();
    } catch {
      fail(true);
    }
  }
  if (!page?.entries.length && !error && !before) return null;
  return (
    <div className="ny-open-letters">
      <h3>
        <EnvelopeOpen weight="duotone" />
        {zh ? "从火边寄来的信" : "Letters from the fireside"}
      </h3>
      {page?.entries.map((row) => (
        <details key={row.id}>
          <summary>
            <b>
              {row.author || (zh ? "一位朋友" : "A friend")}　→　{row.year}
            </b>
            <span>{row.body}</span>
            <time dateTime={new Date(row.at).toISOString()}>{absolute(row.at).slice(5, 16)}</time>
          </summary>
          <article>
            <p>{row.body}</p>
            {!!row.mine && (
              <div>
                <button type="button" onClick={() => void hide(row.id)}>
                  {withdraw === row.id ? (zh ? "确认撤回" : "Confirm") : zh ? "撤回公开信" : "Withdraw"}
                </button>
                {withdraw === row.id && (
                  <button type="button" onClick={() => ask(0)}>
                    {zh ? "取消" : "Cancel"}
                  </button>
                )}
              </div>
            )}
          </article>
        </details>
      ))}
      {error && (
        <button
          onClick={() => {
            ask(0);
            refresh((i) => i + 1);
          }}
        >
          {zh ? "重新读取公开信" : "Reload letters"}
        </button>
      )}
      {!!before && <button onClick={() => older(0)}>{zh ? "回到最新" : "Latest"}</button>}
      {page?.more && (
        <button onClick={() => older(page.entries[page.entries.length - 1].id)}>
          {zh ? "更早的信" : "Earlier letters"}
        </button>
      )}
    </div>
  );
}
