import { useEffect, useRef, useState, type RefObject } from "react";
import { ArrowLeft, ArrowUp, Check, PaintBrush, Sparkle, UploadSimple, X } from "@phosphor-icons/react/ssr";
import { contribute, collectionUrl } from "../../new-year/collections";
import { getName } from "../../new-year/participation-log";
import { call } from "../../new-year/board";
import type { mount } from "../glass/mount";
import { api, offsite, upload, errorText } from "./community-api";
import { artUrl, defaultLook, externalPiece, type Match, type Work, type Entry } from "./share";
import { frameGlass } from "./save";
import type { Panel } from "./draft";
import Maker from "./Maker";
import Library, { StylePicker, type Options } from "./Library";

type Props = Options & {
  host: HTMLElement;
  controller: RefObject<ReturnType<typeof mount> | null>;
  panel: Panel;
  switchTo: (value: Panel) => void;
  close: () => void;
  apply: (matches: Match[], message: string) => void;
};
const labels = {
  gallery: ["作品墙", "Gallery"],
  publish: ["发布作品", "Publish"],
  festival: ["跨年投稿 · 你的 CMI Logo 创作", "New Year · CMI Logo wall"],
  style: ["一句话搭配", "Style by description"],
  library: ["素材库", "Library"],
  new: ["制作道具", "Make a prop"],
};
type Page<T> = { items: T[]; next: number | null };

function List<T extends Entry | Work>({
  zh,
  url,
  render,
  empty,
}: {
  zh: boolean;
  url: string;
  render: (v: T) => React.ReactNode;
  empty: string;
}) {
  const [rows, setRows] = useState<T[]>([]);
  const [next, setNext] = useState<number | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [nonce, retry] = useState(0);
  useEffect(() => {
    const stop = new AbortController();
    api<Page<T>>(url, { signal: stop.signal })
      .then((result) => {
        if (stop.signal.aborted) return;
        setRows(result.items);
        setNext(result.next);
        setBusy(false);
      })
      .catch((e) => {
        if (!stop.signal.aborted) {
          setError(errorText(e, zh));
          setBusy(false);
        }
      });
    return () => stop.abort();
  }, [url, zh, nonce]);
  async function more() {
    if (busy || !next) return;
    setBusy(true);
    setError("");
    try {
      const page = await api<Page<T>>(url + "?before=" + next);
      setRows((previous) => [...previous, ...page.items]);
      setNext(page.next);
    } catch (e) {
      setError(errorText(e, zh));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className={"gc-grid gc-" + url}>{rows.map(render)}</div>
      {!busy && !error && !rows.length && (
        <div className="gc-empty">
          <PaintBrush size={36} weight="light" />
          <p>{empty}</p>
        </div>
      )}
      {busy && <p role="status">{zh ? "正在展开…" : "Loading…"}</p>}
      {error && <p role="alert">{error}</p>}
      {!busy && (next || error) && (
        <button
          type="button"
          className="gc-button gc-more"
          onClick={() => {
            if (next) void more();
            else {
              setError("");
              setBusy(true);
              retry((n) => n + 1);
            }
          }}
        >
          {error ? (zh ? "重试" : "Retry") : zh ? "加载更多" : "Load more"}
        </button>
      )}
    </>
  );
}

function WorkCard({ work, zh, focus }: { work: Work; zh: boolean; focus: boolean }) {
  const [up, setUp] = useState(work.voted);
  const [count, setCount] = useState(work.votes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [large, enlarge] = useState(false);
  async function vote() {
    if (busy || up) return;
    setBusy(true);
    setError("");
    try {
      const result = await api<{ votes: number; voted: boolean }>("works/" + work.id + "/up", {
        method: "POST",
      });
      setCount(result.votes);
      setUp(result.voted);
    } catch (e) {
      setError(errorText(e, zh));
    } finally {
      setBusy(false);
    }
  }
  const name = work.name || (zh ? "未署名" : "Anonymous");
  return (
    <article className={"gc-card" + (large ? " gc-large" : "")} data-work={work.id}>
      <button
        type="button"
        className="gc-enlarge"
        aria-expanded={large}
        aria-label={zh ? "查看作品" : "View work"}
        onClick={() => enlarge((v) => !v)}
      >
        <img loading="lazy" src={artUrl(work.id)} width="750" height="500" alt={name} />
        {focus && <small>{zh ? "刚刚发布" : "Just shared"}</small>}
      </button>
      {work.note && <p>{work.note}</p>}
      <footer>
        <span>{name}</span>
        <button
          type="button"
          disabled={busy || up}
          aria-pressed={up}
          aria-label={(up ? (zh ? "已投票" : "Voted") : zh ? "投票" : "Vote") + " " + count}
          className="gc-up"
          onClick={vote}
        >
          {up ? <Check size={17} /> : <ArrowUp size={16} weight="bold" />} Up <b>{count}</b>
        </button>
      </footer>
      {error && <small role="alert">{error}</small>}
    </article>
  );
}
function Publish({
  zh,
  panel,
  host,
  controller,
  done,
}: Pick<Props, "zh" | "host" | "controller" | "panel"> & { done: (id: string) => void }) {
  const shot = useRef<HTMLCanvasElement>(null);
  const festival = panel === "festival";
  const artwork = useRef<HTMLCanvasElement | null>(null);
  const [decorate, trim] = useState(festival);
  const submission = useRef("");
  const [shared, report] = useState<"public" | "pending" | "hidden">();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    void frameGlass(host, controller.current)
      .then(async (img) => {
        if (!live) return;
        if (decorate) {
          const layer = new Image();
          layer.src = "/new-year/2026/garland.svg";
          await layer.decode();
          if (!live) return;
          img.getContext("2d")!.drawImage(layer, 0, 0, img.width, img.height);
        }
        artwork.current = img;
        shot.current!.getContext("2d")!.drawImage(img, 0, 0, 750, 500);
        setReady(true);
      })
      .catch(() => {
        if (live)
          setError(zh ? "暂时无法保存这一帧，请返回重试。" : "Could not capture the glass. Please retry.");
      });
    return () => {
      live = false;
    };
  }, [host, controller, zh, decorate]);
  if (shared)
    return (
      <div className="gc-form gc-special" role="status">
        <p>
          {shared === "public"
            ? zh
              ? "这件作品已登上跨年 Logo 创作墙。"
              : "Your Logo is on the New Year wall."
            : zh
              ? "作品已保存。审核通过后会出现在创作墙上，你现在就可以查看自己的投稿。"
              : "Saved for review. See your entry now, or visit the public wall after approval."}
        </p>
        <a
          className="gc-button gc-solid"
          href={collectionUrl("logo", zh) + (shared === "public" ? "" : "&mine=1") + "#gallery"}
        >
          {zh ? (shared === "public" ? "看跨年创作墙" : "查看我的投稿") : "View entry"}
        </a>
      </div>
    );
  return (
    <form
      className="gc-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!ready || busy) return;
        const data = new FormData(e.currentTarget);
        setBusy(true);
        setError("");
        try {
          if (festival) {
            // Establish the anonymous device cookie before posting from the home page.
            const status = await call<{ accepting: boolean }>("/gallery?kind=logo", false);
            if (!status.accepting)
              throw Error(
                zh ? "征集已暂停，作品仍保留在本机。" : "Submissions paused. Your local draft remains.",
              );
            const blob = await new Promise<Blob | null>((resolve) =>
              artwork.current!.toBlob(resolve, "image/jpeg", 0.95),
            );
            if (!blob) throw Error(zh ? "暂时无法导出，请重试。" : "Could not export. Please retry.");
            submission.current ||= crypto.randomUUID();
            const saved = await contribute(
              "logo",
              submission.current,
              blob,
              String(data.get("name") || ""),
              String(data.get("note") || ""),
            );
            report(saved.state);
            return;
          }
          const result = await upload<{ id: string }>("works", shot.current!, {
            note: String(data.get("note") || ""),
            name: String(data.get("name") || ""),
          });
          done(result.id);
        } catch (err) {
          setError(festival && err instanceof Error ? err.message : errorText(err, zh));
          setBusy(false);
        }
      }}
    >
      <canvas className="gc-shot" width={750} height={500} ref={shot} />
      {festival && (
        <label className="gc-consent">
          <input
            type="checkbox"
            disabled={busy}
            checked={decorate}
            onChange={(e) => {
              setReady(false);
              setError("");
              trim(e.target.checked);
            }}
          />
          {zh ? "加上派对帽和彩纸" : "Include party hats & confetti"}
        </label>
      )}
      <label>
        {zh ? "想说的话 · 选填" : "Message · optional"}
        <textarea
          maxLength={140}
          name="note"
          rows={2}
          placeholder={zh ? "这块玻璃里，有什么故事？" : "What’s in your glass?"}
        />
      </label>
      <label>
        {zh ? "署名 · 选填" : "Signature · optional"}
        <input defaultValue={festival?getName():""} maxLength={festival?24:22} name="name" placeholder={zh ? "留空即匿名" : "Leave blank to stay anonymous"} />
      </label>
      {festival ? (
        <label className="gc-consent">
          <input type="checkbox" required />
          <span>
            {zh
              ? "同意将上方作品和配文保存到跨年专题，展示在官网和大屏。署名会列入共同参与名单。现场扫码后直接展示，普通投稿先审核。"
              : "Save this image and text to the New Year wall for public display with name credit. On-site entries appear immediately. Other submissions are reviewed."}
          </span>
        </label>
      ) : (
        <small>
          {zh
            ? "作品和填写的文字将公开展示。擦玻璃只清理自己的首页。"
            : "Your artwork and any text will be public. Wiping only clears your home page."}
        </small>
      )}
      {error && <p role="alert">{error}</p>}
      <button className="gc-button gc-solid" type="submit" disabled={busy || !ready}>
        <UploadSimple size={18} />
        {busy
          ? zh
            ? "正在发布…"
            : "Sharing…"
          : festival
            ? zh
              ? "确认投稿到跨年创作墙"
              : "Submit to the New Year wall"
            : zh
              ? "发布到作品墙"
              : "Publish to gallery"}
      </button>
    </form>
  );
}

function Style({ zh, apply, theme, setTheme }: Pick<Props, "zh" | "apply" | "theme" | "setTheme">) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);
  const example = zh
    ? defaultLook
    : "Left: smiling chef with wok. Middle: artist in a beret. Right: sunglasses and a laptop.";
  return (
    <form
      className="gc-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim() || busy) return;
        setBusy(true);
        setError("");
        const abort = new AbortController();
        job.current = abort;
        try {
          const result = await api<{ matches: Match[]; created: number; catalogOnly?: boolean }>("style", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt: text, style: theme }),
            signal: AbortSignal.any([abort.signal, AbortSignal.timeout(250000)]),
          });
          if (!abort.signal.aborted)
            apply(
              result.matches,
              result.catalogOnly
                ? zh
                  ? "已搭配图库中找到的素材"
                  : "Applied matching library items"
                : zh
                  ? result.created
                    ? "搭配完成，新道具已加入素材库"
                    : "已搭配，可以继续调整"
                  : result.created
                    ? "Styled and saved new props"
                    : "Style applied",
            );
        } catch (err) {
          if (!abort.signal.aborted) {
            setError(errorText(err, zh));
            setBusy(false);
          }
        }
      }}
    >
      <p>
        {zh
          ? "写下三位伙伴此刻的样子。可以只写一个人，其他人保持原样。"
          : "Describe one, two or all three. Unmentioned characters stay as they are."}
      </p>
      <label>
        {zh ? "表情、穿戴、手里的东西" : "Expression, clothing and objects"}
        <textarea
          rows={3}
          maxLength={400}
          required
          name="prompt"
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={busy}
          placeholder={example}
        />
      </label>
      <div className="gc-presets">
        <button type="button" disabled={busy} onClick={() => setText(example)}>
          {zh ? "试试示例" : "Use example"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => setText(zh ? "左边：\n中间：\n右边：" : "Left:\nMiddle:\nRight:")}
        >
          {zh ? "填三行" : "Use template"}
        </button>
      </div>
      <StylePicker zh={zh} theme={theme} setTheme={setTheme} busy={busy} auto />
      <small>
        {zh
          ? "优先匹配图库。开启 AI 的站点会把描述交给模型，自动绘制并分享缺少的道具。描述不会公开，搭配可撤销。"
          : "We match library items first. When AI is enabled it receives your text and shares newly drawn props. Text stays off the wall. You can undo styling."}
      </small>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="gc-button gc-solid" disabled={busy || !text.trim()}>
        <Sparkle size={19} />
        {busy ? (zh ? "正在搭配…" : "Styling…") : zh ? "帮我搭配" : "Style my glass"}
      </button>
    </form>
  );
}

function Offline({ zh }: { zh: boolean }) {
  return (
    <div className="gc-empty">
      <p>{zh ? "共享、投票和 AI 需要连接本机官网预览。" : "Sharing and AI require the local website."}</p>
      <a href={"http://127.0.0.1:51990/?lang=" + (zh ? "zh" : "en")}>
        {zh ? "打开本机预览" : "Open preview"}
      </a>
    </div>
  );
}

export default function Community(props: Props) {
  const { panel, zh, switchTo, close } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const [latest, setLatest] = useState("");
  const [picked, choose] = useState<Entry | null>(null);
  const [revision, refresh] = useState(0);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  useEffect(() => {
    dialog.current?.scrollTo(0, 0);
    dialog.current?.querySelector("h2")?.focus({ preventScroll: true });
  }, [panel]);
  const online = !offsite();
  return (
    <dialog
      ref={dialog}
      className="gc"
      aria-labelledby="gc-title"
      data-cm-explicit-close=""
      data-page={panel}
      onCancel={(e) => e.preventDefault()}
      onPointerMove={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <header>
        <h2 tabIndex={-1} id="gc-title">
          {labels[panel][zh ? 0 : 1]}
        </h2>
        {panel === "library" && online && (
          <button type="button" className="gl-create" onClick={() => switchTo("new")}>
            {zh ? "＋ 制作素材" : "+ Create"}
          </button>
        )}
        <button
          type="button"
          aria-label={zh ? "返回玻璃" : "Back to glass"}
          onClick={() => {
            if (panel === "new") switchTo("library");
            else close();
          }}
        >
          <X size={22} />
        </button>
      </header>
      {!online && panel !== "library" ? (
        <Offline zh={zh} />
      ) : (
        <>
          {(panel === "publish" || panel === "festival") && (
            <Publish
              key={panel}
              {...props}
              done={(id) => {
                setLatest(id);
                switchTo("gallery");
              }}
            />
          )}
          {panel === "style" && <Style {...props} />}
          {panel === "gallery" && (
            <>
              <div className="gc-sub">
                <span>
                  {latest
                    ? zh
                      ? "已发布到作品墙"
                      : "Shared"
                    : zh
                      ? "同一公网 IP 对每件作品可投一票。"
                      : "One vote per public IP per work."}
                </span>
                <button type="button" onClick={() => refresh((v) => v + 1)}>
                  {zh ? "刷新" : "Refresh"}
                </button>
              </div>
              <List<Work>
                key={revision}
                url="works"
                zh={zh}
                render={(w) => <WorkCard key={w.id} zh={zh} work={w} focus={w.id === latest} />}
                empty={zh ? "还没有作品。来留下第一块玻璃吧。" : "Be the first to share a glass."}
              />
            </>
          )}
          {panel === "library" && (
            <Library {...props} shared={picked ? externalPiece(picked) : undefined}>
              {!online ? (
                <Offline zh={zh} />
              ) : (
                <List<Entry>
                  url="props"
                  zh={zh}
                  render={(p) => (
                    <button
                      key={p.id}
                      className="gc-tile"
                      type="button"
                      aria-pressed={p.id === picked?.id}
                      onClick={() => choose(p)}
                    >
                      <img loading="lazy" width={120} height={96} src={artUrl(p.id)} alt="" />
                      <span>{p.name}</span>
                      <small>{p.kind === "ai" ? "AI" : zh ? "社区创作" : "Community"}</small>
                    </button>
                  )}
                  empty={
                    zh ? "画一个道具或上传一张图，分享给大家。" : "Draw a prop or upload an image to share."
                  }
                />
              )}
            </Library>
          )}
          {panel === "new" && (
            <Maker
              zh={zh}
              done={(p) => {
                choose(p);
                props.setShelf("shared");
                switchTo("library");
              }}
            />
          )}
        </>
      )}
      {panel !== "library" && (
        <button className="gc-back" type="button" onClick={close}>
          <ArrowLeft size={16} />
          {zh ? "回到玻璃" : "Back to glass"}
        </button>
      )}
    </dialog>
  );
}
