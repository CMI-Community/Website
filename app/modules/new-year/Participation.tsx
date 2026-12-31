import { Captured, PhotoDate } from "./PhotoDate";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Check,
  ImageSquare,
  PaperPlaneTilt,
  Trash,
  X,
} from "@phosphor-icons/react/ssr";
import { Toy } from "./Toys";
import { oldPhotos, oldPhotoUrl, fallbackArt } from "./collections";
import { getName } from "./participation-log";
import { money, pictureUrl, localClock, type Entry, type NewEntry } from "./live-model";
import { type LiveBoard, resizePhoto } from "./board";

type Props = { zh: boolean; live: LiveBoard };
type Kind = Extract<Entry["kind"], "wish" | "grocery" | "photo">;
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
  const [file, choose] = useState<Blob>();
  const [taken, date] = useState("");
  const [preview, show] = useState("");
  const [busy, working] = useState(false);
  const [err, say] = useState("");
  const photo = kind === "photo",
    grocery = kind === "grocery";
  const title = photo
    ? zh
      ? "留一张照片"
      : "Share a photo"
    : grocery
      ? zh
        ? "往采购篮加一笔"
        : "Add groceries"
      : zh
        ? "点亮一盏心愿灯"
        : "Light a lantern";
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const tid = setTimeout(() => show(url), 0);
    return () => {
      clearTimeout(tid);
      URL.revokeObjectURL(url);
    };
  }, [file]);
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
    if (!photo && !value.body) {
      say(zh ? "请先写点内容。" : "Add some text first.");
      return;
    }
    if (photo && !file) return;
    if (photo && taken) value.taken_at = taken;
    working(true);
    say("");
    try {
      await live.submit(value, file);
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
        {photo && (
          <label className="ny-drop">
            {file && preview ? <img src={preview} alt={zh ? "照片预览" : "Preview"} /> : <ImageSquare />}
            <span>
              {file ? (zh ? "换一张" : "Change photo") : zh ? "拍照或从相册选择" : "Camera or photo library"}
            </span>
            <input
              aria-label={zh ? "选择现场照片" : "Select a photo"}
              type="file"
              disabled={busy}
              accept="image/*"
              onChange={async (e) => {
                const input = e.currentTarget,
                  pick = input.files?.[0];
                if (!pick) return;
                input.value = "";
                say("");
                working(true);
                choose(undefined);
                date("");
                show("");
                try {
                  choose(await resizePhoto(pick));
                } catch (error) {
                  say(error instanceof Error ? error.message : "读取失败");
                } finally {
                  working(false);
                }
              }}
            />
          </label>
        )}
        {photo && <PhotoDate zh={zh} disabled={busy} value={taken} onChange={date} />}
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
          {photo
            ? zh
              ? "照片说明（可选）"
              : "Caption (optional)"
            : grocery
              ? zh
                ? "食材"
                : "Item"
              : zh
                ? "新年留言或心愿"
                : "Your New Year wish"}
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
              rows={photo ? 2 : 4}
              required={!photo}
              maxLength={photo ? 56 : 100}
              placeholder={
                photo
                  ? zh
                    ? "那天，镜头外还有谁？"
                    : "Where was this?"
                  : zh
                    ? "新的一年，愿……"
                    : "In the year ahead…"
              }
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
            {photo
              ? zh
                ? "我有权分享，已征得出镜者同意。"
                : "I have permission from everyone pictured. "
              : ""}
            {zh ? "同意在官网和现场大屏公开展示。" : "Share publicly on the website and event screen."}
          </span>
        </label>
        {err && (
          <p className="ny-warning" role="alert">
            {err}
          </p>
        )}
        <button type="submit" className="ny-action" disabled={busy || (photo && !file)}>
          <PaperPlaneTilt />
          {busy
            ? zh
              ? "处理中…"
              : "Working…"
            : grocery
              ? zh
                ? "记入采购篮"
                : "Add item"
              : photo
                ? zh
                  ? "发布照片"
                  : "Post photo"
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
  const photo = kind === "photo",
    wish = kind === "wish";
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
        {wish ? <Lantern /> : <Toy name={photo ? "camera" : "basket"} />}
        <span>
          {live.board && !enabled
            ? zh
              ? "已结束"
              : "Closed"
            : photo
              ? zh
                ? "上传照片"
                : "Add photo"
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

export function Wall({ live, zh }: Props) {
  const [page, turn] = useState(0),
    [cover, shut] = useState(false),
    [selected, select] = useState<number>();
  const photos = (live.board?.entries ?? []).filter((r) => r.kind === "photo");
  const spreads = Math.max(1, Math.ceil(photos.length / 3)),
    current = Math.min(page, spreads - 1);
  const slot = photos.findIndex((p) => p.id === selected),
    item = photos[slot];
  const count = photos.filter((p) => p.visible).length;
  const fillers = oldPhotos.slice(0, Math.max(0, 3 - photos.length));
  const rows = photos.slice(current * 3, current * 3 + 3);
  return (
    <div className="ny-book-table">
      {cover ? (
        <button className="ny-album-cover" onClick={() => shut(false)}>
          <span>CMI Community</span>
          <strong>{zh ? "我们的跨年相册" : "New Year’s album"}</strong>
          <img
            loading="lazy"
            src={photos[0] ? pictureUrl(photos[0].id) : oldPhotoUrl(oldPhotos[0][0])}
            onError={(e) => fallbackArt(e.currentTarget)}
            alt=""
          />
          <span>31 · 12 · 2026</span>
          <b>
            {zh ? "翻开相册" : "Open album"} <ArrowRight />
          </b>
        </button>
      ) : (
        <>
          <div className="ny-open-album">
            <div className="ny-book-date">
              <b>CMI</b>　CHIANG MAI　·　31 DEC 2026
            </div>
            <div className="ny-book-total">
              {zh ? "今日已收录 " : "Today · "}
              <b>{count}</b>
              {zh ? " 张" : ""}
            </div>
            <div className="ny-album ny-paper-spread">
              <div className="ny-new-print">
                <Compose zh={zh} live={live} kind="photo" after={() => turn(0)} />
                <span>{zh ? "留一张照片" : "A picture for today"}</span>
              </div>
              {rows.map((row) => (
                <figure key={row.id}>
                  <button
                    className="ny-thumb"
                    onClick={() => select(row.id)}
                    aria-label={zh ? "查看大图" : "View photo"}
                  >
                    <img loading="lazy" src={pictureUrl(row.id)} alt={row.body} />
                  </button>
                  <figcaption>
                    {row.body || row.author || "CMI"}
                    <small>
                      {row.body && row.author && <span>{row.author}　</span>}
                      {row.taken_at ? (
                        <Captured value={row.taken_at} zh={zh} />
                      ) : (
                        localClock(row.created * 1000)
                      )}
                    </small>
                  </figcaption>
                </figure>
              ))}
              {fillers.map(([id, cn, en]) => (
                <figure key={id}>
                  <img
                    loading="lazy"
                    src={oldPhotoUrl(id)}
                    alt={zh ? cn : en}
                    onError={(e) => fallbackArt(e.currentTarget)}
                  />
                  <figcaption>
                    {zh ? cn : en}
                    <small>{zh ? "往日 · CMI" : "From the archive"}</small>
                  </figcaption>
                </figure>
              ))}
              {Array.from({ length: 3 - rows.length - fillers.length }, (_, i) => (
                <span className="ny-corner-doodle" aria-hidden="true" key={i}>
                  {i ? "✳" : "✧"}
                </span>
              ))}
            </div>
            <div className="ny-coils" aria-hidden>
              {Array.from({ length: 11 }, (_, i) => (
                <i key={i} />
              ))}
            </div>
            <i aria-hidden className="ny-turning-leaf" key={current} />
          </div>
          {rows
            .filter((r) => r.mine)
            .map((row) => (
              <div className="ny-own-print" key={row.id}>
                <b>{row.body || localClock(row.created * 1000)}</b>
                <Controls {...{ zh, live, row }} />
              </div>
            ))}
          <div className="ny-book-pager">
            <button type="button" onClick={() => shut(true)}>
              <Toy name="book" />
              {zh ? "合上相册" : "Close book"}
            </button>
            <button
              type="button"
              aria-label={zh ? "上一页" : "Previous page"}
              disabled={!current}
              onClick={() => turn(current - 1)}
            >
              <ArrowLeft />
            </button>
            <span>
              {current + 1} / {spreads}
            </span>
            <button
              type="button"
              aria-label={zh ? "下一页" : "Next page"}
              disabled={current + 1 === spreads}
              onClick={() => turn(current + 1)}
            >
              <ArrowRight />
            </button>
          </div>
        </>
      )}
      {item && (
        <Modal
          title={item.author || localClock(item.created * 1000)}
          close={() => select(undefined)}
          style="ny-lightbox"
        >
          <img src={pictureUrl(item.id)} alt={item.body} />
          <p>{item.body}</p>
          <Captured value={item.taken_at} zh={zh} />
          <div className="ny-tools">
            <button aria-label="上一张 Previous" disabled={!slot} onClick={() => select(photos[slot - 1].id)}>
              <ArrowLeft />
            </button>
            {slot + 1} / {photos.length}
            <button
              aria-label="下一张 Next"
              disabled={slot === photos.length - 1}
              onClick={() => select(photos[slot + 1].id)}
            >
              <ArrowRight />
            </button>
          </div>
        </Modal>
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
