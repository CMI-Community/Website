import { useLayoutEffect, useCallback, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { Broom } from "@phosphor-icons/react/ssr";
import silhouette from "./silhouette.svg?raw";
import { coords, type Edit, type Rub } from "./objects";
import { currentEdits, persist } from "./draft";
import { cut, frame } from "./marks";

type Props = {
  host: HTMLElement;
  zh: boolean;
  history: Edit[];
  commit: (stroke: Rub) => void;
  finish: () => void;
};
const width = 900,
  height = 600;
function buffer() {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c.getContext("2d", { willReadFrequently: true })!;
}
// Count actual glass pixels and the outside edges of worn accessories.
// Empty corners and the opening in the C never contribute to progress.
function remaining(ctx: CanvasRenderingContext2D) {
  const bytes = ctx.getImageData(0, 0, width, height).data;
  let left = 0,
    first = -1;
  for (let i = 3; i < bytes.length; i += 4)
    if (bytes[i] > 0) {
      left++;
      if (first === -1) first = (i - 3) / 4;
    }
  return { left, first };
}
function coverage(host: HTMLElement, history: Edit[]) {
  const ctx = buffer(),
    edits = currentEdits(history);
  for (const [, d] of silhouette.matchAll(/ d="([^"]+)"/g)) ctx.fill(new Path2D(d));
  const images = Array.from(host.querySelectorAll<HTMLImageElement>(".gp-prop"));
  function place(e: Extract<Edit, { type: "wear" }>) {
    const { x, y, width: w, height: h } = frame(e);
    const source = images.find((el) => el.dataset.prop === e.item.id && Number(el.dataset.head) === e.head);
    if (source?.naturalWidth) ctx.drawImage(source, x, y, w, h);
    else if (e.item.slot === "face") {
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, w / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const e of edits) if (e.type === "wear" && e.item.slot !== "face") place(e);
  const total = remaining(ctx).left;
  let rubbed = false,
    newMarks = false;
  for (const e of edits) {
    if (e.type === "wipe") {
      cut(ctx, e.path);
      rubbed = true;
    } else if (rubbed && e.type === "wear") place(e);
    else if (rubbed && (e.type === "pen" || e.type === "drop")) newMarks = true;
  }
  // Repainted areas need another pass. Previously cleared glass stays clear.
  const ink = host.querySelector<HTMLCanvasElement>(".gp-ink");
  if (newMarks && ink) ctx.drawImage(ink, 0, 0, width, height);
  return { ctx, total };
}
export function Wipe({ host, zh, history, commit, finish }: Props) {
  const cloth = useRef<HTMLCanvasElement>(null);
  const draft = useRef<{ pointer: number; stroke: Rub } | null>(null);
  const gauge = useRef<ReturnType<typeof coverage> | null>(null);
  const pending = useRef(0);
  const preview = useRef<CanvasRenderingContext2D | null>(null);
  const [progress, setProgress] = useState(0);
  const read = useCallback(() => {
    const pass = gauge.current;
    if (!pass || !pass.total) return 0;
    const { left, first } = remaining(pass.ctx);
    // A single unwiped pixel keeps the display at 99%.
    const amount = left === 0 ? 100 : Math.max(0, Math.floor((1 - left / pass.total) * 100));
    setProgress(amount);
    const surface = cloth.current!.getContext("2d")!;
    surface.clearRect(0, 0, width, height);
    if (draft.current) {
      // Preview a pass while the pen is down. On release the real layers are cut.
      const mask = (preview.current ??= buffer());
      mask.fillRect(0, 0, width, height);
      cut(mask, draft.current.stroke.path);
      const image = host.parentElement!.querySelector<HTMLImageElement>("picture img");
      surface.fillStyle = "#f5f2ec";
      surface.fillRect(0, 0, width, height);
      if (image?.naturalWidth) surface.drawImage(image, 0, 0, width, height);
      surface.globalCompositeOperation = "destination-out";
      surface.drawImage(mask.canvas, 0, 0);
      surface.globalCompositeOperation = "source-over";
    }
    if (amount > 0 && left) {
      surface.save();
      surface.globalAlpha = 0.065;
      surface.drawImage(pass.ctx.canvas, 0, 0);
      surface.restore();
      if (amount >= 94) {
        surface.beginPath();
        surface.strokeStyle = "#256449bd";
        surface.lineWidth = 2;
        surface.arc(first % width, Math.floor(first / width), 14, 0, 2 * Math.PI);
        surface.stroke();
      }
    }
    return amount;
  }, [host]);
  useLayoutEffect(() => {
    function sync() {
      gauge.current = coverage(host, history);
      if (draft.current) cut(gauge.current.ctx, draft.current.stroke.path);
      read();
    }
    // Studio updates its pigment canvas during layout. Read it after that
    // update when a new stroke has been drawn over an old wipe.
    sync();
    const refresh = requestAnimationFrame(sync);
    const loading = Array.from(host.querySelectorAll<HTMLImageElement>(".gp-prop")).filter(
      (i) => !i.complete,
    );
    for (const img of loading) img.addEventListener("load", sync);
    const save = () => {
      if (draft.current) persist([...history, draft.current.stroke]);
    };
    window.addEventListener("pagehide", save);
    return () => {
      cancelAnimationFrame(refresh);
      cancelAnimationFrame(pending.current);
      pending.current = 0;
      for (const img of loading) img.removeEventListener("load", sync);
      window.removeEventListener("pagehide", save);
    };
  }, [history, host, read]);
  function pass(e: PointerEvent<HTMLCanvasElement>) {
    const job = draft.current;
    if (!job || job.pointer !== e.pointerId) return;
    const path = job.stroke.path;
    const p = coords(host, e.clientX, e.clientY);
    const pos = { x: Math.round(p.x), y: Math.round(p.y) };
    const prev = path.at(-1);
    if (prev && Math.hypot(prev.x - pos.x, prev.y - pos.y) < 2) return;
    path.push(pos);
    if (gauge.current) cut(gauge.current.ctx, prev ? [prev, pos] : [pos]);
    if (!pending.current)
      pending.current = requestAnimationFrame(() => {
        pending.current = 0;
        read();
      });
  }
  function end(e: PointerEvent<HTMLCanvasElement>) {
    const job = draft.current;
    if (!job || job.pointer !== e.pointerId) return;
    if (e.type === "pointerup") pass(e);
    cancelAnimationFrame(pending.current);
    pending.current = 0;
    draft.current = null;
    // Re-evaluate the whole recorded stroke with the same rasterization as
    // reload. Never treat repeated touches or rounded progress as completion.
    gauge.current = coverage(host, history);
    cut(gauge.current.ctx, job.stroke.path);
    if (read() === 100) finish();
    else commit(job.stroke);
  }
  return (
    <>
      {createPortal(
        <canvas
          width={width}
          height={height}
          className="gp-rub"
          ref={cloth}
          aria-label={zh ? "用手指或鼠标擦拭玻璃" : "Rub the glass"}
          onPointerDown={(e) => {
            if (draft.current || !e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            draft.current = { pointer: e.pointerId, stroke: { type: "wipe", path: [] } };
            pass(e);
          }}
          onPointerMove={pass}
          onPointerUp={end}
          onPointerCancel={end}
          onLostPointerCapture={end}
        />,
        host,
      )}
      <div className="gp-clean">
        <p role="status">
          {zh ? "在玻璃上来回擦拭" : "Rub across the glass"} · {progress}%
        </p>
        <button type="button" onClick={finish}>
          <Broom size={19} />
          {zh ? "一键擦净" : "Wipe clean"}
        </button>
        <small>
          {zh
            ? "进度自动保留。擦到 100% 才会清空，作品墙不受影响。"
            : "Progress is saved until 100%. Shared works stay on the wall."}
        </small>
      </div>
    </>
  );
}
