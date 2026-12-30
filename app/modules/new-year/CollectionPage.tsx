import { useState } from "react";
import { ArrowUpRight, ArrowLeft, Heart, Camera, DownloadSimple, StarFour } from "@phosphor-icons/react/ssr";
import { GlassLogo } from "../welcome/GlassLogo";
import { track } from "./participation-log";
import { CollectionEntry } from "./Contribute";
import { call, useBoard, type LiveBoard } from "./board";
import { eventPath } from "./season";
import { Modal } from "./Participation";
import { ToScreen } from "./Show";
import { Captured } from "./PhotoDate";
import { MemoryUpload } from "./MemoryUpload";
import {
  collectionUrl,
  useCollection,
  fileUrl,
  oldPhotos,
  oldPhotoUrl,
  fallbackArt,
  type Collection,
  type Picture,
  type Filter,
} from "./collections";
import "./collection.css";

function Scrapbook({ zh }: { zh: boolean }) {
  return (
    <div className="ny-scrapbook">
      {oldPhotos.slice(0, 3).map(([id, cn, en]) => (
        <figure key={id}>
          <img
            loading="lazy"
            onError={(e) => fallbackArt(e.currentTarget)}
            src={oldPhotoUrl(id)}
            alt={zh ? cn : en}
          />
          <figcaption>{zh ? cn : en}</figcaption>
        </figure>
      ))}
      <Heart weight="duotone" aria-hidden />
      <StarFour weight="fill" aria-hidden />
    </div>
  );
}
export function Invitations({ zh, live }: { zh: boolean; live: LiveBoard }) {
  const memory = useCollection("memory", "public", undefined);
  const logo = useCollection("logo", "public", undefined);
  const pictures = memory.page?.entries ?? [];
  const artwork = logo.page?.entries[0];
  return (
    <aside className="ny-invites ny-width">
      <article>
        <div>
          <div className="ny-eyebrow">CMI　/　2026</div>
          <h2>{zh ? "和 CMI 的幸福瞬间" : "Our happiest moments"}</h2>
          <p>
            {zh
              ? "这一年，哪一张照片你一直舍不得删？"
              : "Which photo from this year do you keep coming back to?"}
          </p>
          <CollectionEntry
            zh={zh}
            kind="memory"
            live={live}
            accepting={memory.page?.accepting}
            refresh={memory.refresh}
          />
          <a href={collectionUrl("memory", zh)}>
            {zh ? "翻相册" : "See album"} {memory.page?.total || ""} <ArrowUpRight />
          </a>
        </div>
        {pictures.length ? (
          <div className="ny-scrapbook">
            {pictures.slice(0, 3).map((p) => (
              <figure key={p.id}>
                <img src={fileUrl(p.id)} alt={p.body} loading="lazy" />
                <figcaption>{p.author || "CMI"}</figcaption>
              </figure>
            ))}
            <Heart weight="duotone" aria-hidden />
            <StarFour weight="fill" aria-hidden />
          </div>
        ) : (
          <Scrapbook zh={zh} />
        )}
      </article>
      <article>
        <div>
          <div className="ny-eyebrow">CMI　/　COSPLAY</div>
          <h2>{zh ? "你的 CMI Logo 创作" : "Your CMI Logo"}</h2>
          <p>{zh ? "给三颗玻璃球换身跨年装。" : "Dress up the glass for midnight."}</p>
          <CollectionEntry
            zh={zh}
            kind="logo"
            live={live}
            accepting={logo.page?.accepting}
            refresh={logo.refresh}
          />
          <a href={collectionUrl("logo", zh)}>
            {zh ? "看创作墙" : "See the wall"} {logo.page?.total || ""} <ArrowUpRight />
          </a>
        </div>
        <img
          loading="lazy"
          src={artwork ? fileUrl(artwork.id) : "/welcome/glass/still-v2.webp"}
          alt={artwork?.body || ""}
        />
      </article>
    </aside>
  );
}
const states = {
  pending: ["未公开", "Private"],
  hidden: ["已隐藏", "Hidden"],
  public: ["已上墙", "Public"],
};
function Card({
  row,
  admin,
  zh,
  view,
  act,
}: {
  row: Picture;
  admin: boolean;
  zh: boolean;
  view: () => void;
  act: (action: "remove" | "hide" | "approve") => void;
}) {
  const [asking, ask] = useState(false);
  return (
    <figure>
      <button type="button" className="ny-thumb" onClick={view}>
        <img src={fileUrl(row.id, admin)} alt={row.body || (zh ? "放大查看" : "Enlarge")} loading="lazy" />
      </button>
      <figcaption>
        {row.body}
        <Captured value={row.taken_at} zh={zh} />
        <small>
          {row.author || (zh ? "匿名" : "Anonymous")}　
          {(admin || !!row.mine) && states[row.state][zh ? 0 : 1]}
        </small>
      </figcaption>
      {(admin || !!row.mine) && (
        <div className="ny-tools ny-controls">
          {admin && (
            <>
              {row.state !== "public" && (
                <button onClick={() => act("approve")}>{row.state === "hidden" ? "重新上墙" : "通过"}</button>
              )}
              {row.state !== "hidden" && <button onClick={() => act("hide")}>隐藏并保留</button>}
              <a href={fileUrl(row.id, true)} download={"CMI-2026-" + row.id + ".jpg"}>
                <DownloadSimple /> 下载
              </a>
            </>
          )}
          {asking ? (
            <>
              <button
                onClick={() => {
                  ask(false);
                  act("remove");
                }}
              >
                {zh ? "确认删除图片和文字" : "Delete photo & caption"}
              </button>
              <button onClick={() => ask(false)}>{zh ? "取消" : "Cancel"}</button>
            </>
          ) : (
            <button onClick={() => ask(true)}>{admin ? "删除" : zh ? "撤回" : "Withdraw"}</button>
          )}
        </div>
      )}
    </figure>
  );
}

function Gallery({
  kind,
  zh,
  admin = false,
  mine = false,
  direct,
}: {
  kind: Collection;
  zh: boolean;
  admin?: boolean;
  mine?: boolean;
  direct?: boolean;
}) {
  const [filter, choose] = useState<Filter>(admin ? "all" : mine ? "mine" : "public");
  const [pages, turn] = useState<number[]>([]);
  const [upload, open] = useState(false);
  const [selected, view] = useState<number>();
  const [error, say] = useState("");
  const { page, failed, refresh } = useCollection(
    admin || direct !== undefined ? kind : undefined,
    filter,
    pages.at(-1),
    admin,
  );
  const row = page?.entries.find((e) => e.id === selected);
  const memory = kind === "memory";
  function first(f: Filter) {
    choose(f);
    turn([]);
    refresh();
  }
  async function action(path: string, data: unknown) {
    say("");
    try {
      await call("/gallery/" + path, admin, data);
      const op = data as { id: number; action?: string };
      if (op.action === "remove") track("picture:" + op.id);
      refresh();
    } catch (e) {
      say(e instanceof Error ? e.message : "请重试");
    }
  }
  const tabs: [Filter, string][] = admin
    ? [
        ["pending", "未公开"],
        ["public", "已上墙"],
        ["hidden", "已隐藏"],
        ["all", "全部"],
      ]
    : [
        ["public", zh ? "大家的投稿" : "Community"],
        ["mine", zh ? "我的投稿" : "My entries"],
      ];
  return (
    <>
      {!admin && memory && (
        <div className="ny-collect-button ny-tools">
          <button className="ny-action" disabled={!page?.accepting} onClick={() => open(true)}>
            <Camera size={20} />
            {zh ? "上传幸福瞬间" : "Share your photos"}
          </button>
          <span>{zh ? "可多选 · 不限总张数" : "Choose as many as you like"}</span>
        </div>
      )}
      {upload && <MemoryUpload zh={zh} refresh={() => first("public")} close={() => open(false)} />}
      <section id="gallery" className="ny-gallery">
        <div className="ny-tools ny-bar">
          <div className="ny-tools">
            {tabs.map(([key, label]) => (
              <button key={key} className="ny-link" aria-pressed={filter === key} onClick={() => first(key)}>
                {label} {key === filter && page?.total}
              </button>
            ))}
          </div>
          {admin && page ? (
            <button
              className="ny-link"
              onClick={() => void action("settings", { kind, accepting: !page.accepting })}
            >
              {page.accepting ? "暂停征集" : "恢复征集"}
            </button>
          ) : (
            !admin && <ToScreen scene={kind} zh={zh} />
          )}
        </div>
        {failed && (
          <p className="ny-warning" role="status">
            {zh ? "暂时没有同步，正在重试。" : "Reconnecting…"}
          </p>
        )}
        {error && (
          <p className="ny-warning" role="alert">
            {error}
          </p>
        )}
        {page && !page.accepting && (
          <p>
            {zh
              ? "目前暂停收稿，已收录的作品仍可查看。"
              : "Submissions are paused. The collection is still here."}
          </p>
        )}
        {page && !page.entries.length && (
          <p className="ny-gallery-empty">
            {filter === "public" && !admin
              ? memory
                ? zh
                  ? "还记得第一次来 CMI，谁给你挪了个座位吗？"
                  : "Who made room for you at your first CMI table?"
                : zh
                  ? "第一件新年装，等你来设计。"
                  : "Design the first New Year outfit."
              : zh
                ? "这里暂时没有投稿。"
                : "Nothing here yet."}
          </p>
        )}
        {page && (
          <div className="ny-album">
            {page.entries.map((r) => (
              <Card
                key={r.id}
                row={r}
                zh={zh}
                admin={admin}
                act={(a) => void action("edit", { id: r.id, action: a })}
                view={() => view(r.id)}
              />
            ))}
          </div>
        )}
        {page && (page.more || pages.length > 0) && (
          <div className="ny-tools ny-pagination">
            <button className="ny-link" disabled={!pages.length} onClick={() => turn(pages.slice(0, -1))}>
              ← {zh ? "上一页" : "Back"}
            </button>
            <span>{pages.length + 1}</span>
            <button
              className="ny-link"
              disabled={!page.more}
              onClick={() => turn([...pages, page.entries.at(-1)!.id])}
            >
              {zh ? "下一页" : "Next"} →
            </button>
          </div>
        )}
        {row && (
          <Modal title={row.author || "CMI · 2026"} style="ny-lightbox" close={() => view(undefined)}>
            <img src={fileUrl(row.id, admin)} alt={row.body} />
            <p>{row.body}</p>
            <Captured value={row.taken_at} zh={zh} />
          </Modal>
        )}
      </section>
    </>
  );
}
export function CollectionDesk({ kind }: { kind: Collection }) {
  return <Gallery key={kind} kind={kind} admin zh />;
}
export function CollectionPage({ kind, zh, mine }: { kind: Collection; zh: boolean; mine: boolean }) {
  const live = useBoard(false, false);
  const memory = kind === "memory";
  return (
    <main className={"ny-collection ny-" + kind}>
      <nav className="ny-width ny-tools">
        <a href={eventPath + (zh ? "" : "?lang=en")}>
          <ArrowLeft /> {zh ? "跨年现场" : "Event"}
        </a>
        <a aria-current={memory ? "page" : undefined} href={collectionUrl("memory", zh)}>
          {zh ? "幸福瞬间" : "Memories"}
        </a>
        <a aria-current={memory ? undefined : "page"} href={collectionUrl("logo", zh)}>
          {zh ? "Logo 创作墙" : "Logo wall"}
        </a>
      </nav>
      {live.notice && (
        <p className="ny-width ny-message" role="status">
          {live.notice}
        </p>
      )}
      <div className="ny-width">
        <section className="ny-collect-hero">
          <div>
            <div className="ny-eyebrow">
              <StarFour weight="fill" /> CMI　/　{memory ? "SHARED ALBUM" : "COSPLAY"}　2026
            </div>
            <h1>
              {memory ? (
                zh ? (
                  <>
                    我和 CMI 的<br />
                    <em>幸福瞬间</em>
                  </>
                ) : (
                  <>
                    Our moments
                    <br />
                    <em>of joy</em>
                  </>
                )
              ) : zh ? (
                <>
                  你的 CMI
                  <br />
                  <em>Logo 创作</em>
                </>
              ) : (
                <>
                  Your CMI
                  <br />
                  <em>Logo art</em>
                </>
              )}
            </h1>
            <p>
              {memory
                ? zh
                  ? "有时候，幸福就是包得歪歪扭扭的饺子，还有坐在旁边陪你包的人。"
                  : "Sometimes happiness is a lopsided dumpling and the person who made it with you."
                : zh
                  ? "给三颗玻璃球戴上帽子，画一道烟花，或者搭配一身只属于你的节日装。"
                  : "Add a hat, draw fireworks or dress the glass up for the night."}
            </p>
            <p>
              {memory
                ? zh
                  ? "翻开相册，选几张 2026 年你和 CMI 的照片。哪怕只写一句，那一天就回来了。"
                  : "Find your 2026 photos with CMI. One sentence can bring a whole day back."
                : zh
                  ? "完成后点「跨年投稿」，预览并确认，就能把这件作品留在这里。"
                  : "Choose New Year in the studio to preview and submit your work."}
            </p>
          </div>
          {memory ? (
            <div>
              <Scrapbook zh={zh} />
              <small>{zh ? "选自 CMI 社区过往相册" : "From the CMI photo archive"}</small>
            </div>
          ) : (
            <div className="ny-maker">
              <GlassLogo zh={zh} festival />
            </div>
          )}
        </section>
        {live.sync === "error" && <p role="status">{zh ? "正在重新连接…" : "Reconnecting…"}</p>}
        <Gallery kind={kind} zh={zh} mine={mine} direct={live.board?.direct} />
      </div>
    </main>
  );
}
