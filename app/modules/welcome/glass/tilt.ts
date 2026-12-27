export type TiltState = "hidden" | "off" | "waiting" | "on" | "denied" | "missing";
type Sample = { x: number; y: number; z: number; angle: number };
const rad = Math.PI / 180;

// Use gravity in screen coordinates. Euler angles alone jump at ±90°
// and would swap the light's axes as soon as the screen turns.
export function gravity(beta: number, gamma: number, angle: number): Sample {
  const x = Math.cos(beta * rad) * Math.sin(gamma * rad);
  const y = -Math.sin(beta * rad);
  const c = Math.cos(angle * rad),
    s = Math.sin(angle * rad);
  return { x: x * c - y * s, y: x * s + y * c, z: Math.cos(beta * rad) * Math.cos(gamma * rad), angle };
}

export function lightFromTilt(base: Sample, now: Sample) {
  // A small dead zone filters sensor noise. The tangent at the starting
  // posture keeps pitch responsive even when the device is held upright.
  const gain = (value: number) =>
    Math.sign(value) * Math.min(0.94, Math.max(0, Math.abs(value) - 0.009) * 3.3);
  const length = Math.hypot(base.y, base.z);
  return {
    x: gain(now.x - base.x),
    y: gain(length > 0.1 ? (now.y * base.z - now.z * base.y) / length : now.y - base.y),
  };
}

export function followTilt(report: (state: TiltState) => void, aim: (x: number, y: number) => void) {
  const orientation = window.DeviceOrientationEvent as
    | (typeof DeviceOrientationEvent & {
        requestPermission?: () => Promise<string>;
      })
    | undefined;
  if (!orientation || !window.isSecureContext) return;
  // Some WebKit touch surfaces report zero touch points even with a
  // coarse pointer. Use the same signals as the drawing tools.
  if (
    !navigator.maxTouchPoints &&
    !("ontouchstart" in window) &&
    !window.matchMedia("(any-pointer: coarse)").matches
  )
    return;
  let state: TiltState = "off";
  let alive = true,
    visible = false,
    enabled = !orientation.requestPermission,
    auto = enabled;
  let base: Sample | undefined;
  let timer = 0;
  let lastX = 0,
    lastY = 0;
  const update = (value: TiltState) => {
    state = value;
    report(value);
  };
  function receive({ beta, gamma }: DeviceOrientationEvent) {
    if (beta == null || gamma == null || !Number.isFinite(beta) || !Number.isFinite(gamma)) return;
    const sample = gravity(beta, gamma, screen.orientation?.angle ?? window.orientation ?? 0);
    if (!base || base.angle !== sample.angle) {
      window.clearTimeout(timer);
      base = sample;
      lastX = lastY = 0;
      if (state !== "on") update("on");
      aim(0, 0);
      return;
    }
    const { x, y } = lightFromTilt(base, sample);
    if (Math.abs(x - lastX) + Math.abs(y - lastY) < 0.008) return;
    aim(x, y);
    lastX = x;
    lastY = y;
  }
  function stop() {
    window.removeEventListener("deviceorientation", receive);
    window.clearTimeout(timer);
    base = undefined;
    aim(0, 0);
  }
  function sync(active: boolean) {
    visible = active;
    stop();
    if (!active || !enabled) return;
    window.addEventListener("deviceorientation", receive, { passive: true });
    timer = window.setTimeout(() => {
      stop();
      enabled = false;
      update(auto ? "off" : "missing");
    }, 3600);
  }
  update("off");
  return {
    sync,
    async toggle() {
      if (!alive || state === "waiting") return;
      auto = false;
      if (state === "on") {
        enabled = false;
        stop();
        update("off");
        return;
      }
      update("waiting");
      try {
        // Safari requires this call on the click's synchronous stack.
        const result = orientation.requestPermission ? await orientation.requestPermission() : "granted";
        if (!alive) return;
        if (result !== "granted") return update("denied");
        enabled = true;
        sync(visible);
      } catch {
        if (alive) update("denied");
      }
    },
    destroy() {
      alive = false;
      stop();
    },
  };
}
