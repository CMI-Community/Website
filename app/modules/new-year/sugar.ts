// Positions are relative to the flame canvas (640 × 540). One batch is three sweets.
export type Point = { x: number; y: number };
export const rest = { x: 434, y: 182 };
export const centre = { x: 320, y: 334 };
export const colors = ["#ff99ab", "#9edac4", "#fee5a3", "#ceb1ff", "#fff6da", "#8dd5fe"];
export const tint = (id: number) => colors[(id * 5 + Math.floor(id / 7)) % colors.length];
export type Batch = { heat: number; gold: number; scorch: number; lit: boolean };
export const fresh = (): Batch => ({ heat: 0, gold: 0, scorch: 0, lit: false });
export function fireAt({ x, y }: Point) {
  const r = Math.hypot((x - centre.x) / 212, (y - centre.y) / (y > centre.y ? 133 : 236));
  return Math.max(0, 1 - r * r) ** 1.45;
}
export function toast(s: Batch, point: Point, dt: number) {
  return cook(s, fireAt(point), dt, true);
}
function cook(s: Batch, power: number, dt: number, brown: boolean) {
  // Heat takes a moment to soak in and to fall again when the stick is lifted.
  s.heat += (power - s.heat) * (1 - Math.exp(-dt * 2.6));
  if (!s.lit) {
    s.gold = Math.min(1, s.gold + ((power * 0.54 + s.heat * 0.46) * dt) / 6.35);
    if (s.gold >= 1) s.lit = true;
  } else if (brown) {
    s.scorch = Math.min(1, s.scorch + (dt * (0.22 * power + 0.78 * s.heat * s.heat)) / 1.52);
  }
  return s.scorch >= 1 ? "burnt" : s.lit ? (power < 0.03 ? "perfect" : "ready") : "raw";
}
export function thread(id: number, letters: number[]) {
  const strand = Array.from(
    { length: 3 },
    (_, i) => colors[(id * 5 + i * 2 + Math.floor(id / 3)) % colors.length],
  );
  return strand.map((c, i) => (letters[i] !== undefined ? tint(letters[i]) : c));
}

export const steps = ["take", "in", "turn", "out", "ready", "gold", "burnt", "back"] as const;
export type Step = (typeof steps)[number];
export type Recipe = {
  start: number;
  chat: boolean;
  colors: string[];
  steps: [Step, number][];
  result: "gold" | "burnt" | "back";
};
export const stepName: Record<Step, [string, string]> = {
  take: ["拿起糖串", "Picked up"],
  in: ["入火", "Over fire"],
  turn: ["挪动糖串", "Repositioned"],
  out: ["移开", "Lifted"],
  ready: ["三颗金黄", "Golden"],
  gold: ["金黄装盘", "Served golden"],
  burnt: ["烤焦装盘", "Served charred"],
  back: ["放回", "Put back"],
};
export function overFire(x: number, y: number) {
  return [0, 1, 2].map((i) =>
    fireAt({
      x: centre.x + (x + i * 0.163 * 0.87 - 0.5) * 600,
      y: centre.y + (y + i * 0.163 * 0.5 - 0.65) * 540,
    }),
  );
}
// The stick rotates over the wood. Each piece keeps a little extra heat from
// its own position. The grace period starts once the last piece is golden.
export function roastStep(batch: Batch[], x: number, y: number, dt: number) {
  const power = overFire(x, y);
  const mean = (power[0] + power[1] + power[2]) / 3;
  const ready = batch.every((b) => b.lit);
  batch.forEach((b, i) => cook(b, 0.8 * mean + 0.2 * power[i], dt, ready));
  if (batch.some((b) => b.scorch >= 1)) return "burnt";
  if (batch.every((b) => b.lit)) return mean < 0.03 ? "gold" : "ready";
  return "raw";
}
export function elapsed(r: Recipe) {
  return ((r.steps.at(-1)?.[1] ?? 0) / 1000).toFixed(1);
}
export function roastLabel(r: Recipe, zh: boolean) {
  return stepName[r.result][zh ? 0 : 1] + " · " + elapsed(r) + (zh ? " 秒" : "s");
}
