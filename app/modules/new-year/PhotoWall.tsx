import { useState } from "react";
import { ArrowLeft, ArrowRight, Camera, Trash } from "@phosphor-icons/react/ssr";
import { call, type LiveBoard } from "./board";
import { track } from "./participation-log";
import { useCollection, fallbackArt } from "./collections";
import { archivePrints, wallPhotos, type Print } from "./wall-photos";
import { MemoryUpload } from "./MemoryUpload";
import { Modal } from "./Participation";
import { Captured } from "./PhotoDate";
import { ToScreen } from "./Show";
import "./photo-wall.css";

function Photo({ item, zh }: { item: Print; zh: boolean }) {
  return (
    <img
      loading="lazy"
      ref={(node) => {
        if (node?.complete && !node.naturalWidth) fallbackArt(node);
      }}
      src={item.src}
      alt={item.body || item.author || (zh ? "跨年照片" : "New Year photo")}
      onError={(e) => fallbackArt(e.currentTarget)}
    />
  );
}

export function PhotoWall({
  live,
  zh,
  standalone = false,
  initialMine = false,
}: {
  live: LiveBoard;
  zh: boolean;
  standalone?: boolean;
  initialMine?: boolean;
}) {
  const [mine, choose] = useState(initialMine);
  const [cursors, turn] = useState<number[]>([]);
  const [upload, open] = useState(false);
  const [selected, select] = useState("");
  const [confirm, ask] = useState("");
  const [error, say] = useState("");
  const { page, failed, refresh } = useCollection(
    live.sync === "waiting" ? undefined : "memory",
    mine ? "mine" : "public",
    cursors.at(-1),
  );
  const { photos, total } = wallPhotos(page, live.board?.entries, mine, !cursors.length);
  // Keep the opening prints distinguishable from real contributions and out of personal counts.
  const prints = !mine && !cursors.length ? [...photos, ...archivePrints(zh)] : photos;
  const at = prints.findIndex((p) => p.src === selected);
  const current = prints[at];
  const Heading = standalone ? "h1" : "h2";
  function first(local: boolean) {
    choose(local);
    turn([]);
    select("");
    ask("");
    say("");
    refresh();
  }
  function go(next: number[]) {
    turn(next);
    ask("");
    document.getElementById("photos")?.scrollIntoView({ block: "start" });
  }
  async function remove(p: Print) {
    ask("");
    say("");
    if (!p.mine || p.source === "archive") return;
    try {
      if (p.source === "day") await live.edit(p.id, "remove");
      else {
        await call("/gallery/edit", false, { id: p.id, action: "remove" });
        track("picture:" + p.id);
        void live.refresh();
      }
      first(mine);
    } catch (e) {
      say(e instanceof Error ? e.message : zh ? "撤回失败，请重试。" : "Please try again.");
    }
  }
  return (
    <section
      id="photos"
      className="ny-width ny-section ny-photos"
      aria-label={zh ? "跨年照片墙" : "New Year photo wall"}
    >
      <div className="ny-wall-head" id="gallery">
        <div>
          <div className="ny-eyebrow">
            <i aria-hidden />
            CMI　/　PHOTO WALL　2026
          </div>
          <Heading>{zh ? "跨年照片墙" : "New Year photo wall"}</Heading>
          <p>
            {zh
              ? "今晚的合照，或这一年最想留下的一刻。手机上传，大屏就能看到。"
              : "A photo from tonight or a favourite from the year. Post from your phone and watch it appear on screen."}
          </p>
        </div>
        <div className="ny-tools">
          <button type="button" className="ny-action" onClick={() => open(true)} disabled={!page?.accepting}>
            <Camera size={22} weight="duotone" />
            {page?.accepting === false ? (zh ? "暂停上传" : "Paused") : zh ? "上传照片" : "Add photos"}
          </button>
          <ToScreen scene="photos" zh={zh} />
        </div>
      </div>
      {upload && (
        <MemoryUpload
          zh={zh}
          close={() => open(false)}
          refresh={() => {
            first(false);
            void live.refresh();
          }}
        />
      )}
      <div className="ny-wall-tabs">
        <button type="button" aria-pressed={!mine} onClick={() => first(false)}>
          {zh ? "大家的照片" : "All photos"} {!mine && page && total}
        </button>
        <button type="button" aria-pressed={mine} onClick={() => first(true)}>
          {zh ? "本机投稿" : "On this device"} {mine && page && total}
        </button>
        {!mine && page && !failed && (
          <span role="status">{zh ? "新照片自动上墙" : "Updates automatically"}</span>
        )}
      </div>
      {mine && (
        <p className="ny-owner-note">
          {zh
            ? "这里只显示用当前浏览器上传的照片。手机传的照片，在电脑上点「大家的照片」看。"
            : "Only posts from this browser appear here. Choose All photos to see uploads from other devices."}
        </p>
      )}
      {failed && (
        <p role="status" className="ny-warning">
          {zh ? "正在重新连接照片墙…" : "Reconnecting to the wall…"}
        </p>
      )}
      {error && (
        <p role="alert" className="ny-warning">
          {error}
        </p>
      )}
      <div className="ny-prints" data-count={prints.length}>
        {prints.map((p, i) => (
          <figure key={p.src} data-source={p.source}>
            <button className="ny-print" type="button" onClick={() => select(p.src)}>
              <Photo item={p} zh={zh} />
              <span>
                <b>{p.body || p.author || (zh ? "跨年快乐！" : "Happy New Year!")}</b>
                <small>
                  {p.source === "archive"
                    ? p.author
                    : [
                        p.body && p.author,
                        p.state === "hidden"
                          ? zh
                            ? "已隐藏"
                            : "Hidden"
                          : p.state === "pending"
                            ? zh
                              ? "未公开"
                              : "Private"
                            : !i && !cursors.length
                              ? zh
                                ? "最新上传"
                                : "Latest"
                              : p.mine
                                ? zh
                                  ? "已上墙"
                                  : "Public"
                                : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                </small>
              </span>
            </button>
            {!!p.mine && mine && (
              <div className="ny-tools ny-controls">
                {confirm === p.src ? (
                  <>
                    <button onClick={() => void remove(p)}>
                      {zh ? "确认删除照片和文字" : "Delete photo & caption"}
                    </button>
                    <button onClick={() => ask("")}>{zh ? "取消" : "Cancel"}</button>
                  </>
                ) : (
                  <button onClick={() => ask(p.src)}>
                    <Trash />
                    {zh ? "撤回" : "Withdraw"}
                  </button>
                )}
              </div>
            )}
          </figure>
        ))}
      </div>
      {page && !prints.length && (
        <p className="ny-owner-note">{zh ? "这里暂时没有照片。" : "No photos here yet."}</p>
      )}
      {!!(page?.more || cursors.length) && (
        <div className="ny-tools ny-pagination">
          <button className="ny-link" disabled={!cursors.length} onClick={() => go(cursors.slice(0, -1))}>
            ← {zh ? "上一页" : "Back"}
          </button>
          <span>{cursors.length + 1}</span>
          <button
            className="ny-link"
            disabled={!page?.more}
            onClick={() => go([...cursors, page!.entries.at(-1)!.id])}
          >
            {zh ? "下一页" : "Next"} →
          </button>
        </div>
      )}
      {current && (
        <Modal style="ny-lightbox" title={current.author || "CMI · 2026"} close={() => select("")}>
          <Photo key={current.src} item={current} zh={zh} />
          <p>{current.body}</p>
          <Captured value={current.taken_at} zh={zh} />
          {prints.length > 1 && (
            <div className="ny-tools">
              <button
                aria-label={zh ? "上一张" : "Previous"}
                onClick={() => select(prints[(at + prints.length - 1) % prints.length].src)}
              >
                <ArrowLeft />
              </button>
              <span>
                {at + 1} / {prints.length}
              </span>
              <button
                aria-label={zh ? "下一张" : "Next"}
                onClick={() => select(prints[(at + 1) % prints.length].src)}
              >
                <ArrowRight />
              </button>
            </div>
          )}
        </Modal>
      )}
    </section>
  );
}
