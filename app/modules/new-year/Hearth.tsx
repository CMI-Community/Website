import { useEffect, useRef, type MutableRefObject } from "react";
import { drawFlame, type makeFireSound } from "./pixel-fire";
import { fresh, toast, type Batch } from "./sugar";

type Sound = ReturnType<typeof makeFireSound>;
type Props = {
  heat: number;
  paused?: boolean;
  sticks: number;
  roasting: boolean;
  threaded: boolean;
  sound: MutableRefObject<Sound | undefined>;
  done: () => void;
  colors: string[];
  zh: boolean;
};
export function Hearth(props: Props) {
  const fire = useRef<HTMLCanvasElement>(null),
    skewer = useRef<HTMLButtonElement>(null);
  const state = useRef(props);
  useEffect(() => {
    state.current = props;
  });
  useEffect(() => {
    const el = fire.current!,
      ctx = el.getContext("2d")!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      last = -1,
      next = 1.6,
      clock = 0,
      pop = -2,
      sticks = state.current.sticks;
    function paint(stamp: number) {
      frame = requestAnimationFrame(paint);
      if (document.hidden || state.current.paused || stamp - last < (reduced.matches ? 250 : 68)) return;
      clock += Math.min(0.25, (stamp - last) / 1000);
      last = stamp;
      const { heat, sound, sticks: n } = state.current;
      if (heat > 0 && (clock >= next || n > sticks)) {
        pop = clock;
        next = clock + 2.2 + Math.random() * 6;
        sound.current?.pop();
      }
      sticks = n;
      drawFlame(ctx, reduced.matches ? 1.7 : clock, heat, reduced.matches ? 2 : (clock - pop) / 0.8);
    }
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    if (!props.roasting || !skewer.current) return;
    const node = skewer.current;
    const canvas = node.querySelector("canvas")!;
    const c = canvas.getContext("2d")!;
    const bounds = () => fire.current!.getBoundingClientRect();
    let batches = [fresh(), fresh(), fresh()],
      colors = state.current.colors;
    let x = 0.585,
      y = 0.435,
      drag: number | undefined,
      dx = 0,
      dy = 0,
      stopAt = -1,
      clock = 0,
      frame = 0,
      last = -1;
    function move(a: number, b: number) {
      const r = bounds();
      // Keep a grabbable section of the stick in view on narrow phones.
      x = Math.min(0.96, (innerWidth - r.left) / r.width - 0.25, Math.max(-0.06, a));
      y = Math.min(0.79, Math.max(0.13, b));
    }
    function start(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0 || stopAt !== -1) return;
      const r = bounds();
      drag = e.pointerId;
      dx = e.clientX / r.width - x;
      dy = e.clientY / r.height - y;
      node.setPointerCapture(drag);
    }
    function slide(e: PointerEvent) {
      if (e.pointerId !== drag) return;
      const r = bounds();
      move(e.clientX / r.width - dx, e.clientY / r.height - dy);
    }
    function finish() {
      if (stopAt !== -1) return;
      stopAt = clock;
      state.current.done();
    }
    function lift() {
      drag = undefined;
      if (batches.some((b) => b.lit)) finish();
      else move(0.835, 0.33);
    }
    function release(e: PointerEvent) {
      if (e.pointerId !== drag) return;
      drag = undefined;
      if (batches.some((b) => b.lit) && stopAt < 0 && (x > 0.76 || x < 0.18 || y < 0.28)) finish();
    }
    function toggle() {
      if (x > 0.76) move(0.53, 0.45);
      else lift();
    }
    function key(e: KeyboardEvent) {
      if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        e.stopPropagation();
        move(
          x + (e.key === "ArrowLeft" ? -0.045 : e.key === "ArrowRight" ? 0.045 : 0),
          y + (e.key === "ArrowUp" ? -0.045 : e.key === "ArrowDown" ? 0.045 : 0),
        );
      }
    }
    function click(e: MouseEvent) {
      if (!e.detail) toggle();
    }
    function animate(time: number) {
      frame = requestAnimationFrame(animate);
      if (document.hidden || state.current.paused || time - last < (drag === undefined ? 50 : 16)) return;
      const dt = Math.min(0.09, (time - last) / 1000);
      last = time;
      clock += dt;
      if (stopAt >= 0 && clock - stopAt > 3.5 && drag === undefined) {
        batches = [fresh(), fresh(), fresh()];
        colors = state.current.colors;
        stopAt = -1;
        move(0.84, 0.31);
      }
      if (stopAt >= 0) {
        const speed = 1 - Math.exp(-dt * 6);
        move(x + (0.82 - x) * speed, y + (0.295 - y) * speed);
      }
      node.style.left = x * 100 + "%";
      node.style.top = y * 100 + "%";
      c.clearRect(0, 0, 156, 32);
      c.fillStyle = "#542c21";
      c.fillRect(0, 15, 155, 4);
      c.fillStyle = "#b26731";
      c.fillRect(0, 15, 155, 3);
      c.fillStyle = "#f2ae60";
      c.fillRect(0, 15, 155, 1);
      for (let i = 0; i < 3; i++) {
        const b = batches[i],
          dist = i * 0.163;
        const cx = x + dist * 0.87,
          cy = y + dist * 0.5;
        if (stopAt < 0) {
          const phase = toast(
            b,
            { x: 320 + (cx - 0.5) * 600, y: 334 + (cy - 0.65) * 540 },
            dt * Math.min(1, state.current.heat * 1.6),
          );
          if (phase === "burnt") finish();
        }
        candy(c, 14 + i * 23, b, colors[i], i);
      }
      if (stopAt < 0 && batches.some((b) => b.lit) && (x > 0.84 || x < 0.04 || y < 0.2)) finish();
    }
    node.addEventListener("pointerdown", start);
    node.addEventListener("pointermove", slide);
    node.addEventListener("pointerup", release);
    node.addEventListener("pointercancel", release);
    node.addEventListener("keydown", key);
    node.addEventListener("click", click);
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      node.removeEventListener("pointerdown", start);
      node.removeEventListener("pointermove", slide);
      node.removeEventListener("pointerup", release);
      node.removeEventListener("pointercancel", release);
      node.removeEventListener("keydown", key);
      node.removeEventListener("click", click);
    };
  }, [props.roasting, props.threaded]);
  return (
    <div className="px-hearth" data-out={props.heat === 0}>
      <canvas className="px-fire" ref={fire} width="96" height="96" aria-hidden="true" />
      <img className="px-logs" src="/new-year/2026/pixel/wood.webp" alt="" draggable="false" />
      {props.roasting && (
        <button
          type="button"
          className="px-skewer"
          ref={skewer}
          aria-label={
            props.zh
              ? "拖动糖串靠近或远离火焰，方向键移动，空格收放"
              : "Drag skewer, use arrows or press space to lift"
          }
        >
          <canvas width="156" height="32" />
        </button>
      )}
    </div>
  );
}

function candy(c: CanvasRenderingContext2D, center: number, b: Batch, tint: string, seed: number) {
  const initial = parseInt(tint.slice(1), 16);
  const raw = [initial >> 16, (initial >> 8) & 255, initial & 255];
  for (let y = -12; y <= 12; y++) {
    for (let x = -10; x <= 10; x++) {
      if (Math.pow(Math.abs(x) / 10.7, 4) + Math.pow(Math.abs(y) / 12.8, 4) > 1) continue;
      const r = (Math.sin(x * 129.13 + y * 336.5 + seed * 48.1) * 43758.54) % 1;
      const edge = (y + 12) / 24;
      const heat = Math.max(0, Math.min(1, (b.gold - 0.06) * (0.46 + edge * 0.83 - x * 0.025 + r * 0.26)));
      const dark = Math.min(
        1,
        Math.max(0, (b.scorch * (0.62 + edge * 0.46 - x * 0.022) - 0.37 + heat * 0.5 + r * 0.24) * b.gold),
      );
      const shade =
        (x > 6 ? -29 : x > 4 ? -10 : x < -8 ? -10 : 0) +
        (y < -7 ? 16 : y > 8 ? -14 : 0) +
        (x < -3 && y < -4 ? 11 : 0) +
        r * 7;
      const rgb = raw.map((value, k) => {
        const mixed = value * (1 - heat) + [241, 139, 44][k] * heat;
        return Math.max(
          0,
          Math.min(
            255,
            Math.round((mixed + shade) * (1 - dark) + ([51, 25, 20][k] + r * 13 + shade * 0.23) * dark),
          ),
        );
      });
      c.fillStyle = "rgb(" + rgb.join(",") + ")";
      c.fillRect(center + x, 16 + y, 1, 1);
    }
  }
}
