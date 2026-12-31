import { useEffect, lazy, Suspense, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal, flushSync } from "react-dom";
import { ArrowDown, ArrowUp, ArrowLeft, PaintBrush, X } from "@phosphor-icons/react/ssr";
import type { mount } from "../glass/mount";
import { season } from "../../new-year/season";
import source from "./poem.txt?raw";
import "./poem.css";
import "./community.css";
import { restore, persist, currentEdits, type Panel } from "./draft";
import type { Piece } from "./objects";
import { usesPicture } from "./share";
import type { Shelf, StyleId } from "./looks";
import { Camera, Sparkle, Broom, SquaresFour, UploadSimple, PlusCircle } from "@phosphor-icons/react/ssr";
import { GlassCamera } from "../camera/GlassCamera";
import { Wipe } from "./Wipe";
const Community = lazy(() => import("./Community"));

const Studio = lazy(() => import("./Studio"));
const lines = source.trimEnd().split("\n");
const breaks = new Set([2, 5, 9, 12, 14, 18, 21, 24, 27, 35, 39, 44, 46, 51, 53, 56, 62, 65]);
type Props = {
  host: HTMLDivElement;
  open: boolean;
  cameraAvailable: boolean;
  festival: boolean;
  zh: boolean;
  pane: RefObject<HTMLDivElement | null>;
  controller: RefObject<ReturnType<typeof mount> | null>;
  leave: () => void;
};
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Only the inner dock travels. Its parent is an untransformed CSS slot, so
// an interrupted flight can supply a starting point but never a destination.
function glide(dock: HTMLElement, from: DOMRect, duration: number, home?: DOMRect) {
  const slot = dock.parentElement!.getBoundingClientRect();
  if (calm() || !slot.width || !from.width || home?.width === 0) return null;
  const pose = (box: DOMRect) => ({
    transform: `translate(${box.left - slot.left}px, ${box.top - slot.top}px) scale(${box.width / slot.width})`,
  });
  return dock.animate([pose(from), home ? pose(home) : { transform: "none" }], {
    duration,
    easing: "cubic-bezier(.22,.68,.19,1)",
  });
}

export default function GlassPoem({
  open,
  festival,
  cameraAvailable,
  host,
  zh,
  pane,
  controller,
  leave,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const home = useRef<HTMLElement | null>(null);
  const flight = useRef<Animation | null>(null);
  const previous = useRef<DOMRect | null>(null);
  const dock = useRef<HTMLDivElement>(null);
  const reader = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLSpanElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [history, setHistory] = useState(restore);
  const [extra, setExtra] = useState<Piece[]>([]);
  function queuePieces(fresh: Piece[]) {
    if (!fresh.length) return;
    setExtra((items) =>
      Array.from(new Map([...fresh, ...items].map((m) => [m.id, m])).values()).slice(0, 32),
    );
  }
  const [shelf, setShelf] = useState<Shelf>("face");
  const [theme, setTheme] = useState<StyleId>();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [wiping, setWiping] = useState(false);
  const [notice, setNotice] = useState("");
  const dirty = currentEdits(history).some((e) => e.type !== "wipe");
  useEffect(() => {
    if (persist(history)) return;
    const timer = setTimeout(
      () =>
        setNotice(
          zh ? "浏览器空间不足，关闭标签页后可能丢失创作。" : "Local storage unavailable. Download a copy.",
        ),
      0,
    );
    return () => clearTimeout(timer);
  }, [history, zh]);
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (e.key === "cmi-glass-v2") setHistory(restore());
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(id);
  }, [notice]);
  const [shooting, setShooting] = useState<"read" | "play">();
  const photo = useRef<HTMLButtonElement>(null);
  const [playing, setPlaying] = useState(festival);
  const [fest] = useState(() => festival || ["invitation", "celebration"].includes(season(Date.now())));
  const [leaving, setLeaving] = useState(false);
  const [visited, setVisited] = useState(festival);
  const [end, setEnd] = useState(false);

  useLayoutEffect(() => {
    if (!open) return;
    const modal = dialog.current!;
    modal.removeAttribute("data-leaving");
    const surface = pane.current!;
    const origin = surface.parentElement!;
    home.current = origin;
    const before = origin.getBoundingClientRect();
    const focus = origin.parentElement?.querySelector<HTMLButtonElement>(".cm-read");
    // The poster, WebGL canvas and all drawing layers stay in the same pane.
    modal.showModal();
    dock.current!.appendChild(surface);
    flight.current = glide(dock.current!, before, 920);
    reader.current!.focus({ preventScroll: true });

    // On rotation the old viewport coordinates no longer apply. Finishing
    // also completes a pending close instead of leaving the dialog locked.
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const finish = () => flight.current?.finish();
    window.addEventListener("resize", finish);
    motion.addEventListener("change", finish);
    const light = controller;
    return () => {
      window.removeEventListener("resize", finish);
      motion.removeEventListener("change", finish);
      flight.current?.cancel();
      flight.current = null;
      previous.current = null;
      home.current = null;
      light.current?.reset();
      origin.appendChild(surface);
      modal.close();
      focus?.focus({ preventScroll: true });
    };
  }, [pane, controller, open]);

  useLayoutEffect(() => {
    if (!open || !previous.current) return;
    flight.current = glide(dock.current!, previous.current, 650);
    previous.current = null;
    (playing || wiping ? toggle : reader).current?.focus({ preventScroll: true });
  }, [open, playing, wiping]);

  function close() {
    const modal = dialog.current!;
    if (modal.hasAttribute("data-leaving")) return;
    modal.setAttribute("data-leaving", "");
    setLeaving(true);
    setShooting(undefined);
    const done = () => {
      setLeaving(false);
      setPlaying(festival);
      setWiping(false);
      setPanel(null);
      leave();
    };
    const target = home.current!.getBoundingClientRect();
    const from = dock.current!.getBoundingClientRect();
    flight.current?.cancel();
    previous.current = null;
    const back = glide(dock.current!, from, 560, target);
    flight.current = back;
    if (!back) return done();
    // Reattach before painting the first frame without the closing transform.
    void back.finished.then(
      () => {
        if (flight.current === back) flushSync(done);
      },
      () => {}, // cancelled on unmount
    );
  }

  function change(mode: "read" | "play" | "wipe") {
    if (dialog.current!.hasAttribute("data-leaving")) return;
    previous.current = dock.current!.getBoundingClientRect();
    flight.current?.cancel();
    flight.current = null;
    if (mode === "play") setVisited(true);
    setWiping(mode === "wipe");
    setPlaying(mode === "play");
  }

  function finishPhoto() {
    if (shooting === "play") change("play");
    setShooting(undefined);
    requestAnimationFrame(() => photo.current?.focus({ preventScroll: true }));
  }

  function step() {
    const r = reader.current!;
    r.scrollTo({
      top: end ? 0 : r.scrollTop + r.clientHeight * 0.67,
      behavior: calm() ? "instant" : "smooth",
    });
  }

  const title = zh ? "读诗" : "Read poem";
  const tip = zh ? "玩玻璃" : "Play with glass";
  const next = end ? (zh ? "回到开头" : "Back to start") : zh ? "继续读" : "Read on";
  return createPortal(
    <dialog
      data-cm-explicit-close=""
      className="gp"
      ref={dialog}
      aria-label={zh ? "玻璃与诗" : "Glass and poetry"}
      data-mode={playing || wiping ? "play" : "read"}
      data-visited={visited || undefined}
      data-shooting={shooting}
      onCancel={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onWheel={(e) => {
        if (!open || playing || wiping || panel || e.ctrlKey || reader.current!.contains(e.target as Node))
          return;
        reader.current!.scrollTop += e.deltaY * (e.deltaMode === 1 ? 22 : 1);
      }}
      onPointerMove={(e) => {
        if (calm() || e.pointerType !== "mouse" || e.buttons === 1) return;
        const box = dock.current!.getBoundingClientRect();
        const clip = (x: number) => Math.max(-1, Math.min(1, x * 2.4 - 1.2));
        controller.current?.aim(
          clip((e.clientX - box.left) / box.width),
          -clip((e.clientY - box.top) / box.height),
        );
      }}
      onPointerLeave={() => controller.current?.reset()}
    >
      <button type="button" className="gp-close" aria-label={zh ? "关闭" : "Close"} onClick={close}>
        <X size={23} weight="light" aria-hidden="true" />
      </button>
      {shooting && (
        <button
          type="button"
          className="gp-photo-back"
          aria-label={zh ? "退出拍照" : "Back"}
          onClick={finishPhoto}
        >
          <ArrowLeft size={19} />
          {zh ? "退出拍照" : "Back"}
        </button>
      )}
      <div className="gp-layout">
        <div className="gp-page" hidden={playing || wiping}>
          <div
            className="gp-poem"
            ref={reader}
            role="region"
            aria-label={zh ? "诗歌全文" : "Poem in Chinese"}
            lang="zh-CN"
            tabIndex={0}
            onScroll={(e) => {
              const r = e.currentTarget;
              const part = r.scrollTop / Math.max(1, r.scrollHeight - r.clientHeight);
              progress.current!.style.transform = "scaleX(" + Math.max(0.045, part) + ")";
              setEnd(part >= 0.998);
            }}
          >
            <div className="gp-lines">
              {lines.map((line, index) => (
                <p key={index} className={breaks.has(index) ? "gp-stanza" : undefined}>
                  {line}
                </p>
              ))}
            </div>
          </div>
          <button className="gp-next" type="button" onClick={step} aria-label={next} title={next}>
            {end ? <ArrowUp size={19} /> : <ArrowDown size={19} />}
            <span className="gp-track">
              <span ref={progress} />
            </span>
          </button>
        </div>
        <div className="gp-side">
          <div className="gp-art">
            <div className="gp-dock" ref={dock} />
          </div>
          {wiping ? (
            <button type="button" ref={toggle} className="gp-toggle" onClick={() => change("read")}>
              <ArrowLeft size={18} />
              {title}
            </button>
          ) : shooting && open && !leaving ? (
            <div className="gp-photo-dock">
              <GlassCamera
                zh={zh}
                controller={controller}
                host={host}
                reader={reader}
                cameraAvailable={cameraAvailable}
                done={finishPhoto}
              />
            </div>
          ) : (
            <div className="gp-links">
              <button
                type="button"
                className="gp-camera-button"
                ref={photo}
                aria-label={zh ? "拍照" : "Camera"}
                onClick={() => {
                  setShooting(playing ? "play" : "read");
                  if (playing) change("read");
                }}
              >
                <Camera size={20} weight="fill" />
                <span>{zh ? "拍照" : "Camera"}</span>
              </button>
              <button
                type="button"
                ref={toggle}
                className="gp-toggle"
                aria-label={playing ? title : tip}
                onClick={() => change(playing ? "read" : "play")}
              >
                {playing ? <ArrowLeft size={18} /> : <PaintBrush size={19} weight="duotone" />}
                {playing ? title : tip}
              </button>
              {!playing && (
                <>
                  <button type="button" className="gp-wipe" onClick={() => change("wipe")}>
                    <Broom size={18} />
                    {zh ? "擦玻璃" : "Clean"}
                  </button>
                  <button type="button" className="gp-wall" onClick={() => setPanel("gallery")}>
                    <SquaresFour size={18} />
                    {zh ? "作品墙" : "Gallery"}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
        {wiping && (
          <Wipe
            host={host}
            zh={zh}
            history={history}
            commit={(stroke) => setHistory((items) => [...items, stroke])}
            finish={() => {
              setHistory([]);
              change("read");
              setNotice(zh ? "玻璃已擦净，已发布的作品会保留。" : "Clean. Published pieces are unchanged.");
            }}
          />
        )}
        {playing && (
          <div className="gp-community-bar" data-festival={fest || undefined}>
            <button type="button" onClick={() => setPanel("style")}>
              <Sparkle size={18} />
              {zh ? "一句话搭配" : "Style"}
            </button>
            <button type="button" onClick={() => setPanel("library")}>
              <PlusCircle size={18} />
              {zh ? "素材库" : "Props"}
            </button>
            <button type="button" onClick={() => setPanel("gallery")}>
              <SquaresFour size={18} />
              {zh ? "作品墙" : "Gallery"}
            </button>
            <button type="button" className="gp-share" disabled={!dirty} onClick={() => setPanel("publish")}>
              <UploadSimple size={18} />
              {zh ? "发布作品" : "Publish"}
            </button>
            {fest && (
              <button
                type="button"
                className="gp-festival"
                disabled={!dirty}
                onClick={() => setPanel("festival")}
              >
                {zh ? "跨年投稿" : "New Year"}
              </button>
            )}
          </div>
        )}
        {notice && open && (
          <div className="gp-toast" role="status">
            {notice}
          </div>
        )}
        {(visited || dirty) && (
          <Suspense fallback={null}>
            <Studio
              history={history}
              setHistory={setHistory}
              extra={extra}
              browse={(section) => {
                setShelf(section);
                setPanel("library");
              }}
              active={open && playing && !panel}
              zh={zh}
              controller={controller}
              host={host}
            />
          </Suspense>
        )}
        {panel && (
          <Suspense fallback={null}>
            <Community
              panel={panel}
              shelf={shelf}
              toTray={(item) => {
                queuePieces([item]);
                setPanel(null);
                setNotice(zh ? "从下方拖到圆玻璃上" : "Drag from the tray to a circle");
              }}
              setShelf={setShelf}
              theme={theme}
              setTheme={setTheme}
              switchTo={setPanel}
              controller={controller}
              host={host}
              zh={zh}
              close={() => setPanel(null)}
              apply={(matches, msg) => {
                setHistory((items) => [
                  ...items,
                  { type: "style", fits: matches.map((m) => ({ ...m, type: "wear" })) },
                ]);
                const fresh = matches.map((m) => m.item).filter((m) => usesPicture(m.id));
                queuePieces(fresh);
                setPanel(null);
                setNotice(msg);
              }}
            />
          </Suspense>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
