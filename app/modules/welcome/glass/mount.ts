import type { LiveView } from "../camera/viewer";
import { followTilt, type TiltState } from "./tilt";
import { base, renderer, type Scene } from "./render";

type Options = {
  mesh?: ArrayBuffer;
  map?: string;
  scope?: HTMLElement;
  scene?: Partial<Scene>;
  onFail?: (error: unknown) => void;
  onReady?: () => void;
  onTilt?: (state: TiltState) => void;
  studio?: boolean;
};

// Visibility, input and GPU resources belong to this instance. No frame
// loop while paused or offscreen. Pointer events do not re-render React.
export function mount(canvas: HTMLCanvasElement, options: Options = {}) {
  const scope = options.scope ?? canvas;
  const abort = new AbortController();
  const signal = abort.signal;
  const scene = { ...base, ...options.scene };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let alive = true,
    visible = false,
    started = false,
    ready = false,
    lost = false,
    paused = false,
    reviewing = false;
  let gpu: ReturnType<typeof renderer> | undefined;
  let live: LiveView | undefined;
  let targetX = 0,
    targetY = 0,
    x = 0,
    y = 0,
    frame = 0,
    previous = 0,
    elapsed = 0,
    nextDrift = 0;
  let driftStep = 1000 / 30;
  let releaseTimer = 0;
  let maxWidth = options.studio ? 2160 : 1800,
    slow = 0;
  const running = () => alive && !lost && visible && !document.hidden && !reviewing;
  const motion = () => !paused && (options.studio || !reduced.matches);
  function size() {
    const dpr = Math.min(3, Math.max(1.6, devicePixelRatio));
    const w = 3 * Math.ceil(Math.min(maxWidth, Math.max(3, canvas.clientWidth * dpr)) / 3);
    if (canvas.width !== w || canvas.height !== (w * 2) / 3) {
      canvas.width = w;
      canvas.height = (w * 2) / 3;
    }
  }
  function fail(err: unknown) {
    if (!alive || lost) return;
    canvas.removeAttribute("data-ready");
    options.onFail?.(err);
    destroy();
  }
  function render(now: number) {
    frame = 0;
    if (!running() || !gpu) return;
    try {
      const tx = live?.kind === "front" ? live.x : targetX;
      const ty = live?.kind === "front" ? live.y : targetY;
      const interactive = x !== tx || y !== ty;
      const drifting = scene.mode === 5 && motion();
      // A very slow underlay can use 30 fps. Follow input at display rate,
      // and avoid mistaking intentional frame spacing for a slow device.
      if (drifting && !interactive && now < nextDrift - 1.5) {
        wake();
        return;
      }
      if (drifting && !interactive) {
        if (!nextDrift || now > nextDrift + driftStep) nextDrift = now;
        nextDrift += driftStep;
      } else nextDrift = 0;
      const delta = previous ? Math.max(0, Math.min(80, now - previous)) : 16.7;
      previous = now;
      if (delta > (drifting && !interactive ? 53 : 30)) slow += 1;
      else slow = Math.max(0, slow - 1);
      if (slow >= 7 && !options.studio) {
        // Reduce motion rate before spending the sharpness of the glass.
        if (driftStep < 50) driftStep = 50;
        else if (maxWidth > 1200) maxWidth = Math.max(1200, Math.round(maxWidth * 0.85));
        slow = 0;
        size();
      }
      const k = 1 - Math.exp(-delta / 78);
      x += (tx - x) * k;
      y += (ty - y) * k;
      const moving = Math.abs(x - tx) + Math.abs(y - ty) > 0.0015;
      if (!moving) {
        x = tx;
        y = ty;
      }
      const flow =
        motion() &&
        (scene.mode === 3 ||
          scene.mode === 5 ||
          (scene.mode === 4 && scene.medium instanceof HTMLVideoElement && !scene.medium.paused));
      if (flow) elapsed += delta * 0.001;
      if (scene.mode === 5 && elapsed >= 32) elapsed %= 32;
      gpu.draw(scene, x, y, elapsed, live);
      if (!ready) {
        ready = true;
        canvas.dataset.ready = "true";
        options.onReady?.();
      }
      if (moving || flow) wake();
      else previous = 0;
    } catch (err) {
      fail(err);
    }
  }
  function wake() {
    if (running() && gpu && !frame) frame = requestAnimationFrame(render);
  }
  let touchRelease = 0;
  let lightX = 0,
    lightY = 0,
    pointing = false;
  const tilt =
    options.onTilt &&
    followTilt(options.onTilt, (px, py) => {
      lightX = px;
      lightY = py;
      if (pointing || !running()) return;
      targetX = px;
      targetY = py;
      wake();
    });
  const reset = () => {
    window.clearTimeout(touchRelease);
    pointing = false;
    targetX = lightX;
    targetY = lightY;
    wake();
  };
  function point(e: PointerEvent) {
    if ((!motion() && scene.mode !== 5) || !running()) return;
    if (e.target instanceof Element && e.target.closest(".cm-ripple-controls")) return;
    window.clearTimeout(touchRelease);
    pointing = true;
    const bounds = canvas.getBoundingClientRect();
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    targetX = clamp(((e.clientX - bounds.left) / bounds.width) * 2.45 - 1.225);
    targetY = clamp(1.225 - ((e.clientY - bounds.top) / bounds.height) * 2.45);
    wake();
  }
  async function load() {
    if (started || !running()) return;
    started = true;
    try {
      const img = new Image();
      img.src = options.map ?? "/welcome/glass/light-v1.webp";
      const [bytes] = await Promise.all([
        options.mesh ??
          fetch("/welcome/glass/cmi-v1.bin", { signal }).then((r) => {
            if (!r.ok) throw new Error("Missing CMI mesh");
            return r.arrayBuffer();
          }),
        img.decode(),
      ]);
      if (!alive || lost) return;
      // Asset servers need not recognize our compact vertex format.
      const mesh =
        new Uint8Array(bytes)[0] === 0x1f
          ? await new Response(
              new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
            ).arrayBuffer()
          : bytes;
      if (!alive || lost) return;
      if (!running()) {
        started = false;
        return;
      }
      size();
      gpu = renderer(canvas, mesh, img);
      wake();
    } catch (err) {
      fail(err);
    }
  }
  function sync() {
    clearTimeout(releaseTimer);
    tilt?.sync(running());
    if (running()) {
      void load();
      wake();
    } else {
      window.clearTimeout(touchRelease);
      cancelAnimationFrame(frame);
      frame = previous = nextDrift = 0;
      pointing = false;
      targetX = targetY = x = y = 0;
      // A paused RAF still owns a multisampled drawing buffer and textures.
      // Keep the still visible and rebuild only if the visitor returns.
      if (gpu && !options.studio)
        releaseTimer = window.setTimeout(() => {
          if (running() || !gpu) return;
          canvas.removeAttribute("data-ready");
          gpu.dispose();
          gpu = undefined;
          canvas.width = 3;
          canvas.height = 2;
          started = ready = false;
        }, 500);
    }
  }
  const observer = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    sync();
  });
  observer.observe(canvas);
  const resize = new ResizeObserver(() => {
    if (gpu && running()) {
      size();
      wake();
    }
  });
  resize.observe(canvas);
  const passive = { passive: true, signal };
  scope.addEventListener("pointermove", point, passive);
  scope.addEventListener("pointerdown", point, passive);
  // On a quick touch, pointerup and pointerleave can both precede the
  // first animation frame. Hold the light briefly, without capturing scroll.
  scope.addEventListener(
    "pointerleave",
    (e) => {
      if (e.pointerType === "mouse") reset();
    },
    passive,
  );
  scope.addEventListener("pointercancel", reset, passive);
  scope.addEventListener(
    "pointerup",
    (e) => {
      if (e.pointerType === "mouse") return;
      window.clearTimeout(touchRelease);
      touchRelease = window.setTimeout(reset, 230);
    },
    passive,
  );
  document.addEventListener("visibilitychange", sync, { signal });
  reduced.addEventListener(
    "change",
    () => {
      x = y = 0;
      reset();
    },
    { signal },
  );
  canvas.addEventListener(
    "webglcontextlost",
    (e) => {
      e.preventDefault();
      canvas.removeAttribute("data-ready");
      ready = started = false;
      lost = true;
      gpu = undefined;
      sync();
    },
    { signal },
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      lost = false;
      sync();
    },
    { signal },
  );
  function destroy() {
    alive = false;
    tilt?.destroy();
    clearTimeout(releaseTimer);
    window.clearTimeout(touchRelease);
    abort.abort();
    observer.disconnect();
    resize.disconnect();
    cancelAnimationFrame(frame);
    gpu?.dispose();
    gpu = undefined;
    canvas.removeAttribute("data-ready");
  }
  // WebGL discards the back buffer after each paint. Copy synchronously
  // before restoring the live size, without changing CSS or capturing video.
  function readFrame<T>(localPhoto: boolean, copy: () => T) {
    if (!gpu || !running() || !ready) return;
    const w = canvas.width,
      h = canvas.height;
    try {
      canvas.width = 1800;
      canvas.height = 1200;
      const neutral = !localPhoto && live;
      gpu.draw(scene, neutral ? 0 : x, neutral ? 0 : y, elapsed, localPhoto ? live : undefined);
      return copy();
    } finally {
      canvas.width = w;
      canvas.height = h;
      gpu.draw(scene, x, y, elapsed, live);
    }
  }
  return {
    destroy,
    redraw: wake,
    toggleTilt: tilt?.toggle,
    reset,
    holdPhoto(value: boolean) {
      reviewing = value;
      if (value) {
        cancelAnimationFrame(frame);
        frame = previous = nextDrift = 0;
      } else if (alive) sync();
    },
    setLiveView(view?: LiveView) {
      if (!view && live) {
        x = targetX;
        y = targetY;
        gpu?.clearCamera();
      }
      live = view;
      wake();
    },
    // Existing studio downloads and the public wall stay camera-free.
    capture() {
      return readFrame(false, () => canvas.toDataURL("image/png"));
    },
    // Only the local shutter can copy the composited glass with its light,
    // silhouette or refracted landscape. Never expose the source video.
    copyPhoto(target: CanvasRenderingContext2D) {
      return readFrame(true, () => {
        target.drawImage(canvas, 0, 0);
        return true;
      });
    },
    aim(px: number, py: number) {
      pointing = true;
      targetX = px;
      targetY = py;
      wake();
    },
    set(changes: Partial<Scene>) {
      Object.assign(scene, changes);
      wake();
    },
    pause(value: boolean) {
      paused = value;
      nextDrift = previous = 0;
      if (options.scene?.mode === 5) wake();
      else reset();
    },
  };
}
