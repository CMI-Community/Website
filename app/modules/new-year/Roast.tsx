import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocation } from "react-router";
import { StarFour, ChatCircleDots, Sparkle } from "@phosphor-icons/react/ssr";
import { Modal } from "./Participation";
import { Bonfire } from "./Bonfire";
import { Sparks } from "./Messages";
import { type LiveBoard, call } from "./board";
import { isMessage, track, useLog } from "./participation-log";
import { thread, tint } from "./sugar";
import { play, type Phase } from "./play";

type Props = { zh: boolean; live: LiveBoard };
const phrases: Record<Phase, readonly [string, string]> = {
  idle: ["伸进火里，等一颗星", "Hold it over the fire until a star appears"],
  warm: ["慢慢烤，别着急", "Low and slow"],
  hot: ["嘘，糖在融化", "Listen to the sugar melt"],
  away: ["翻个面，再烤烤", "Back for another turn?"],
  ready: ["就是现在！收串", "Now! Pull it out"],
  burnt: ["糊啦！下一串见", "A little charcoal, anyone?"],
  perfect: ["外脆，里面软绵绵", "Golden outside, soft inside"],
};
const pending = new Set<string>();
const receiptKey = "nye26-roast-";
function receipts() {
  const list = new Set(pending);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(receiptKey)) list.add(k.slice(receiptKey.length));
    }
  } catch {
    /* storage unavailable */
  }
  return list;
}
let sending = false;
async function sync() {
  if (sending || !navigator.onLine) return;
  sending = true;
  try {
    for (const receipt of receipts()) {
      if (!/^[a-f0-9-]{36}$/.test(receipt)) continue;
      const { roasts } = await call<{ roasts: number }>("/roast", false, { receipt });
      pending.delete(receipt);
      try {
        localStorage.removeItem(receiptKey + receipt);
      } catch {
        /* session only */
      }
      window.dispatchEvent(new CustomEvent<number>("nye:roasted", { detail: roasts }));
    }
  } catch {
    /* Retry over the next connection with the same receipts. */
  } finally {
    sending = false;
  }
}
function save(open: boolean) {
  const receipt = crypto.randomUUID();
  track("roast:" + receipt, { kind: "roast" });
  if (!open) return;
  pending.add(receipt);
  try {
    localStorage.setItem(receiptKey + receipt, "1");
  } catch {
    /* session only */
  }
  void sync();
}
function SweetStick() {
  return (
    <svg aria-hidden="true" viewBox="0 0 96 54">
      <path d="M6 8 90 50" stroke="#7b3b26" strokeWidth="6" strokeLinecap="round" />
      <path d="M5 7 90 49" stroke="#ffc160" strokeWidth="3" strokeLinecap="round" />
      {["#ffa2b2", "#ffefb2", "#73cec2"].map((fill, i) => (
        <g key={fill} transform={"translate(" + (21 + i * 20) + " " + (14 + i * 10) + ") rotate(26)"}>
          <rect x="-11" y="-12" width="22" height="25" rx="6" fill="#a55b52" />
          <rect x="-11" y="-13" width="22" height="24" rx="6" fill={fill} />
          <path d="M-7-7q0-4 11-3" fill="none" stroke="#fff7dc" strokeLinecap="round" strokeWidth="3" />
        </g>
      ))}
      <path
        fill="#fff1b4"
        d="M74 3q0 10 8 10-8 0-8 11 0-11-8-11 8 0 8-10M15 35q0 6 6 6-6 0-6 7 0-7-6-7 6 0 6-6"
      />
    </svg>
  );
}
const subscribe = () => () => {};
export function Roast({ zh, live }: Props) {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const { search } = useLocation();
  const [playing, open] = useState(() => new URLSearchParams(search).get("roast") === "1"),
    [seen, count] = useState(0);
  const total = Math.max(seen, live.board?.roasts ?? 0);
  const available = live.board?.open;
  useEffect(() => {
    if (!available) return;
    const update = (e: Event) => count((n) => Math.max(n, (e as CustomEvent<number>).detail));
    window.addEventListener("nye:roasted", update);
    const timer = setInterval(() => {
      if (!document.hidden) void sync();
    }, 20000);
    window.addEventListener("online", sync);
    void sync();
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", sync);
      window.removeEventListener("nye:roasted", update);
    };
  }, [available]);
  return (
    <>
      <button type="button" className="ny-roast-entry" disabled={!hydrated} onClick={() => open(true)}>
        <SweetStick />
        <span>{zh ? "烤棉花糖" : "Roast a skewer"}</span>
        <small aria-label={zh ? "今晚共烤了 " + total + " 串" : "Tonight: " + total}>
          <b>{total}</b>
          {zh ? " 串" : ""}
        </small>
      </button>
      {playing && hydrated && (
        <Modal title={zh ? "烤棉花糖" : "Marshmallow night"} close={() => open(false)} style="ny-roast">
          <Cook live={live} zh={zh} total={total} />
        </Modal>
      )}
    </>
  );
}

function Cook({ live, zh, total }: Props & { total: number }) {
  const mine = useLog().filter((x) => x.kind === "roast").length;
  const [phase, set] = useState<Phase>("idle"),
    [interactive, choose] = useState(false),
    [used, mark] = useState<number[]>([]);
  const [source, from] = useState<number[]>([]);
  const point = useRef<HTMLButtonElement>(null),
    game = useRef<ReturnType<typeof play> | null>(null);
  const colors = useRef<number[]>([]),
    eligible = useRef(false),
    mode = useRef(false),
    index = useRef(0),
    consumed = useRef(new Set<number>());
  const incoming = (live.board?.entries || [])
    .filter((r) => r.visible && isMessage(r))
    .sort((a, b) => (a.published_ms ?? 0) - (b.published_ms ?? 0) || a.id - b.id)
    .map((x) => x.id);
  const queue = incoming.filter((id) => !used.includes(id));
  useEffect(() => {
    eligible.current = !!live.board?.open;
    colors.current = incoming;
  });
  useEffect(() => {
    const node = point.current!;
    let loaded: number[] = [];
    const bake = play(
      node,
      () => {
        const batch = mode.current
          ? colors.current.filter((id) => !consumed.current.has(id)).slice(0, 3)
          : [];
        loaded = batch;
        from(batch);
        return thread(index.current, batch);
      },
      set,
      () => {
        for (const id of loaded) consumed.current.add(id);
        if (loaded.length) mark([...consumed.current]);
        save(eligible.current);
        index.current++;
      },
    );
    game.current = bake;
    return () => {
      bake.dispose();
      game.current = null;
    };
  }, []);
  const result = phase === "perfect" || phase === "burnt";
  // Add arriving colours to a waiting stick, never swap one during roasting.
  const waiting = interactive && phase === "idle" ? queue.slice(0, 3).join(",") : "";
  useEffect(() => {
    if (waiting !== source.join(",") && phase === "idle") game.current?.reset();
  }, [phase, source, waiting]);
  function change(on: boolean) {
    mode.current = on;
    choose(on);
    if (phase === "idle") game.current?.reset();
  }
  const prompt = phrases[phase][zh ? 0 : 1],
    heat = phase === "hot" || phase === "warm" || phase === "ready";
  const action = heat ? (zh ? "收串" : "Lift") : zh ? "放到火上" : "Over the fire";
  const next = queue.filter((x) => !source.includes(x));
  return (
    <div className="ny-grill" data-phase={phase}>
      <Bonfire />
      <div className="ny-score">
        <span>
          {zh ? "我烤的" : "Mine"} <b>{mine}</b>
        </span>
        <StarFour weight="fill" />
        <span>
          {zh ? "今晚共" : "Together"} <b>{total}</b>
          {zh ? " 串" : ""}
        </span>
      </div>
      <Sparks live={live} zh={zh} compact />
      <button
        type="button"
        ref={point}
        className="ny-stick"
        aria-label={
          zh
            ? "拖动糖串，亮星时松手。方向键移动，空格烤糖或收串。"
            : "Drag to roast, release at the star. Arrows to move, space to roast or lift."
        }
      >
        <canvas aria-hidden="true" />
      </button>
      <div className="ny-heat">
        <strong role="status">
          {phase === "perfect" || phase === "ready" ? <StarFour weight="fill" /> : null}
          {prompt}
        </strong>
        <div className="ny-sugar-track" />
        <span>
          {phase === "idle" || phase === "away"
            ? zh
              ? "拖动糖串 · 亮星松手"
              : "Drag the stick · release at the star"
            : phase === "ready"
              ? zh
                ? "金黄啦"
                : "Golden"
              : result
                ? "+ 1"
                : phase === "hot"
                  ? zh
                    ? "旺火"
                    : "High heat"
                  : zh
                    ? "文火"
                    : "Low heat"}
        </span>
      </div>
      <div className="ny-roast-foot">
        <div className="ny-flavors">
          <button type="button" onClick={() => change(false)} aria-pressed={!interactive}>
            <Sparkle weight="fill" />
            {zh ? "自动穿串" : "Auto"}
          </button>
          <button type="button" onClick={() => change(true)} aria-pressed={interactive}>
            <ChatCircleDots weight="fill" />
            {zh ? "弹幕串糖" : "Chat candy"}
          </button>
        </div>
        <button type="button" className="ny-lift" disabled={result} onClick={() => game.current?.act()}>
          {result ? (zh ? "穿串中…" : "Next…") : action}
        </button>
      </div>
      {interactive && (
        <div className="ny-color-line">
          {next.length ? (
            <>
              {zh ? "下一串" : "Next"}{" "}
              {next.slice(0, 8).map((id) => (
                <i key={id} style={{ backgroundColor: tint(id) }} />
              ))}
              {next.length > 8 ? "+" + (next.length - 8) : null}
            </>
          ) : source.length && !result ? (
            zh ? (
              "这串来自弹幕"
            ) : (
              "Colours from chat"
            )
          ) : zh ? (
            "等一条新弹幕，先烤这串"
          ) : (
            "Auto until the next message"
          )}
        </div>
      )}
    </div>
  );
}
