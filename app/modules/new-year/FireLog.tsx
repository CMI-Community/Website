import { useState, useRef, useEffect, useLayoutEffect } from "react";
import { ArrowDown, Flame, Wind, ListDashes, Trash } from "@phosphor-icons/react/ssr";
import { call, type LiveBoard } from "./board";
import { pictureUrl, voiceUrl, fireMaxMs, two, type FireItem, type FireState } from "./live-model";
import { asFireItem } from "./room";
import { fileUrl } from "./collections";
import { absolute, promptLabel } from "./participation-log";
import { Lantern } from "./Participation";
import { Captured } from "./PhotoDate";
import { Toy } from "./Toys";
import { RoastDetails } from "./SugarTray";

const verbs: Record<FireItem["kind"], [string, string]> = {
  chat: ["说", "said"],
  voice: ["发来一段语音", "sent a voice note"],
  wish: ["放飞了一盏天灯", "lit a lantern"],
  photo: ["分享了一张照片", "shared a photo"],
  memory: ["留下了幸福瞬间", "shared a memory"],
  logo: ["画了一枚 CMI Logo", "made a CMI Logo"],
  keyword: ["提起了", "remembered"],
  sign: ["坐到了火边", "joined the fire"],
  roast: ["烤了一串棉花糖", "roasted a skewer"],
  grocery: ["往采购篮里添了", "added to the basket"],
  letter: ["写了一封信", "wrote a letter"],
  footprint: ["添了一枚足迹", "left a footprint"],
};
export function actionText(row: FireItem, zh: boolean) {
  const name = row.author || (zh ? "有人" : "Someone");
  if (row.recipe?.result === "back") return name + (zh ? "放回了一串棉花糖" : " put back a skewer");
  const verb = verbs[row.kind][zh ? 0 : 1];
  return name + (zh ? "" : " ") + verb;
}
export function Badge({ row }: { row: FireItem }) {
  if (row.kind === "wish") return <Lantern />;
  if (row.ref && (row.kind === "photo" || row.kind === "memory" || row.kind === "logo"))
    return <img loading="lazy" alt="" src={row.kind === "photo" ? pictureUrl(row.ref) : fileUrl(row.ref)} />;
  if (row.kind === "letter") return <Toy name="letter" />;
  if (row.kind === "grocery") return <Toy name="basket" />;
  if (row.kind === "voice") return <Toy name="mic" />;
  if (row.kind === "keyword") return <Toy name="book" />;
  return <i aria-hidden="true" />;
}

export function useHeat(fire?: FireState) {
  const [tick, update] = useState(0);
  const serverTime = fire?.until ? fire.now : undefined;
  useEffect(() => {
    if (serverTime === undefined) return;
    const synced = Date.now();
    const refresh = () => {
      const current = serverTime + (Date.now() - synced);
      update((last) => Math.max(last, current));
    };
    refresh();
    const id = window.setInterval(refresh, 1000);
    return () => clearInterval(id);
  }, [serverTime]);
  const ms = fire?.until ? Math.max(0, fire.until - Math.max(tick, fire.now)) : null;
  return {
    ms,
    heat: ms === null ? 1 : ms === 0 ? 0 : Math.min(1, 0.32 + ms / 1300000),
    sticks: fire?.sticks ?? 0,
  };
}

export function FuelBar({
  fire,
  ms,
  zh,
  add,
}: {
  fire: FireState;
  ms: number | null;
  zh: boolean;
  add: () => void;
}) {
  const secs = Math.ceil((ms ?? 0) / 1000);
  const countdown =
    ms === null
      ? zh
        ? "暖场"
        : "Ready"
      : ms
        ? two(Math.floor(secs / 60)) + ":" + two(secs % 60)
        : zh
          ? "已熄灭"
          : "Out";
  const hint =
    ms === 0
      ? zh
        ? "重新点火"
        : "Relight"
      : ms && ms < 180000
        ? zh
          ? "快来添柴"
          : "Keep it lit"
        : zh
          ? "添把柴"
          : "Add wood";
  return (
    <button type="button" className="ny-fuel" onClick={add} data-low={ms !== null && ms < 180000}>
      <Flame weight="fill" />
      <span>{zh ? "添柴 " + fire.total + " 次" : fire.total + " sparks"}</span>
      <span className="ny-fuel-track">
        <i style={{ width: ms === null ? "100%" : (100 * ms) / fireMaxMs + "%" }} />
      </span>
      <time>{countdown}</time>
      <strong>{hint}</strong>
    </button>
  );
}

export function Modes({ list, set, zh }: { list: boolean; set: (mode: boolean) => void; zh: boolean }) {
  return (
    <div className="ny-modes" role="group" aria-label={zh ? "篝火公屏" : "Campfire feed"}>
      <button
        type="button"
        onClick={() => set(false)}
        aria-pressed={!list}
        title={zh ? "随风飘散模式" : "Floating messages"}
      >
        <Wind />
        {zh ? "随风飘散" : "Drift"}
      </button>
      <button
        type="button"
        onClick={() => set(true)}
        aria-pressed={list}
        title={zh ? "记录列表模式" : "History"}
      >
        <ListDashes />
        {zh ? "记录列表" : "Log"}
      </button>
    </div>
  );
}

type Page = { entries: FireItem[]; more: boolean };
export function FireLog({ zh, live, display = false }: { zh: boolean; live: LiveBoard; display?: boolean }) {
  const [count, extend] = useState(1);
  const [data, show] = useState<Page>();
  const [error, fail] = useState(false),
    [busy, wait] = useState(false);
  const [newest, pin] = useState(true),
    [ask, confirm] = useState<number>();
  const panel = useRef<HTMLDivElement>(null),
    bottom = useRef(true),
    anchor = useRef<{ id: string; top: number } | null>(null);
  const fire = live.snapshot?.fire,
    latest = fire?.recent[0]?.id,
    total = fire?.total;
  const [version, reload] = useState(0);
  useEffect(() => {
    let current = true;
    async function read() {
      const rows: FireItem[] = [];
      let more = true;
      for (let i = 0; i < count && more && current; i++) {
        const before = rows.at(-1)?.id;
        const page = await call<Page>("/stream" + (before ? "?before=" + before : ""), false);
        rows.push(...page.entries);
        more = page.more && !!page.entries.length;
      }
      if (!current) return;
      const el = panel.current;
      if (el && !bottom.current) {
        const first = [...el.querySelectorAll<HTMLElement>("article[data-id]")].find(
          (n) => n.getBoundingClientRect().bottom > el.getBoundingClientRect().top,
        );
        if (first) anchor.current = { id: first.dataset.id!, top: first.getBoundingClientRect().top };
      }
      show({ entries: rows.reverse(), more });
      fail(false);
    }
    void read()
      .catch(() => {
        if (current) fail(true);
      })
      .finally(() => {
        if (current) wait(false);
      });
    return () => {
      current = false;
    };
  }, [count, latest, total, version]);
  useLayoutEffect(() => {
    const el = panel.current;
    if (!el) return;
    if (bottom.current) el.scrollTop = el.scrollHeight;
    else if (anchor.current) {
      const line = el.querySelector('article[data-id="' + anchor.current.id + '"]');
      if (line) el.scrollTop += line.getBoundingClientRect().top - anchor.current.top;
    }
    anchor.current = null;
  }, [data, live.room.entries]);
  async function hide(row: FireItem) {
    try {
      if (row.kind === "chat" && row.ref) {
        await live.edit(row.ref, "remove");
        confirm(undefined);
        return;
      }
      if (row.kind === "letter" || row.kind === "footprint" || row.kind === "roast")
        await call("/signal/hide", live.admin, { id: row.id });
      else if (row.kind === "logo" || row.kind === "memory")
        await call("/gallery/edit", true, { action: "hide", id: row.ref });
      else if (row.ref) await call("/edit", true, { action: "remove", id: row.ref });
      confirm(undefined);
      reload((v) => v + 1);
      await live.refresh();
    } catch {
      fail(true);
    }
  }
  const loaded = data?.entries ?? [];
  const added = live.snapshot?.tray?.recent.filter((v) => v.id > (loaded.at(-1)?.id ?? 0)) ?? [];
  const rows = [...loaded, ...added, ...live.room.entries.map(asFireItem)].sort(
    (a, b) => a.at - b.at || a.id - b.id,
  );
  return (
    <div className="ny-log">
      <div
        className="ny-ledger"
        ref={panel}
        tabIndex={0}
        role="log"
        aria-live="off"
        aria-label={zh ? "篝火记录" : "Fireside log"}
        onScroll={(e) => {
          const el = e.currentTarget;
          bottom.current = el.scrollHeight - el.clientHeight - el.scrollTop < 28;
          pin(bottom.current);
        }}
      >
        {(data?.more || live.room.more) && (
          <button
            className="ny-earlier"
            disabled={busy}
            onClick={() => {
              bottom.current = false;
              wait(true);
              if (data?.more) extend((n) => n + 1);
              if (live.room.more)
                void live.room
                  .earlier()
                  .catch(() => fail(true))
                  .finally(() => wait(false));
            }}
          >
            {zh ? "查看更早记录" : "Earlier entries"}
          </button>
        )}
        {error && (
          <button className="ny-earlier" onClick={() => reload((v) => v + 1)}>
            {zh ? "重新加载" : "Retry"}
          </button>
        )}
        {data && !rows.length && <p>{zh ? "火边第一句话，留给你。" : "Leave the first spark."}</p>}
        {rows.map((r) => (
          <article key={r.id} data-id={r.id}>
            <div className="ny-badge">
              <Badge row={r} />
            </div>
            <div>
              <b>{actionText(r, zh)}</b>{" "}
              <time dateTime={new Date(r.at).toISOString()} title={absolute(r.at) + " UTC+7"}>
                {absolute(r.at).slice(5, 19)}
              </time>
              {r.body && <p>{r.body}</p>}
              {r.recipe && <RoastDetails recipe={r.recipe} zh={zh} />}
              <Captured zh={zh} value={r.taken_at} />
              {!!r.detail && (
                <small>
                  {["voice", "chat"].includes(r.kind)
                    ? promptLabel(r.detail, zh, live.board?.entries)
                    : r.detail}
                </small>
              )}
              {r.kind === "voice" && r.ref && (
                <audio
                  preload="none"
                  controls
                  src={voiceUrl(r.ref)}
                  onPlay={() => {
                    bottom.current = false;
                    pin(false);
                  }}
                />
              )}
              {(!display || r.kind === "roast") && (live.admin || !!r.mine) && (
                <button className="ny-remove" onClick={() => (ask === r.id ? void hide(r) : confirm(r.id))}>
                  <Trash />
                  {ask === r.id ? (zh ? "确认撤下" : "Confirm") : zh ? "撤下" : "Remove"}
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      {!newest && (
        <button
          className="ny-catch-up"
          onClick={() => {
            const el = panel.current!;
            el.scrollTop = el.scrollHeight;
            bottom.current = true;
            pin(true);
          }}
        >
          <ArrowDown />
          {zh ? "回到最新" : "Latest"}
        </button>
      )}
    </div>
  );
}
