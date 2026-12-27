import { useState, type ReactNode } from "react";
import { Check, HandGrabbing, MagnifyingGlass, Sparkle, X } from "@phosphor-icons/react/ssr";
import {
  asPiece,
  looks,
  normalize,
  shelves,
  styles,
  topics,
  type Design,
  type Shelf,
  type StyleId,
  type Topic,
} from "./looks";
import { propUrl, type Piece } from "./objects";
import type { Match } from "./share";
import "./library.css";

export type Options = {
  zh: boolean;
  shelf: Shelf;
  setShelf: (value: Shelf) => void;
  toTray: (value: Piece) => void;
  theme?: StyleId;
  setTheme: (value: StyleId | undefined) => void;
};
const sections = {
  face: looks.filter((d) => d.section === "face"),
  decor: looks.filter((d) => d.section === "decor"),
};
const title = (d: Design | Piece, zh: boolean) => (zh ? d.zh : d.en);
export function StylePicker({
  zh,
  theme,
  setTheme,
  auto = false,
  busy = false,
  example = looks[0],
}: Pick<Options, "zh" | "theme" | "setTheme"> & { auto?: boolean; busy?: boolean; example?: Design }) {
  return (
    <div className="gl-styles" role="group" aria-label={zh ? "画风" : "Art style"}>
      {auto && (
        <button type="button" disabled={busy} aria-pressed={!theme} onClick={() => setTheme(undefined)}>
          <Sparkle size={21} />
          {zh ? "自动" : "Auto"}
        </button>
      )}
      {styles.map((s) => (
        <button
          type="button"
          key={s.id}
          data-style={s.id}
          disabled={busy}
          aria-pressed={s.id === (theme ?? (auto ? undefined : "soft"))}
          onClick={() => setTheme(s.id)}
        >
          <img src={propUrl(asPiece(example, s.id).id)} width="46" height="37" alt="" />
          <span>{zh ? s.zh : s.en}</span>
        </button>
      ))}
    </div>
  );
}

function Results({
  items,
  theme,
  picked,
  choose,
  zh,
  reset,
}: {
  items: Design[];
  theme: StyleId;
  picked?: Design;
  choose: (design: Design) => void;
  zh: boolean;
  reset: () => void;
}) {
  const [limit, show] = useState(32);
  return (
    <div className="gl-scroll">
      {items.length === 0 ? (
        <div className="gc-empty">
          <MagnifyingGlass size={32} weight="light" />
          <p>{zh ? "没有找到这个图案，换个关键词试试。" : "No results. Try another word."}</p>
          <button type="button" className="gc-button" onClick={reset}>
            {zh ? "清除搜索" : "Clear search"}
          </button>
        </div>
      ) : (
        <div className="gl-grid">
          {items.slice(0, limit).map((d) => (
            <button
              type="button"
              key={d.code}
              data-design={d.code}
              title={title(d, zh)}
              aria-pressed={d === picked}
              onClick={() => choose(d)}
            >
              <img
                src={propUrl(asPiece(d, theme).id)}
                alt=""
                width={100}
                height={80}
                loading="lazy"
                decoding="async"
                draggable={false}
              />
              <span>{title(d, zh)}</span>
              {d === picked && <Check size={17} weight="bold" />}
            </button>
          ))}
        </div>
      )}
      {items.length > limit && (
        <button type="button" className="gc-button gc-more" onClick={() => show((n) => n + 32)}>
          {zh ? "加载更多" : "Load more"} · {limit} / {items.length}
        </button>
      )}
    </div>
  );
}

export default function Library({
  zh,
  shelf,
  setShelf,
  theme,
  setTheme,
  apply,
  toTray,
  shared,
  children,
}: Options & {
  apply: (matches: Match[], message: string) => void;
  shared?: Piece;
  children: ReactNode;
}) {
  const [filter, setFilter] = useState<Topic>();
  const [query, search] = useState("");
  const [picked, choose] = useState<Design>();
  const style = theme ?? "soft";
  const q = normalize(query);
  const base = shelf === "shared" ? [] : sections[shelf];
  const groups = [...new Set(base.map((d) => d.topic))];
  const items = q
    ? looks
        .filter((d) => d.keywords.some((k) => k.includes(q)))
        .sort((a, b) => Number(b.keywords.includes(q)) - Number(a.keywords.includes(q)))
    : filter
      ? base.filter((d) => d.topic === filter)
      : base;
  const item = shelf === "shared" ? shared : picked && asPiece(picked, style);
  const update = (input: string) => {
    search(input);
    choose(undefined);
    setFilter(undefined);
  };
  const hint = zh ? "搜索表情或装扮" : "Search faces and props";
  return (
    <>
      <div className="gl-nav">
        <div className="gl-shelves" role="group" aria-label={zh ? "素材类别" : "Collections"}>
          {shelves.map((s) => (
            <button
              key={s.id}
              data-shelf={s.id}
              type="button"
              aria-pressed={s.id === shelf && !q}
              onClick={() => {
                setShelf(s.id);
                update("");
              }}
            >
              {zh ? s.zh : s.en}
              {s.id !== "shared" && <small>{sections[s.id].length}</small>}
            </button>
          ))}
        </div>
        {shelf !== "shared" && (
          <div className="gl-search">
            <MagnifyingGlass size={18} />
            <input
              type="text"
              aria-label={hint}
              maxLength={60}
              autoComplete="off"
              placeholder={zh ? "搜索表情、装扮或 emoji" : hint}
              value={query}
              onChange={(e) => update(e.target.value)}
            />
            {query && (
              <button type="button" aria-label={zh ? "清除搜索" : "Clear search"} onClick={() => update("")}>
                <X size={16} />
              </button>
            )}
          </div>
        )}
      </div>
      {shelf === "shared" ? (
        <div className="gl-scroll gl-shared">{children}</div>
      ) : (
        <>
          <StylePicker zh={zh} theme={theme} setTheme={setTheme} example={picked ?? base[0]} />
          <div
            className="gl-topics"
            key={shelf}
            role="group"
            aria-label={zh ? "按主题筛选" : "Filter by topic"}
          >
            {q ? (
              <span role="status">
                {zh
                  ? "全部分类中找到 " + items.length + " 个图案"
                  : items.length + " results across all collections"}
              </span>
            ) : (
              [undefined, ...groups].map((t) => (
                <button
                  type="button"
                  key={t ?? "all"}
                  aria-pressed={t === filter}
                  onClick={() => {
                    setFilter(t);
                    choose(undefined);
                  }}
                >
                  {t ? topics[t][zh ? 0 : 1] : zh ? "全部" : "All"}
                </button>
              ))
            )}
          </div>
          <Results
            key={shelf + ":" + filter + ":" + q}
            items={items}
            picked={picked}
            choose={choose}
            theme={style}
            zh={zh}
            reset={() => update("")}
          />
        </>
      )}
      <footer className="gl-even">
        {item ? (
          <div className="gl-place">
            <img src={propUrl(item.id)} width="49" height="39" alt="" />
            <strong aria-live="polite" title={title(item, zh)}>
              {title(item, zh)}
            </strong>
            <button className="gl-tray" type="button" onClick={() => toTray(item)}>
              <HandGrabbing size={17} />
              {zh ? "放入托盘" : "To tray"}
            </button>
            <div className="gc-fit">
              {(zh ? ["左边", "中间", "右边"] : ["Left", "Middle", "Right"]).map((s, i) => (
                <button
                  type="button"
                  key={i}
                  onClick={() => apply([{ head: i, item }], zh ? "已放到" + s : "Applied")}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <span>{zh ? "选一个图案，再选左边、中间或右边" : "Choose a design, then a circle"}</span>
            {shelf !== "shared" && <small>Fluent Emoji · Noto Emoji</small>}
          </>
        )}
      </footer>
    </>
  );
}
