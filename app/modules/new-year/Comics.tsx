import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowLeft, ArrowRight, BookOpen, MagnifyingGlassMinus, MagnifyingGlassPlus, X } from "@phosphor-icons/react/ssr";
import { eventPath, images } from "./season";

const books = [
  { title: "从买菜开始，玩到明年！", en: "From the market to midnight", pages: 20, part: "上篇" },
  { title: "认识你们的第一天，是这一年的最后一天", en: "My first day with you, the last day of the year", pages: 19, part: "下篇" },
];

function pageUrl(zh: boolean, book: number, page: number) {
  return eventPath + "?book=" + book + "&page=" + page + (zh ? "" : "&lang=en");
}

export function edition(query: string) {
  const search = new URLSearchParams(query);
  const id = search.get("book");
  if (id !== "1" && id !== "2") return null;
  const number = Number(id);
  const book = books[number - 1];
  const p = Number(search.get("page"));
  return { ...book, number, page: Number.isInteger(p) && p > 0 && p <= book.pages ? p : 1 };
}

export function Bookshelf({ zh }: { zh: boolean }) {
  return <section className="nye-shelf" id="comics" aria-label={zh ? "跨年漫画" : "New Year comics"}>
    <h2><BookOpen size={21} aria-hidden />{zh ? "我在清迈的跨年日记" : "My Chiang Mai diary"}</h2>
    <div className="nye-books">
      {books.map((book, i) =>
        <Link key={book.part} to={pageUrl(zh, i + 1, 1)}
          aria-label={zh ? "读漫画" + book.part + "《" + book.title + "》" : "Read part " + (i + 1) + " · " + book.en + " (Chinese)"}>
          <span className="nye-cover">
            <img alt={book.title} src={images + "/books/" + (i + 1) + "-cover.webp"} width={600} height={800} />
          </span>
          <span className="nye-book-cta">
            {zh ? "读" + book.part : "Part " + (i + 1)}
            <small>{book.pages}{zh ? " 页" : " pages"}</small>
            <ArrowRight size={17} weight="bold" aria-hidden />
          </span>
        </Link>)}
    </div>
  </section>;
}

const subscribe = () => () => {};
type Book = NonNullable<ReturnType<typeof edition>>;
export function ComicReader({ book, zh }: { book: Book; zh: boolean }) {
  const navigate = useNavigate();
  // Ordinary page links work immediately. Zoom and keyboard controls require hydration.
  const interactive = useSyncExternalStore(subscribe, () => true, () => false);
  const { number, page, pages } = book;
  const [zoom, setZoom] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const back = eventPath + (zh ? "" : "?lang=en") + "#comics";
  const prev = page > 1 ? pageUrl(zh, number, page - 1) : number === 2 ? pageUrl(zh, 1, books[0].pages) : null;
  const next = page < pages ? pageUrl(zh, number, page + 1) : number === 1 ? pageUrl(zh, 2, 1) : back;
  const zoomLabel = zoom ? (zh ? "缩小" : "Zoom out") : (zh ? "放大" : "Zoom in");
  const leave = zh ? "回到跨年专页" : "Back to the event";

  useLayoutEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.target instanceof HTMLSelectElement) return;
      const dest = e.key === "Escape" ? back : e.key === "ArrowRight" ? next : e.key === "ArrowLeft" ? prev : null;
      if (dest) {
        e.preventDefault();
        void navigate(dest, { replace: true });
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [navigate, back, prev, next]);

  useEffect(() => { frame.current?.scrollTo(0, 0); }, [page, number, zoom]);

  return <main className="nye-reader" lang={zh ? "zh-CN" : "en"}>
    <header>
      <Link to={back} replace aria-label={leave}><X size={24} /></Link>
      <h1>{zh ? book.part + " · " + book.title : book.en}</h1>
      <button type="button" disabled={!interactive} onClick={() => setZoom(!zoom)} aria-label={zoomLabel} title={zoomLabel}>
        {zoom ? <MagnifyingGlassMinus size={25}/> : <MagnifyingGlassPlus size={25}/>}
      </button>
    </header>
    <div className="nye-frame" ref={frame} data-zoom={zoom}
      onTouchStart={e => {
        const t = e.touches[0];
        start.current = !zoom && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
      }}
      onTouchCancel={() => { start.current = null; }}
      onTouchEnd={e => {
        const origin = start.current;
        start.current = null;
        if (!origin || e.touches.length) return;
        const dx = e.changedTouches[0].clientX - origin.x;
        if (Math.abs(dx) < 48 || Math.abs(dx) < 1.6 * Math.abs(e.changedTouches[0].clientY - origin.y)) return;
        const dest = dx > 0 ? prev : next;
        if (dest) void navigate(dest, { replace: true });
      }}>
      <button type="button" disabled={!interactive} aria-label={zoomLabel} onClick={() => setZoom(!zoom)}>
        <img key={number + "-" + page} src={images + "/books/" + number + "-" + (page - 1) + ".webp"}
          width={1440} height={1920} alt={book.title + " · " + page + " / " + pages} draggable={false} />
      </button>
    </div>
    <footer>
      {prev ? <Link replace to={prev}><ArrowLeft weight="bold" />{page === 1 ? (zh ? "上篇" : "Part 1") : (zh ? "上一页" : "Prev")}</Link>
        : <Link replace to={back}><BookOpen />{zh ? "书架" : "Books"}</Link>}
      <label>
        <span aria-live="polite">{page} / {pages}</span>
        <select disabled={!interactive} aria-label={zh ? "跳到第几页" : "Go to page"} value={page}
          onChange={e => void navigate(pageUrl(zh, number, Number(e.target.value)), { replace: true })}>
          {Array.from({ length: pages }, (_, i) => <option value={i + 1} key={i}>{zh ? "第 " + (i + 1) + " 页" : "Page " + (i + 1)}</option>)}
        </select>
      </label>
      <Link replace to={next}>{page < pages ? (zh ? "下一页" : "Next") : number === 1 ? (zh ? "读下篇" : "Part 2") : (zh ? "回专页" : "Finish")}<ArrowRight weight="bold" /></Link>
    </footer>
    <progress aria-label={zh ? "阅读进度" : "Reading progress"} max={pages} value={page}/>
  </main>;
}
