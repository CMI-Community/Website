import { centre, fireAt, fresh, rest, toast, type Point } from "./sugar";
import { skewer } from "./skewer";

export type Phase = "idle" | "away" | "warm" | "hot" | "ready" | "burnt" | "perfect";
export function play(
  surface: HTMLButtonElement,
  next: () => string[],
  show: (p: Phase) => void,
  finish: () => void,
) {
  const layer = surface.querySelector("canvas")!,
    fire = surface.parentElement!.querySelector(".ny-embers canvas")!;
  const g = layer.getContext("2d")!;
  const quiet = matchMedia("(prefers-reduced-motion: reduce)");
  const scale = document.createElement("span");
  let bounds = surface.getBoundingClientRect(),
    logs = fire.getBoundingClientRect(),
    k = 1;
  let aimed: Point = { ...rest },
    pos = { ...rest },
    s = fresh(),
    holding = false,
    mode: Phase = "idle",
    time = 0,
    birth = 0,
    flash = -9,
    end = -1;
  let strand = next(),
    frame = 0,
    last = 0,
    hand: { id: number; start: number; x: number; y: number; drag: boolean; dy: number } | undefined;
  const bar = surface.parentElement!.querySelector(".ny-sugar-track")!;
  bar.appendChild(scale);
  const resize = () => {
    bounds = surface.getBoundingClientRect();
    logs = fire.getBoundingClientRect();
    k = logs.height / 540;
    const density = Math.min(2, devicePixelRatio, 2300 / Math.max(1, bounds.width));
    layer.width = Math.max(1, Math.round(bounds.width * density));
    layer.height = Math.max(1, Math.round(bounds.height * density));
    g.setTransform(
      density * k,
      0,
      0,
      density * k,
      (logs.left - bounds.left) * density,
      (logs.top - bounds.top) * density,
    );
  };
  const observer = new ResizeObserver(resize);
  observer.observe(surface);
  observer.observe(fire);
  resize();
  function phase(p: Phase) {
    if (p === mode) return;
    mode = p;
    show(p);
  }
  function done(result: "burnt" | "perfect") {
    if (end >= 0) return;
    phase(result);
    holding = false;
    hand = undefined;
    end = time;
    aimed = { x: 337, y: 146 };
    finish();
  }
  function pull() {
    if (end >= 0) return;
    if (s.lit) done("perfect");
    else {
      aimed = rest;
      holding = false;
      phase(s.gold > 0 ? "away" : "idle");
    }
  }
  function set(point: Point) {
    if (end >= 0) return;
    holding = true;
    const reach = Math.max(0, bounds.width / 2 / k - 81);
    aimed = {
      x: Math.min(320 + reach, Math.max(320 - reach, point.x)),
      y: Math.max(64, Math.min(475, point.y)),
    };
    if (s.lit && fireAt(aimed) < 0.03) pull();
  }
  function at(e: PointerEvent, dy = 0) {
    return { x: (e.clientX - logs.left) / k, y: (e.clientY - logs.top) / k - dy };
  }
  function down(e: PointerEvent) {
    if (e.button !== 0 || end >= 0 || hand || !e.isPrimary) return;
    e.preventDefault();
    surface.focus({ preventScroll: true });
    if (s.lit) {
      pull();
      return;
    }
    resize();
    const point = at(e),
      sugar = Math.hypot(point.x - pos.x, point.y - pos.y) < 100;
    hand = { id: e.pointerId, start: performance.now(), x: e.clientX, y: e.clientY, drag: false, dy: 0 };
    surface.setPointerCapture(e.pointerId);
    set(sugar ? pos : point);
  }
  function move(e: PointerEvent) {
    if (!hand || hand.id !== e.pointerId) return;
    if (!hand.drag && Math.hypot(hand.x - e.clientX, hand.y - e.clientY) > 6) {
      hand.drag = true;
      hand.dy = e.pointerType === "touch" ? Math.min(51, 34 / k) : 0;
    }
    if (hand.drag) set(at(e, hand.dy));
  }
  function up(e: PointerEvent) {
    if (!hand || hand.id !== e.pointerId) return;
    const tap = !hand.drag && performance.now() - hand.start < 260;
    hand = undefined;
    if (!tap || s.lit) pull();
    else if (fireAt(aimed) < 0.03) set(centre);
  }
  function cancel(e: PointerEvent) {
    if (hand?.id === e.pointerId) {
      hand = undefined;
      pull();
    }
  }
  function act() {
    if (end >= 0) return;
    if (holding || s.lit) pull();
    else set(centre);
  }
  function click(e: MouseEvent) {
    if (!e.detail) act();
  }
  function key(e: KeyboardEvent) {
    if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    const { x, y } = holding ? aimed : centre;
    set({
      x: x + (e.key === "ArrowLeft" ? -24 : e.key === "ArrowRight" ? 24 : 0),
      y: y + (e.key === "ArrowUp" ? -23 : e.key === "ArrowDown" ? 23 : 0),
    });
  }
  function reset() {
    if (end < 0 && mode !== "idle") return;
    birth = time;
    end = -1;
    pos = { ...rest };
    aimed = rest;
    s = fresh();
    holding = false;
    flash = -9;
    strand = next();
    phase("idle");
  }
  function tick(stamp: number) {
    frame = requestAnimationFrame(tick);
    if (document.hidden || stamp - last < 16 || !k) return;
    const dt = last ? Math.min(0.1, (stamp - last) / 1000) : 0;
    last = stamp;
    time += dt;
    if (end >= 0 && time - end > 2.45) reset();
    const glide = quiet.matches ? 1 : 1 - Math.exp(-dt * (hand ? 22 : 10));
    pos.x += (aimed.x - pos.x) * glide;
    pos.y += (aimed.y - pos.y) * glide;
    if (end < 0 && holding) {
      const state = toast(s, pos, dt);
      if (s.lit && flash < 0) flash = time;
      if (state === "burnt" || state === "perfect") done(state);
      else phase(s.lit ? "ready" : fireAt(pos) > 0.64 ? "hot" : fireAt(pos) > 0.025 ? "warm" : "away");
    } else s.heat *= Math.exp(-dt * 2.6);
    scale.style.transform = "scaleX(" + (s.lit ? 1 - s.scorch : s.gold) + ")";
    g.save();
    g.resetTransform();
    g.clearRect(0, 0, layer.width, layer.height);
    g.restore();
    skewer(g, pos, strand, s, time, time - birth, time - flash, quiet.matches);
  }
  function pause() {
    last = 0;
    hand = undefined;
    if (document.hidden && holding) {
      aimed = rest;
      holding = false;
      phase(s.lit ? "ready" : "away");
    }
  }
  surface.addEventListener("pointerdown", down);
  surface.addEventListener("pointermove", move);
  surface.addEventListener("pointerup", up);
  surface.addEventListener("lostpointercapture", cancel);
  surface.addEventListener("pointercancel", cancel);
  surface.addEventListener("keydown", key);
  surface.addEventListener("click", click);
  document.addEventListener("visibilitychange", pause);
  frame = requestAnimationFrame(tick);
  return {
    act,
    reset,
    dispose() {
      observer.disconnect();
      cancelAnimationFrame(frame);
      scale.remove();
      document.removeEventListener("visibilitychange", pause);
      surface.removeEventListener("pointerdown", down);
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerup", up);
      surface.removeEventListener("pointercancel", cancel);
      surface.removeEventListener("lostpointercapture", cancel);
      surface.removeEventListener("keydown", key);
      surface.removeEventListener("click", click);
    },
  };
}
