import { type ReactNode, useEffect, useState } from "react";
import { Microphone, StarFour, Footprints, ArrowRight, UserCircle } from "@phosphor-icons/react/ssr";
import { call, type LiveBoard, announce } from "./board";
import {
  getName,
  setName,
  track,
  useLog,
  useName,
  stats,
  type EventMark,
  absolute,
  promptLabel,
} from "./participation-log";
import { Modal, Controls } from "./Participation";
import { Conversation } from "./Messages";
import { Card, tally } from "./Card";

type Props = { zh: boolean; live: LiveBoard };
type Roster = { total: number; names: string[] };
function useRoster(live: LiveBoard) {
  const [list, put] = useState<Roster>();
  const [version, refresh] = useState(0);
  const available = !!live.board;
  useEffect(() => {
    if (!available) return;
    let active = true;
    async function update() {
      if (document.hidden) return;
      try {
        const result = await call<Roster>("/roster", false);
        if (active) put(result);
      } catch {
        if (active) put(undefined);
      }
    }
    void update();
    document.addEventListener("visibilitychange", update);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", update);
    };
  }, [available, version, live.snapshot, live.room.epoch]);
  const names = [
    ...new Set([...(list?.names || []), ...live.room.entries.map((r) => r.author).filter(Boolean)]),
  ];
  return {
    list: list ? { names, total: list.total + names.length - list.names.length } : undefined,
    refresh: () => refresh((v) => v + 1),
  };
}
function Past({ zh, chosen }: { zh: boolean; chosen: EventMark[] }) {
  const [share, allow] = useState(true);
  const [events, set] = useState<EventMark[]>([]),
    [q, search] = useState(""),
    [page, load] = useState(30);
  const [notice, say] = useState(""),
    [missing, warn] = useState(false),
    [loaded, done] = useState(false);
  useEffect(() => {
    let active = true;
    void call<{ events: EventMark[]; unavailable: boolean }>("/past", false)
      .then((d) => {
        if (active) {
          set(d.events);
          warn(d.unavailable);
        }
      })
      .catch(() => {
        if (active) warn(true);
      })
      .finally(() => {
        if (active) done(true);
      });
    return () => {
      active = false;
    };
  }, []);
  const options = Array.from(new Map(chosen.concat(events).map((x) => [x.id, x])).values()).filter((x) =>
    (x.title + x.date).toLowerCase().includes(q.trim().toLowerCase()),
  );
  function select(event: EventMark, picked: boolean) {
    if (picked && share) {
      const key = "cmi-nye26:step:" + event.id;
      let receipt = crypto.randomUUID() as string;
      try {
        receipt = localStorage.getItem(key) || receipt;
        localStorage.setItem(key, receipt);
      } catch {
        /* session only */
      }
      void announce("footprint", receipt, getName()).catch(() =>
        say(zh ? "足迹留在本机，篝火动态没送达。" : "Saved locally. Fireside update didn't reach the fire."),
      );
    }
    if (!track("event:" + event.id, picked ? { kind: "event", event } : undefined))
      say(zh ? "无法持久保存，仅本页可见。" : "Saved for this tab only.");
  }
  return (
    <div className="ny-past">
      <p>
        {zh
          ? "选出自己参加过的活动，勾选即存到本机。找不到的可以自己补。"
          : "Tick events you attended. Saved locally. Add any missing events."}
      </p>
      <input
        type="search"
        value={q}
        maxLength={80}
        placeholder={zh ? "搜活动、年份或补写标题" : "Find events or add a title"}
        onChange={(e) => {
          search(e.target.value);
          load(30);
        }}
      />
      <strong>{zh ? "已选 " + chosen.length + " 场" : chosen.length + " selected"}</strong>
      {(!loaded || missing) && (
        <small>{!loaded ? "…" : zh ? "暂时无法读取完整目录。" : "Catalog incomplete."}</small>
      )}
      <label className="ny-consent">
        <input type="checkbox" checked={share} onChange={(e) => allow(e.target.checked)} />
        <span>
          {zh
            ? "在篝火旁显示昵称和「添了一枚足迹」，活动名称留在本机。"
            : "Share my name and a footprint. Event titles stay on this device."}
        </span>
      </label>
      <div className="ny-past-list">
        {options.slice(0, page).map((e) => (
          <label key={e.id}>
            <input
              type="checkbox"
              checked={chosen.some((x) => x.id === e.id)}
              onChange={(a) => select(e, a.target.checked)}
            />
            <span>
              {e.title}
              <small>
                {e.date
                  ? e.known
                    ? e.date
                    : (zh ? "收录于 " : "Listed ") + e.date
                  : zh
                    ? "自己补记"
                    : "My addition"}
              </small>
            </span>
          </label>
        ))}
        {options.length > page && (
          <button className="ny-link" onClick={() => load((n) => n + 30)}>
            {zh ? "更多活动" : "More events"}
          </button>
        )}
      </div>
      {q.trim() && !options.some((x) => x.title === q.trim()) && (
        <button
          className="ny-link"
          onClick={() => {
            select({ id: "own-" + crypto.randomUUID(), title: q.trim(), known: false, date: "" }, true);
            search("");
          }}
        >
          {zh ? "＋ 补记到我的足迹" : "Add to my list"}
        </button>
      )}
      <p role="status">{notice}</p>
    </div>
  );
}

function Name({ live, zh, roster, refresh }: Props & { roster?: Roster; refresh: () => void }) {
  const [name, rename] = useState(getName),
    [credit, enable] = useState(false),
    [busy, wait] = useState(false),
    [info, say] = useState("");
  return (
    <div className="ny-name">
      <p>
        {zh
          ? "不用登录。昵称仅存在这台设备，以后投稿会自动带上。每次都能改名，删掉名字就能匿名。"
          : "No login. Your name stays in this browser and fills future entries. Edit or clear it each time."}
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setName(name);
          say(zh ? "本机昵称已更新。" : "Updated.");
          if (!credit || !name.trim()) return;
          wait(true);
          try {
            await live.submit({ kind: "sign", body: "", author: name.trim() });
            say(zh ? "已上墙" : "Signed");
            enable(false);
            refresh();
          } catch (err) {
            say(err instanceof Error ? err.message : "请重试");
          } finally {
            wait(false);
          }
        }}
      >
        <input
          name="online-name"
          aria-label={zh ? "跨年昵称" : "Display name"}
          value={name}
          maxLength={24}
          onChange={(e) => rename(e.target.value)}
          placeholder={zh ? "怎么称呼你？留空匿名" : "Optional name"}
        />
        {live.board?.open && (
          <label className="ny-consent">
            <input
              type="checkbox"
              disabled={!name.trim()}
              checked={credit && !!name.trim()}
              onChange={(e) => enable(e.target.checked)}
            />
            {zh
              ? "把昵称加入公开名单，在篝火旁打个招呼。"
              : "Add my name to the credits and say hello by the fire."}
          </label>
        )}
        <button disabled={busy} className="ny-action" type="submit">
          {credit && name.trim() ? (zh ? "保存并签名" : "Save & sign") : zh ? "保存在本机" : "Save here"}
        </button>
      </form>
      <p role="status">{info}</p>
      <small>
        {zh
          ? "公开投稿的署名会自动出现在名单。私人信件和足迹不会上传。"
          : "Names on public posts appear here. Letters and visits stay private."}
      </small>
      {live.board?.entries
        .filter((e) => e.kind === "sign" && e.mine)
        .map((row) => (
          <div key={row.id} className="ny-tools">
            {row.author}
            <Controls live={live} zh={zh} row={row} />
          </div>
        ))}
      <h4>
        {zh ? "共同参与者" : "Together"} · {roster?.total ?? "…"}
      </h4>
      <div className="ny-roster">
        {roster?.names.map((n) => (
          <span key={n}>{n}</span>
        ))}
      </div>
      <p>
        {zh
          ? "公开署名同名合并，仅匿名投稿的浏览器各计一位。此数为估计。"
          : "An estimate. Matching public names count once, anonymous-only browsers once each."}
      </p>
    </div>
  );
}

type Tab = "name" | "past" | "log" | "share";
function Passport({
  zh,
  live,
  tab,
  log,
  name,
  change,
  roster,
  refresh,
  close,
}: Props & {
  tab: Tab;
  log: ReturnType<typeof useLog>;
  name: string;
  change: (tab: Tab) => void;
  roster?: Roster;
  refresh: () => void;
  close: () => void;
}) {
  const lines = log.filter((x) => x.kind === "voice" || x.kind === "chat");
  return (
    <Modal style="ny-passport" title={zh ? "我的跨年足迹" : "My year at CMI"} close={close}>
      <div className="ny-book-tabs">
        {(["name", "past", "log", "share"] as const).map((key, i) => (
          <button type="button" key={key} aria-pressed={tab === key} onClick={() => change(key)}>
            {
              (zh
                ? ["昵称与名单", "往期活动", "我的贡献", "分享图"]
                : ["Name", "Events", "My stats", "Share"])[i]
            }
          </button>
        ))}
      </div>
      {tab === "name" && <Name live={live} zh={zh} refresh={refresh} roster={roster} />}
      {tab === "past" && <Past zh={zh} chosen={log.flatMap((x) => (x.event ? [x.event] : []))} />}
      {tab === "log" && (
        <>
          <p>
            {zh
              ? "只统计本浏览器的参与记录。信件按保存的封数统计，修改同一封不重复计算。"
              : "This browser only. Editing a saved letter counts once."}
          </p>
          <div className="ny-tally">
            {tally(log, zh).map(([n, k]) => (
              <span key={k}>
                <b>{n}</b>
                {k}
              </span>
            ))}
          </div>
          {lines.length > 0 && <h4>{zh ? "我在篝火边说过" : "What I shared"}</h4>}
          {lines.map((x, i) => (
            <p key={i}>
              <small>{x.room && promptLabel(x.room, zh, live.board?.entries)}</small>
              <br />
              {x.body || (zh ? "一段语音，可在弹幕记录回听" : "Voice note in chat history")}
            </p>
          ))}
          <button className="ny-action" type="button" onClick={() => change("share")}>
            {zh ? "生成我的分享图" : "Make a card"}
            <ArrowRight />
          </button>
        </>
      )}
      {tab === "share" && <Card zh={zh} log={log} initial={name} />}
    </Modal>
  );
}
export function Online({ zh, live, dock }: Props & { dock: ReactNode }) {
  const [tab, change] = useState<Tab>(),
    [chat, talk] = useState("");
  const name = useName(),
    log = useLog();
  const { list, refresh } = useRoster(live);
  function enter(t: Tab) {
    if (t === "name") refresh();
    change(t);
  }
  function join() {
    const fire = document.querySelector<HTMLElement>(".ny-camp");
    const rect = fire?.getBoundingClientRect();
    const inFire = rect && rect.top < innerHeight * 0.7 && rect.bottom > 100;
    const hour = Number(absolute(Date.now()).slice(11, 13));
    const current =
      hour < 10
        ? "hello"
        : hour < 13
          ? "market"
          : hour < 16
            ? "kitchen"
            : hour < 18
              ? "games"
              : hour < 20
                ? "dinner"
                : hour < 23
                  ? "fire-0"
                  : "countdown";
    talk((inFire && fire?.dataset.topic) || live.board?.topic || current);
  }
  useEffect(() => {
    const invite = () => {
      if (location.hash === "#passport") change("log");
      if (location.hash === "#credits") change("name");
    };
    invite();
    window.addEventListener("hashchange", invite);
    return () => window.removeEventListener("hashchange", invite);
  }, []);
  return (
    <>
      <div className="ny-join-bar">
        {dock}
        <button
          className="ny-bubble"
          type="button"
          onClick={join}
          aria-label={zh ? "线上参与，发语音或弹幕" : "Join the conversation"}
        >
          <Microphone weight="fill" />
          <span>{zh ? "语音 · 弹幕" : "Chat"}</span>
        </button>
      </div>
      <div id="online" className="ny-online">
        <div className="ny-width">
          <button onClick={() => enter("name")}>
            <UserCircle weight="duotone" />
            <span>
              <b>{name || (zh ? "给自己起个跨年昵称" : "Choose a name")}</b>
              <small>
                {zh ? "共同参与者" : "Together"} · {list?.total ?? "…"}
              </small>
            </span>
          </button>
          <button onClick={() => enter("past")}>
            <Footprints weight="duotone" />
            <span>
              <b>{zh ? "我参加过的活动" : "Past events"}</b>
              <small>
                {zh ? "勾选足迹" : "Select"} · {stats(log).events}
              </small>
            </span>
          </button>
          <button onClick={() => enter("log")}>
            <StarFour weight="fill" />
            <span>
              <b>{zh ? "我的跨年足迹" : "My stats"}</b>
              <small>{zh ? "生成分享图" : "Make a card"} ↗</small>
            </span>
          </button>
        </div>
      </div>
      {tab && (
        <Passport
          zh={zh}
          live={live}
          tab={tab}
          log={log}
          name={name}
          change={enter}
          roster={list}
          refresh={refresh}
          close={() => change(undefined)}
        />
      )}
      {chat && <Conversation room={chat} live={live} zh={zh} close={() => talk("")} />}
    </>
  );
}
