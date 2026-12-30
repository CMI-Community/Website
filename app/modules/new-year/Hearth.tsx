import { useEffect, useRef, type MutableRefObject } from "react";
import { drawFlame, type makeFireSound } from "./pixel-fire";
import { fresh, roastStep, overFire, type Batch, type Step, type Recipe } from "./sugar";

type Sound = ReturnType<typeof makeFireSound>;
type Props = {
  heat: number;
  paused?: boolean;
  sticks: number;
  idle?: boolean;
  roasting: boolean;
  threaded: boolean;
  sound: MutableRefObject<Sound | undefined>;
  done: (recipe: Recipe) => void;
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
    let x = state.current.idle ? 0.84 : 0.358,
      y = state.current.idle ? 0.29 : 0.566,
      started = 0,
      moved = false,
      hot = false,
      lit = false,
      steps: Recipe["steps"] = [],
      drag: number | undefined,
      dx = 0,
      dy = 0,
      stopAt = -1,
      clock = 0,
      frame = 0,
      last = -1;
    // A journal per skewer, never a network write per pointer sample.
    function mark(step: Step) {
      const t = Math.max(steps.at(-1)?.[1] ?? 0, Date.now() - started);
      if (steps.length < 188 || step === "ready" || step === "gold" || step === "burnt" || step === "back")
        steps.push([step, t]);
    }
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
      moved = false;
      dx = e.clientX / r.width - x;
      dy = e.clientY / r.height - y;
      node.setPointerCapture(drag);
    }
    function slide(e: PointerEvent) {
      if (e.pointerId !== drag) return;
      const r = bounds();
      const a = e.clientX / r.width - dx,
        b = e.clientY / r.height - dy;
      if (Math.hypot(a - x, b - y) * r.width > 3) moved = true;
      if (moved) move(a, b);
    }
    function finish(result: Recipe["result"]) {
      if (stopAt !== -1 || !started) return;
      stopAt = clock;
      drag = undefined;
      mark(result);
      node.dataset.phase = result;
      if (result !== "back" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const plate = node.closest(".px-room")?.querySelector(".px-plate");
        if (plate && plate.getBoundingClientRect().width) {
          const tray = plate.getBoundingClientRect(),
            fireRect = bounds();
          const dx = tray.x + tray.width / 2 - (fireRect.left + (x + 0.14) * fireRect.width);
          const dy = tray.y + tray.height * 0.38 - (fireRect.top + (y + 0.08) * fireRect.height);
          node.animate(
            [
              { translate: "0 0", scale: 1 },
              {
                translate: dx * 0.5 + "px " + (dy * 0.45 - fireRect.height * 0.21) + "px",
                scale: 0.79,
                offset: 0.52,
              },
              { translate: dx + "px " + dy + "px", scale: 0.21, opacity: 0 },
            ],
            { duration: 670, easing: "ease-in-out" },
          );
        }
      }
      state.current.done({ start: started, chat: props.threaded, colors, steps, result });
    }
    function release(e: PointerEvent) {
      if (e.pointerId !== drag) return;
      drag = undefined;
      if (!moved && e.type === "pointerup") toggle();
      else if (started && stopAt < 0 && moved) mark("turn");
    }
    function toggle() {
      if (stopAt !== -1) return;
      if (overFire(x, y).some((p) => p > 0.08)) move(0.84, 0.29);
      else move(0.358, 0.566);
    }
    function putAway() {
      if (started && stopAt === -1) finish(lit ? "gold" : "back");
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
      if (stopAt >= 0) {
        if (clock - stopAt < 1.35) return;
        batches = [fresh(), fresh(), fresh()];
        colors = state.current.colors;
        stopAt = -1;
        started = 0;
        lit = hot = false;
        steps = [];
        node.dataset.phase = "idle";
        move(0.84, 0.29);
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
      const near = overFire(x, y).reduce((s, v) => s + v, 0) > 0.09;
      if (near && !started) {
        started = Date.now();
        steps = [["take", 0]];
        colors = state.current.colors;
        node.dataset.phase = "raw";
      }
      if (started && near !== hot) {
        hot = near;
        mark(hot ? "in" : "out");
      }
      const phase = roastStep(batches, x, y, dt * Math.min(1, state.current.heat * 1.6));
      for (let i = 0; i < 3; i++) candy(c, 14 + i * 23, batches[i], colors[i], i);
      if (!lit && phase !== "raw") {
        lit = true;
        mark("ready");
        node.dataset.phase = "ready";
      }
      if (phase === "gold" || phase === "burnt") finish(phase);
    }
    window.addEventListener("pagehide", putAway);
    node.addEventListener("pointerdown", start);
    node.addEventListener("pointermove", slide);
    node.addEventListener("pointerup", release);
    node.addEventListener("pointercancel", release);
    node.addEventListener("keydown", key);
    node.addEventListener("click", click);
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pagehide", putAway);
      putAway();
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
