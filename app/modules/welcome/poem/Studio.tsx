import {
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type PointerEvent,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import {
  ArrowCounterClockwise,
  CaretLeft,
  CaretRight,
  CoatHanger,
  DownloadSimple,
  Eyedropper,
  Eraser,
  PenNib,
  PaintBrush,
  Smiley,
  Trash,
} from "@phosphor-icons/react/ssr";
import type { mount } from "../glass/mount";
import { makeInk } from "./ink";
import { currentEdits } from "./draft";
import { maskWear, wornMasks } from "./marks";
import { usesPicture } from "./share";
import { looks, type Shelf } from "./looks";
import {
  cx,
  cy,
  collections,
  colors,
  coords,
  faces,
  headAt,
  outfit,
  propUrl,
  type Edit,
  type Pen,
  type Point,
  type Piece,
  type Tool,
  type Wear,
} from "./objects";
import { saveGlass } from "./save";
import "./studio.css";

type Props = {
  history: Edit[];
  setHistory: React.Dispatch<React.SetStateAction<Edit[]>>;
  extra: Piece[];
  browse: (section: Shelf) => void;
  active: boolean;
  zh: boolean;
  host: HTMLElement;
  controller: RefObject<ReturnType<typeof mount> | null>;
};
const tabs = [
  ["emoji", "表情", "Faces", Smiley],
  ["dye", "滴色", "Drops", Eyedropper],
  ["costume", "装扮", "Dress", CoatHanger],
  ["draw", "画笔", "Draw", PaintBrush],
] as const;
const compact = () => window.innerWidth < 600;
function subscribe(listener: () => void) {
  window.addEventListener("resize", listener);
  return () => window.removeEventListener("resize", listener);
}
function colorStyle(color: string) {
  return { "--paint": color } as CSSProperties;
}

function Item({ item }: { item: Piece }) {
  return item.slot === "face" && !usesPicture(item.id) ? (
    <span className="gp-emoji" aria-hidden="true">
      {item.id}
    </span>
  ) : (
    <img draggable="false" src={propUrl(item.id)} alt="" />
  );
}

function Pipette({ color }: { color: string }) {
  return (
    <span className="gp-pipette" style={colorStyle(color)} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

function Dress({ piece }: { piece: Wear }) {
  const { head, item } = piece;
  return (
    <img
      className="gp-prop"
      alt=""
      src={propUrl(item.id)}
      draggable="false"
      data-head={head}
      data-prop={item.id}
      style={{
        left: (cx[head] + (item.dx ?? 0)) / 9 + "%",
        top: item.y / 6 + "%",
        width: item.width / 9 + "%",
      }}
    />
  );
}

type Drag = {
  pointer: number;
  x: number;
  y: number;
  item?: Piece;
  color?: string;
};

export default function Studio({ history, setHistory, extra, active, zh, host, controller, browse }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const ink = useRef<ReturnType<typeof makeInk> | null>(null);
  const pen = useRef<{ pointer: number; edit: Pen; stylus: boolean } | null>(null);
  const redraw = useRef(0);
  const [erase, setErase] = useState(false);
  const [penOnly, setPenOnly] = useState(false);
  const lastPen = useRef(-Infinity);
  const touchCapable =
    typeof window !== "undefined" &&
    (navigator.maxTouchPoints > 0 ||
      "ontouchstart" in window ||
      window.matchMedia("(any-pointer: coarse)").matches);
  const drag = useRef<Drag | null>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const [tool, setTool] = useState<Tool>("emoji");
  const [group, setGroup] = useState(0);
  const [page, setPage] = useState(0);
  const [chosen, setChosen] = useState<Piece>(faces[0]);
  const [color, setColor] = useState<string>(colors[0][0]);
  const [size, setSize] = useState(7);
  const [over, setOver] = useState(-1);
  const recentProps = extra.filter((item) => item.slot !== "face");
  const expressions = [...extra.filter((item) => item.slot === "face"), ...faces];
  const groups = recentProps.length
    ? [...collections, { zh: "最近", en: "Recent", items: recentProps }]
    : collections;
  // After leaving the library, keep the freshly chosen artwork ready for a second circle.
  const [lastTray, setLastTray] = useState(extra);
  if (lastTray !== extra) {
    setLastTray(extra);
    const next = extra[0];
    if (next) {
      setTool(next.slot === "face" ? "emoji" : "costume");
      if (next.slot !== "face") setGroup(collections.length);
      setPage(0);
      setChosen(next);
    }
  }
  const [failed, setFailed] = useState(false);
  const [dragging, setDragging] = useState(false);
  // Preview a hovering face inside the lens, including during a touch drag.
  const preview = active && dragging && over >= 0 && chosen.slot === "face";
  const tiny = useSyncExternalStore(subscribe, compact, () => false);
  const limit = tiny ? 4 : 8;
  const edits = history.slice(history.findLastIndex((e) => e.type === "clear") + 1);
  const wearing = outfit(edits);
  const sticker = tool === "emoji" || tool === "costume";
  const gallery = tool === "emoji" ? expressions : (groups[group] ?? groups[0]).items;
  const pages = Math.ceil(gallery.length / limit);
  const current = Math.min(page, pages - 1);
  const visible = gallery.slice(current * limit, (current + 1) * limit);
  const message = {
    emoji: zh ? "把表情拖进圆玻璃，再放一次就能取下" : "Drag a face to a circle. Repeat to remove.",
    costume: zh ? "把道具拖到圆脑袋上，再放一次就能取下" : "Dress a circle. Repeat to remove.",
    draw: erase
      ? zh
        ? "橡皮只擦笔迹和染色，保留表情和装扮"
        : "Erase ink and dye, keeping faces and props"
      : color === "#ffffff"
        ? zh
          ? "白色画笔 · 叠画可逐渐提亮"
          : "Layer white strokes to lighten"
        : penOnly
          ? zh
            ? "仅用触控笔绘制 · 轻压细，重压粗"
            : "Pen only · Press for a thicker stroke"
          : zh
            ? "在玻璃上画一笔"
            : "Draw on the glass",
    dye:
      color === "#ffffff"
        ? zh
          ? "滴入白色，柔和晕开并提亮"
          : "Drop white to lighten the surrounding area"
        : zh
          ? "拖动滴管，或轻点玻璃让颜色漫开"
          : "Drag a dropper or tap the glass to release ink",
  };
  const undo = zh ? "撤销" : "Undo",
    reset = zh ? "清空" : "Clear",
    save = zh ? "保存图片" : "Save PNG";
  const previous = zh ? "上一组" : "Previous",
    next = zh ? "下一组" : "Next";

  useLayoutEffect(() => {
    let plane: HTMLCanvasElement | undefined;
    const publish = () => controller.current?.set({ ink: plane ? { canvas: plane } : undefined });
    const editor = makeInk(canvas.current!, (surface) => {
      plane = surface;
      publish();
    });
    ink.current = editor;
    // If initialization or context restoration finishes after the first edit,
    // present the same sheet that is already visible over the static poster.
    const observer = new MutationObserver(publish);
    observer.observe(host.parentElement!.querySelector(":scope > canvas")!, {
      attributeFilter: ["data-ready"],
    });
    return () => {
      cancelAnimationFrame(redraw.current);
      observer.disconnect();
      editor.dispose();
      plane = undefined;
      publish();
      ink.current = null;
    };
  }, [controller, host]);

  useLayoutEffect(() => {
    const start = history.findLastIndex((e) => e.type === "clear") + 1;
    const current = history.slice(start);
    if (preview) current.push({ type: "wear", head: over, item: chosen });
    ink.current?.update(current);
  }, [history, preview, over, chosen]);

  useLayoutEffect(() => {
    const holes = wornMasks(currentEdits(history));
    const order = outfit(history.slice(history.findLastIndex((e) => e.type === "clear") + 1));
    host.querySelectorAll<HTMLElement>(".gp-shine,.gp-prop").forEach((node, i) => {
      const piece = order[i];
      if (piece) maskWear(node, piece, holes.get(piece));
    });
  }, [host, history]);
  function add(edit: Edit) {
    setHistory((items) => [...items, edit]);
    setFailed(false);
  }
  function fit(head: number, item: Piece) {
    const remove = wearing.some((p) => p.head === head && p.item.id === item.id);
    add({ type: "wear", head, item, remove });
  }
  function selectTab(tab: Tool) {
    setTool(tab);
    setPage(0);
    if (tab === "emoji") setChosen(expressions[0]);
    if (tab === "costume") setChosen((groups[group] ?? groups[0]).items[0]);
  }
  function pick(e: PointerEvent<HTMLButtonElement>, item?: Piece, paint?: string) {
    if (!e.isPrimary || e.button !== 0) return;
    if (item) setChosen(item);
    if (paint) setColor(paint);
    drag.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, item, color: paint };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    const start = drag.current;
    if (!start || start.pointer !== e.pointerId) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 5) {
      setOver(-1);
      setDragging(false);
      return;
    }
    const target = coords(host, e.clientX, e.clientY);
    shadow.current!.style.transform = "translate3d(" + e.clientX + "px," + e.clientY + "px,0)";
    setDragging(true);
    setOver(start.item ? headAt(target) : -1);
  }
  function release(e: PointerEvent) {
    const start = drag.current;
    if (!start || start.pointer !== e.pointerId) return;
    drag.current = null;
    setDragging(false);
    setOver(-1);
    if (e.type !== "pointerup" || Math.hypot(e.clientX - start.x, e.clientY - start.y) < 5) return;
    const at = coords(host, e.clientX, e.clientY);
    if (start.item && headAt(at) >= 0) fit(headAt(at), start.item);
    if (start.color && ink.current?.inside(at)) add({ type: "drop", at, color: start.color });
  }
  function samplePoint(sample: globalThis.PointerEvent, box: DOMRect, stylus: boolean): Point {
    const x = Math.round(((sample.clientX - box.left) * 9000) / box.width) / 10;
    const y = Math.round(((sample.clientY - box.top) * 6000) / box.height) / 10;
    if (!stylus) return { x, y };
    const force = sample.pressure > 0 ? Math.min(1, sample.pressure) : 0.45;
    return { x, y, pressure: Math.round(force * 100) / 100 };
  }
  function contact(e: PointerEvent<HTMLDivElement>) {
    const stylus = e.pointerType === "pen";
    const back = stylus && (e.button === 5 || (e.buttons & 32) !== 0);
    if (!e.isPrimary || (!back && e.button !== 0) || sticker) return;
    if (tool === "dye") {
      const at = coords(host, e.clientX, e.clientY);
      if (ink.current?.inside(at)) add({ type: "drop", at, color });
      return;
    }
    // A pen takes precedence over an accidental palm. A second contact
    // must never interrupt an active Apple Pencil stroke.
    if (
      !stylus &&
      (penOnly || pen.current || (e.pointerType === "touch" && e.timeStamp - lastPen.current < 350))
    )
      return;
    if (pen.current?.stylus) return;
    if (stylus) lastPen.current = e.timeStamp;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const at = samplePoint(e.nativeEvent, host.getBoundingClientRect(), stylus);
    const edit: Pen = {
      type: "pen",
      color,
      path: [at],
      width: size,
      ...(erase || back ? { erase: true } : {}),
    };
    pen.current = { pointer: e.pointerId, edit, stylus };
    ink.current?.update([...edits, edit]);
  }
  function trace(e: PointerEvent<HTMLDivElement>) {
    const stroke = pen.current;
    if (!stroke || stroke.pointer !== e.pointerId) return;
    const points = e.nativeEvent.getCoalescedEvents?.();
    const box = host.getBoundingClientRect();
    for (const sample of points?.length ? points : [e.nativeEvent]) {
      const at = samplePoint(sample, box, stroke.stylus);
      const last = stroke.edit.path.at(-1)!;
      if (Math.hypot(last.x - at.x, last.y - at.y) > 0.5) stroke.edit.path.push(at);
    }
    if (!redraw.current)
      redraw.current = requestAnimationFrame(() => {
        redraw.current = 0;
        if (stroke === pen.current) ink.current?.update([...edits, stroke.edit]);
      });
  }
  function finish(e: PointerEvent<HTMLDivElement>) {
    const stroke = pen.current;
    if (!stroke || stroke.pointer !== e.pointerId) return;
    if (stroke.stylus) lastPen.current = e.timeStamp;
    if (e.type === "pointerup") trace(e);
    cancelAnimationFrame(redraw.current);
    redraw.current = 0;
    pen.current = null;
    if (stroke.edit.path.some((p) => ink.current?.inside(p))) add(stroke.edit);
    else ink.current?.update(edits);
  }

  return (
    <>
      {createPortal(
        <>
          <canvas aria-hidden="true" className="gp-ink" ref={canvas} width={1350} height={900} />
          {wearing.map((p) =>
            p.item.slot === "face" ? (
              <i
                aria-hidden="true"
                key={p.head}
                className="gp-shine"
                data-head={p.head}
                data-face={p.item.id}
                style={{ left: cx[p.head] / 9 + "%" }}
              >
                {usesPicture(p.item.id) && (
                  <img
                    key={p.item.id}
                    hidden
                    alt=""
                    src={propUrl(p.item.id)}
                    onLoad={() => ink.current?.refresh()}
                  />
                )}
              </i>
            ) : (
              <Dress key={p.item.slot + p.head} piece={p} />
            ),
          )}
          {active && (
            <div
              className="gp-edit"
              data-tool={tool}
              data-eraser={tool === "draw" && erase ? true : undefined}
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={contact}
              onPointerMove={trace}
              onPointerUp={finish}
              onPointerCancel={finish}
              onLostPointerCapture={finish}
            >
              {sticker &&
                cx.map((x, i) => (
                  <button
                    type="button"
                    key={i}
                    data-target={i}
                    style={{ left: x / 9 + "%", top: cy / 6 + "%" }}
                    className={over === i && !preview ? "gp-over" : undefined}
                    aria-label={
                      zh
                        ? ["左边", "中间", "右边"][i] + "的圆玻璃"
                        : ["Left", "Middle", "Right"][i] + " circle"
                    }
                    onClick={() => fit(i, chosen)}
                  />
                ))}
            </div>
          )}
        </>,
        host,
      )}
      {active && (
        <>
          <div className="gp-tools">
            <div className="gp-hint" role="status">
              <span>{failed ? (zh ? "保存失败，请重试" : "Could not save. Try again.") : message[tool]}</span>
              {sticker && (
                <button
                  type="button"
                  className="gp-all"
                  onClick={() => browse(tool === "emoji" ? "face" : "decor")}
                >
                  {zh ? "全部" : "All"}{" "}
                  {looks.filter((l) => l.section === (tool === "emoji" ? "face" : "decor")).length}
                  <CaretRight size={12} />
                </button>
              )}
            </div>
            <div className="gp-tray">
              <div className="gp-tabs">
                {tabs.map(([key, label, en, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    data-tab={key}
                    aria-pressed={tool === key}
                    onClick={() => selectTab(key)}
                  >
                    <Icon size={19} weight={tool === key ? "duotone" : "regular"} />
                    {zh ? label : en}
                  </button>
                ))}
              </div>
              {tool === "costume" && (
                <div className="gp-groups">
                  {groups.map((entry, i) => (
                    <button
                      key={entry.zh}
                      type="button"
                      aria-pressed={i === group}
                      onClick={() => {
                        setGroup(i);
                        setPage(0);
                        setChosen(entry.items[0]);
                      }}
                    >
                      {zh ? entry.zh : entry.en}
                    </button>
                  ))}
                </div>
              )}
              <div
                className="gp-rack"
                data-tool={tool}
                onPointerMove={move}
                onPointerUp={release}
                onLostPointerCapture={release}
                onPointerCancel={release}
              >
                {sticker ? (
                  <>
                    <button
                      type="button"
                      aria-label={previous}
                      disabled={pages <= 1}
                      className="gp-turn"
                      onClick={() => setPage((current + pages - 1) % pages)}
                    >
                      <CaretLeft size={19} />
                    </button>
                    {visible.map((item) => (
                      <button
                        className="gp-piece"
                        key={item.id}
                        type="button"
                        aria-label={zh ? item.zh : item.en}
                        title={zh ? item.zh : item.en}
                        data-id={item.id}
                        aria-pressed={chosen.id === item.id}
                        onPointerDown={(e) => pick(e, item)}
                        onClick={() => setChosen(item)}
                      >
                        <Item item={item} />
                      </button>
                    ))}
                    <button
                      type="button"
                      aria-label={next}
                      disabled={pages <= 1}
                      className="gp-turn"
                      onClick={() => setPage((current + 1) % pages)}
                    >
                      <CaretRight size={19} />
                    </button>
                  </>
                ) : (
                  <>
                    {colors.map(([value, cn, en]) => (
                      <button
                        key={value}
                        type="button"
                        className="gp-color"
                        data-color={value}
                        aria-pressed={color === value && !(tool === "draw" && erase)}
                        title={zh ? cn : en}
                        aria-label={zh ? cn : en}
                        onPointerDown={(e) => {
                          if (tool === "dye") pick(e, undefined, value);
                        }}
                        onClick={() => {
                          setColor(value);
                          setErase(false);
                        }}
                        style={colorStyle(value)}
                      >
                        {tool === "dye" ? <Pipette color={value} /> : <span />}
                      </button>
                    ))}
                    {tool === "draw" && (
                      <div className="gp-sizes">
                        <button
                          type="button"
                          className="gp-eraser"
                          aria-label={zh ? "橡皮" : "Eraser"}
                          title={zh ? "橡皮" : "Eraser"}
                          aria-pressed={erase}
                          onClick={() => setErase((v) => !v)}
                        >
                          <Eraser size={20} weight="duotone" />
                          {zh ? "橡皮" : "Eraser"}
                        </button>
                        {[3, 7, 15].map((w, i) => (
                          <button
                            key={w}
                            type="button"
                            aria-pressed={size === w}
                            aria-label={
                              erase
                                ? zh
                                  ? ["小橡皮", "中橡皮", "大橡皮"][i]
                                  : ["Small eraser", "Medium eraser", "Large eraser"][i]
                                : zh
                                  ? ["细笔", "中笔", "粗笔"][i]
                                  : ["Thin", "Medium", "Thick"][i]
                            }
                            onClick={() => setSize(w)}
                          >
                            <i style={{ width: w + 2 }} />
                          </button>
                        ))}
                        {touchCapable && (
                          <button
                            type="button"
                            className="gp-penonly"
                            aria-pressed={penOnly}
                            title={zh ? "只接受 Apple Pencil 或触控笔的笔迹" : "Ignore finger drawing"}
                            onClick={() => setPenOnly((v) => !v)}
                          >
                            <PenNib size={17} />
                            {zh ? "仅用笔" : "Pen only"}
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
            <div className="gp-actions">
              <button
                type="button"
                title={undo}
                aria-label={undo}
                disabled={!history.length}
                onClick={() => setHistory((items) => items.slice(0, -1))}
              >
                <ArrowCounterClockwise size={21} />
              </button>
              <button
                type="button"
                title={reset}
                aria-label={reset}
                disabled={!edits.length}
                onClick={() => add({ type: "clear" })}
              >
                <Trash size={20} />
              </button>
              <button
                type="button"
                title={save}
                aria-label={save}
                onClick={() => {
                  setFailed(false);
                  void saveGlass(host, controller.current).catch(() => setFailed(true));
                }}
              >
                <DownloadSimple size={21} />
              </button>
            </div>
          </div>
          <div className="gp-ghost" ref={shadow} aria-hidden="true" hidden={!dragging || preview}>
            <div>{sticker ? <Item item={chosen} /> : <Pipette color={color} />}</div>
          </div>
        </>
      )}
    </>
  );
}
