import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Check,
  DownloadSimple,
  EnvelopeSimpleOpen,
  Heart,
  ImageSquare,
  PaperPlaneTilt,
  Plus,
  Trash,
  X,
} from "@phosphor-icons/react/ssr";
import { money, pictureUrl, localClock, type Entry, type NewEntry } from "./live-model";
import { type LiveBoard, resizePhoto } from "./board";

type Props = { zh: boolean; live: LiveBoard };
type Kind = Entry["kind"];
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
export function Letter({ zh, close }: { zh: boolean; close: () => void }) {
  const key = "cmi-nye-letter-2027";
  const [letter, set] = useState(() => {
    try {
      return localStorage.getItem(key) || "";
    } catch {
      return "";
    }
  });
  const [info, say] = useState("");
  const [confirm, ask] = useState<"discard" | "delete">();
  const [dirty, mark] = useState(false);
  function save() {
    try {
      localStorage.setItem(key, letter);
      say(zh ? "已存在这台设备的浏览器。" : "Saved in this browser.");
      mark(false);
    } catch {
      say(zh ? "浏览器没有保存成功，请下载。" : "Storage unavailable. Download instead.");
    }
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob(
        ["\uFEFF", zh ? "致一年后的我" : "Dear future me", "\nCMI · Chiang Mai · 2026.12.31\n\n", letter],
        { type: "text/plain;charset=utf-8" },
      ),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "CMI-2027-12-31.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
    say(zh ? "已请求下载，请确认文件保存成功。" : "Check Downloads for your letter.");
  }
  return (
    <Modal
      title={zh ? "致一年后的我" : "Dear future me"}
      close={() => (dirty ? ask("discard") : close())}
      style="ny-stationery"
    >
      <p className="ny-eyebrow">CHIANG MAI　 /　 31 DEC 2026</p>
      <p>
        {zh
          ? "信不会上传，也不会上墙。共用设备请下载后清空。"
          : "Private to this browser. Download and clear on shared devices."}
      </p>
      <textarea
        aria-label={zh ? "跨年信" : "Your letter"}
        placeholder={zh ? "此刻我坐在……\n希望你还记得，今晚的我最想……" : "I’m writing this from…"}
        value={letter}
        maxLength={10000}
        onChange={(e) => {
          set(e.target.value);
          say("");
          mark(true);
          ask(undefined);
        }}
      />
      <div className="ny-tools">
        <button className="ny-action" disabled={!letter.trim()} onClick={save}>
          {zh ? "存到本机" : "Save here"}
        </button>
        <button className="ny-link" disabled={!letter.trim()} onClick={download}>
          <DownloadSimple />
          {zh ? "下载信件" : "Download"}
        </button>
        <button className="ny-link" onClick={() => ask("delete")}>
          {zh ? "清空" : "Clear"}
        </button>
      </div>
      <p role="status">{info}</p>
      {confirm && (
        <div className="ny-warning">
          {confirm === "delete"
            ? zh
              ? "清除本机保存的信件？"
              : "Delete this local letter?"
            : zh
              ? "还有未保存的改动。放弃并退出？"
              : "Discard unsaved changes?"}
          <div className="ny-tools">
            <button
              className="ny-action"
              onClick={() => {
                if (confirm === "discard") return close();
                try {
                  localStorage.removeItem(key);
                  set("");
                  mark(false);
                  say("");
                } catch {
                  say(zh ? "无法清除" : "Could not delete");
                }
                ask(undefined);
              }}
            >
              {zh ? "确认" : "Confirm"}
            </button>
            <button onClick={() => ask(undefined)}>{zh ? "取消" : "Cancel"}</button>
          </div>
        </div>
      )}
    </Modal>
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
  const [preview, show] = useState("");
  const [busy, working] = useState(false);
  const [err, say] = useState("");
  const photo = kind === "photo",
    grocery = kind === "grocery";
  const title = photo
    ? zh
      ? "留一张今天的照片"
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
    working(true);
    say("");
    try {
      const publicNow = await live.submit(value, file);
      done(
        publicNow
          ? zh
            ? "已发布，现场大屏会自动更新。"
            : "Posted. The live screen will update shortly."
          : zh
            ? "已送审。通过后自动上墙，当前仅你和管理员可见。"
            : "Sent for review. Only you and the host can see this until approved.",
      );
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
                    ? "谁买到今天第一把菜？"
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
          {zh ? "昵称（可选）" : "Name (optional)"}
          <input name="author" maxLength={24} placeholder={zh ? "留空为匿名" : "Anonymous"} />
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
            {!live.board?.direct && (zh ? "管理员审核通过后展示。" : " Subject to host approval.")}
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
            : !live.board?.direct
              ? zh
                ? "送交审核"
                : "Submit for review"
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
      {!row.visible && <span>{zh ? "待审核" : "In review"}</span>}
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
export function Compose({ zh, live, kind }: Props & { kind: Kind }) {
  const [active, toggle] = useState(false),
    [status, notify] = useState("");
  const photo = kind === "photo",
    wish = kind === "wish";
  const enabled = live.board?.open;
  return (
    <div className="ny-compose-button">
      <button
        className="ny-action"
        disabled={!enabled}
        onClick={() => {
          notify("");
          toggle(true);
        }}
      >
        {wish ? <Heart weight="fill" /> : <Plus weight="bold" />}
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
      </button>
      {active && (
        <Share
          {...{ kind, zh, live }}
          close={() => toggle(false)}
          done={(s) => {
            toggle(false);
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
  const [more, set] = useState(6);
  const [selected, select] = useState<number>();
  const photos = (live.board?.entries || []).filter((r) => r.kind === "photo");
  const k = photos.findIndex((p) => p.id === selected),
    item = photos[k];
  if (!photos.length)
    return (
      <div className="ny-blank">
        <div className="ny-prints" aria-hidden>
          <img src="/new-year/2026/books/1-cover.webp" alt="" />
          <ImageSquare />
        </div>
        <p>{zh ? "第一张留给去买菜的人。" : "Who’s bringing the first photo back from the market?"}</p>
      </div>
    );
  return (
    <>
      <div className="ny-album">
        {photos.slice(0, more).map((row) => (
          <figure key={row.id}>
            <button
              className="ny-thumb"
              aria-label={zh ? "查看大图" : "View photo"}
              onClick={() => select(row.id)}
            >
              <img loading="lazy" src={pictureUrl(row.id, live.admin)} alt={row.body} />
            </button>
            <figcaption>
              {row.body}
              <small>
                {row.author}　{localClock(row.created * 1000)}
              </small>
            </figcaption>
            <Controls {...{ zh, row, live }} />
          </figure>
        ))}
      </div>
      {photos.length > more && (
        <button className="ny-link" onClick={() => set((n) => n + 12)}>
          {zh ? "查看更多" : "More photos"}
          <ArrowDown />
        </button>
      )}
      {item && (
        <Modal
          title={item.author || localClock(item.created * 1000)}
          close={() => select(undefined)}
          style="ny-lightbox"
        >
          <img alt={item.body} src={pictureUrl(item.id, live.admin)} />
          <p>{item.body}</p>
          <div className="ny-tools">
            <button aria-label="上一张 Previous" disabled={!k} onClick={() => select(photos[k - 1].id)}>
              <ArrowLeft />
            </button>
            {k + 1} / {photos.length}
            <button
              aria-label="下一张 Next"
              disabled={k === photos.length - 1}
              onClick={() => select(photos[k + 1].id)}
            >
              <ArrowRight />
            </button>
          </div>
        </Modal>
      )}
    </>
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
                disabled={tv || !live.board?.open || (!row.mine && !live.board?.direct)}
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
  const [show, set] = useState(6),
    [letter, write] = useState(false);
  const items = (live.board?.entries || []).filter((r) => r.kind === "wish");
  return (
    <>
      <div className="ny-tools">
        <Compose {...{ zh, live }} kind="wish" />
        <button className="ny-link" onClick={() => write(true)}>
          <EnvelopeSimpleOpen />
          {zh ? "给自己写封信" : "Write to myself"}
        </button>
      </div>
      {letter && <Letter zh={zh} close={() => write(false)} />}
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
