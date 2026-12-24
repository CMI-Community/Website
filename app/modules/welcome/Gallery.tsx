import { linkWindow } from "./interaction";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, MagnifyingGlassMinus, MagnifyingGlassPlus, X } from "@phosphor-icons/react/ssr";
import { groupLabels, type GalleryItem, type PosterGroup } from "./catalog";
import type { Language } from "./programs";

function PosterImage({ item, lang }: { item: GalleryItem; lang: Language }) {
  const [failed, setFailed] = useState(false);
  return failed ? <span className="cm-no-image">{lang === "zh" ? "图片暂时无法加载，点开查看来源" : "Image unavailable. Open for details."}</span>
    : <img alt={item.label[lang]} src={item.image} loading="lazy" decoding="async" onError={() => setFailed(true)} />;
}

export function Gallery({ items, lang, unavailable }: { items: GalleryItem[]; lang: Language; unavailable: boolean }) {
  const [filter, setFilter] = useState<PosterGroup | "all">("all");
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const start = useRef<number | null>(null);
  const zh = lang === "zh";
  const groups = [...new Set(items.map(p => p.group))];
  const visible = filter === "all" ? items : items.filter(p => p.group === filter);
  const current = visible[index];
  const move = (delta: number) => {
    setZoom(false);
    setIndex(i => (i + delta + visible.length) % visible.length);
  };
  const zoomLabel = zoom ? (zh ? "缩小" : "Zoom out") : zh ? "放大" : "Zoom in";
  return <section id="posters" className="cm-wrap cm-gallery">
    <div className="cm-section-title">
      <h2>{zh ? "活动海报" : "Event posters"} {items.length > 0 && <sup>{items.length}</sup>}</h2>
      {groups.length > 1 && <div className="cm-filters" role="group" aria-label={zh ? "筛选海报" : "Filter posters"}>
        {(["all", ...groups] as const).map(group => <button key={group} type="button" aria-pressed={filter === group}
          onClick={() => { setFilter(group); setIndex(0); }}>
          {group === "all" ? (zh ? "全部" : "All") : groupLabels[group][lang]}
        </button>)}
      </div>}
    </div>
    {unavailable && <p role="status">{zh ? "部分档案暂时无法读取，请稍后再试。" : "Some records are unavailable. Please try again later."}</p>}
    {!items.length && !unavailable && <p>{zh ? "暂时还没有公开海报，欢迎联系我们了解活动。" : "No posters have been published yet. Contact us for details."}</p>}
    <div className="cm-poster-grid">
      {visible.map((p, i) => <button className="cm-poster" key={p.id} type="button" aria-label={(zh ? "查看海报 · " : "View poster · ") + p.label[lang]} onClick={() => {
        setZoom(false); setIndex(i); setOpen(true); dialog.current?.showModal();
      }}>
        <span className="cm-poster-mat"><PosterImage item={p} lang={lang} /></span>
        <span className="cm-caption">{p.label[lang]}</span>
        {groups.length > 1 && <small>{groupLabels[p.group][lang]}</small>}
      </button>)}
    </div>
    <dialog className="cm-modal cm-viewer" ref={dialog} aria-label={zh ? "海报详情" : "Poster viewer"} onClose={() => setOpen(false)}
      onClick={e => { if (e.target === dialog.current) dialog.current?.close(); }}
      onKeyDown={e => {
        if (zoom) return;
        if (e.key === "ArrowRight") move(1);
        if (e.key === "ArrowLeft") move(-1);
      }}>
      {open && current && <div className="cm-view-frame">
        <header>
          <span aria-live="polite">{index + 1} / {visible.length}</span>
          <button type="button" className="cm-icon-button" onClick={() => setZoom(!zoom)} aria-label={zoomLabel}>
            {zoom ? <MagnifyingGlassMinus size={23} /> : <MagnifyingGlassPlus size={23} />}
          </button>
          <button type="button" className="cm-icon-button" onClick={() => dialog.current?.close()} aria-label={zh ? "关闭海报" : "Close poster"}><X size={23}/></button>
        </header>
        <div className="cm-zoom-box" data-zoom={zoom} key={current.id}
          onTouchStart={e => { start.current = e.touches.length === 1 && !zoom ? e.touches[0].clientX : null; }}
          onTouchEnd={e => {
            if (start.current === null) return;
            const x = e.changedTouches[0].clientX - start.current;
            if (Math.abs(x) > 52) move(x < 0 ? 1 : -1);
            start.current = null;
          }}>
          <button type="button" onClick={() => setZoom(!zoom)} aria-label={zoomLabel}><PosterImage item={current} lang={lang} /></button>
        </div>
        <footer>
          <button type="button" className="cm-icon-button" disabled={visible.length < 2} onClick={() => move(-1)} aria-label={zh ? "上一张" : "Previous poster"}><ArrowLeft size={23} /></button>
          <div><b>{current.label[lang]}</b>
            {current.source && <a href={current.source} {...linkWindow(current.source)}>{zh ? "打开活动原文" : "Original event post"} <ArrowUpRight size={15} /></a>}</div>
          <button type="button" className="cm-icon-button" disabled={visible.length < 2} onClick={() => move(1)} aria-label={zh ? "下一张" : "Next poster"}><ArrowRight size={23} /></button>
        </footer>
      </div>}
    </dialog>
  </section>;
}
