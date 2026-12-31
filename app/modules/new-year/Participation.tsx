import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowDown, Check, PaperPlaneTilt, Trash, X } from "@phosphor-icons/react/ssr";
import { Toy } from "./Toys";
import { getName } from "./participation-log";
import { money, localClock, type Entry, type NewEntry } from "./live-model";
import { type LiveBoard } from "./board";

type Props = { zh: boolean; live: LiveBoard };
type Kind = Extract<Entry["kind"], "wish" | "grocery">;
export function Modal({
  title,
  close,
  children,
  style = "",
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  style?: string;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = el.current!;
    node.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      node.close();
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <dialog
      className={"ny-dialog " + style}
      ref={el}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header>
        <h3>{title}</h3>
        <button type="button" aria-label="关闭 Close" className="ny-icon" onClick={close}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}
function Share({
  kind,
  zh,
  live,
  close,
  done,
}: Props & { kind: Kind; close: () => void; done: (s: string) => void }) {
  const [busy, working] = useState(false);
  const [err, say] = useState("");
  const grocery = kind === "grocery";
  const title = grocery
    ? zh
      ? "往采购篮加一笔"
      : "Add groceries"
    : zh
      ? "点亮一盏心愿灯"
      : "Light a lantern";
  async function post(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget),
      field = (key: string) => String(f.get(key) || "").trim();
    const value: NewEntry = { kind, body: field("body"), author: field("author") };
    if (grocery) {
      value.bought = field("state") === "yes" ? 1 : 0;
      value.price = field("price") ? Math.round(Number(field("price")) * 100) : null;
      value.detail = field("detail");
    }
    if (!value.body) {
      say(zh ? "请先写点内容。" : "Add some text first.");
      return;
    }
    working(true);
    say("");
    try {
      await live.submit(value);
      done(zh ? "已上墙，篝火旁也能看到了。" : "Shared here and by the fire.");
    } catch (e) {
      say(e instanceof Error ? e.message : zh ? "网络连接中断，请重试。" : "Connection lost. Retry.");
      working(false);
    }
  }
  return (
    <Modal
      title={title}
      close={() => {
        if (!busy) close();
      }}
      style="ny-compose"
    >
      <form onSubmit={post}>
        {grocery && (
          <div className="ny-choice">
            <label>
              <input type="radio" name="state" value="yes" defaultChecked />
              {zh ? "已买到" : "Bought"}
            </label>
            <label>
              <input type="radio" name="state" value="no" />
              {zh ? "还要买" : "Needed"}
            </label>
          </div>
        )}
        <label>
          {grocery ? (zh ? "食材" : "Item") : zh ? "新年留言或心愿" : "Your New Year wish"}
          {grocery ? (
            <input
              name="body"
              maxLength={32}
              required
              placeholder={zh ? "比如，包饺子的韭菜" : "Chives for dumplings"}
            />
          ) : (
            <textarea
              name="body"
              rows={4}
              required
              maxLength={100}
              placeholder={zh ? "新的一年，愿……" : "In the year ahead…"}
            />
          )}
        </label>
        {grocery && (
          <div className="ny-fields">
            <label>
              {zh ? "数量（可选）" : "Quantity"}
              <input name="detail" maxLength={24} placeholder={zh ? "2 把" : "2 bunches"} />
            </label>
            <label>
              {zh ? "总价（泰铢，可选）" : "Total (THB)"}
              <input
                type="number"
                inputMode="decimal"
                step=".01"
                min="0"
                max="999999.99"
                placeholder="฿"
                name="price"
              />
            </label>
          </div>
        )}
        <label>
          {zh ? "署名会列入共同参与名单（可选）" : "Public name on credits (optional)"}
          <input
            defaultValue={getName()}
            name="author"
            maxLength={24}
            placeholder={zh ? "留空为匿名" : "Anonymous"}
          />
        </label>
        <label className="ny-consent">
          <input required type="checkbox" />
          <span>
            {zh ? "同意在官网和现场大屏公开展示。" : "Share publicly on the website and event screen."}
          </span>
        </label>
        {err && (
          <p className="ny-warning" role="alert">
            {err}
          </p>
        )}
        <button type="submit" className="ny-action" disabled={busy}>
          <PaperPlaneTilt />
          {busy
            ? zh
              ? "处理中…"
              : "Working…"
            : grocery
              ? zh
                ? "记入采购篮"
                : "Add item"
              : zh
                ? "放飞心愿灯"
                : "Release lantern"}
        </button>
      </form>
    </Modal>
  );
}

export function Controls({ zh, row, live }: Props & { row: Entry }) {
  const [ask, confirm] = useState(false);
  if (!row.mine && !live.admin) return null;
  return (
    <div className="ny-tools ny-controls">
      {!row.visible && <span>{zh ? "未公开" : "Private"}</span>}
      {live.admin && !row.visible && (
        <button onClick={() => live.edit(row.id, "approve")}>
          <Check />
          {zh ? "通过" : "Approve"}
        </button>
      )}
      {ask ? (
        <>
          <button
            onClick={() => {
              confirm(false);
              void live.edit(row.id, "remove");
            }}
          >
            {zh ? "确认撤下" : "Confirm removal"}
          </button>
          <button onClick={() => confirm(false)}>{zh ? "取消" : "Cancel"}</button>
        </>
      ) : (
        <button onClick={() => confirm(true)}>
          <Trash />
          {zh ? "撤下" : "Remove"}
        </button>
      )}
    </div>
  );
}
export function Compose({ zh, live, kind, after }: Props & { kind: Kind; after?: () => void }) {
  const [active, toggle] = useState(false),
    [status, notify] = useState("");
  const wish = kind === "wish";
  const enabled = live.board?.open;
  return (
    <div className="ny-compose-button" data-item={kind}>
      <button
        className="ny-action"
        disabled={!enabled}
        onClick={() => {
          notify("");
          toggle(true);
        }}
      >
        {wish ? <Lantern /> : <Toy name="basket" />}
        <span>
          {live.board && !enabled
            ? zh
              ? "已结束"
              : "Closed"
            : wish
              ? zh
                ? "放飞祝福"
                : "Send a wish"
              : zh
                ? "登记食材"
                : "Add item"}
        </span>
      </button>
      {active && (
        <Share
          {...{ kind, zh, live }}
          close={() => toggle(false)}
          done={(s) => {
            toggle(false);
            after?.();
            notify(s);
          }}
        />
      )}
      {status && (
        <p className="ny-status" role="status">
          {status}
        </p>
      )}
      {wish && status && (
        <div className="ny-launch" aria-hidden>
          <Lantern />
        </div>
      )}
    </div>
  );
}

export function Basket({ zh, live, tv = false, offset = 0 }: Props & { tv?: boolean; offset?: number }) {
  const rows = (live.board?.entries || [])
    .filter((r) => r.kind === "grocery" && (!tv || !!r.visible))
    .sort((a, b) => a.bought - b.bought);
  const paid = rows.filter((r) => r.bought && r.price != null && r.visible);
  const displayed = tv ? rows.slice(offset * 5, offset * 5 + 5) : rows;
  return (
    <div className="ny-receipt">
      <div className="ny-tools">
        <b>{zh ? "今日采购" : "Market list"}</b>
        <span>
          {rows.filter((r) => r.visible && !r.bought).length} {zh ? "项待买" : "needed"}
        </span>
      </div>
      {!rows.length ? (
        <p className="ny-empty">
          {zh ? "看到大家想吃的，先记在这儿。" : "Add the first thing you’d like for dinner."}
        </p>
      ) : (
        <ul>
          {displayed.map((row) => (
            <li key={row.id}>
              <button
                disabled={tv || !live.board?.open || (!row.mine && !live.board?.onsite)}
                aria-label={(row.bought ? "改为待买 " : "标为已买 ") + row.body}
                onClick={() => live.edit(row.id, row.bought ? "list" : "buy")}
              >
                <span className="ny-check" data-bought={!!row.bought}>
                  {!!row.bought && <Check weight="bold" />}
                </span>
                <span>
                  {row.body}
                  <small>
                    {row.bought ? (zh ? "已买" : "Bought") : zh ? "待买" : "Needed"}　{row.detail}　
                    {row.author}
                  </small>
                </span>
                <b>{row.price == null ? "—" : "฿" + money(row.price)}</b>
              </button>
              {!tv && <Controls {...{ zh, row, live }} />}
            </li>
          ))}
        </ul>
      )}
      <div className="ny-total">
        <span>
          {zh ? "已买且已填价" : "Priced purchases"} · {paid.length}
        </span>
        <b>{paid.length ? "฿" + money(paid.reduce((sum, p) => sum + (p.price || 0), 0)) : "—"}</b>
      </div>
    </div>
  );
}

export function Lantern() {
  return (
    <svg width="68" height="104" viewBox="0 0 68 104" aria-hidden>
      <path d="M33 59q19 22 0 43M33 59q-26 19-14 38" fill="none" stroke="#ffbc5f" strokeWidth="2" />
      <path d="M6 14Q34 2 62 14L52 64Q34 74 16 64Z" fill="#ff8a48" />
      <path d="M12 16Q34 8 56 16L48 63Q34 67 20 63Z" fill="#ffd058" />
      <path d="M34 21l4 15 10 5-10 4-4 15-4-15-9-4 9-5Z" fill="#fff5ae" />
      <ellipse cx="34" cy="65" rx="18" ry="4" fill="#c34b2d" />
      <ellipse cx="34" cy="64" rx="13" ry="2" fill="#fffab6" />
    </svg>
  );
}
export function Wishes({ live, zh }: Props) {
  const [show, set] = useState(6);
  const items = (live.board?.entries || []).filter((r) => r.kind === "wish");
  return (
    <>
      <div className="ny-tools">
        <Compose {...{ zh, live }} kind="wish" />
        <a className="ny-letter-object" href="#letter">
          <Toy name="letter" />
          <span>{zh ? "给自己写封信" : "Write to myself"}</span>
        </a>
      </div>
      <div className="ny-lanterns">
        {items.slice(0, show).map((row) => (
          <article key={row.id}>
            <Lantern />
            <p>{row.body}</p>
            <small>
              {row.author || "CMI"}　{localClock(row.created * 1000)}
            </small>
            <Controls {...{ zh, row, live }} />
          </article>
        ))}
        {!items.length && (
          <div className="ny-waiting">
            <Lantern />
            <Lantern />
            <Lantern />
          </div>
        )}
      </div>
      {show < items.length && (
        <button className="ny-link" onClick={() => set((n) => n + 12)}>
          {zh ? "更多心愿" : "More wishes"}
          <ArrowDown />
        </button>
      )}
    </>
  );
}
