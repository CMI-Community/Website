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
  const power = fireAt(point);
  // Heat takes a moment to soak in and to fall again when the stick is lifted.
  s.heat += (power - s.heat) * (1 - Math.exp(-dt * 2.6));
  if (!s.lit) {
    s.gold = Math.min(1, s.gold + ((power * 0.54 + s.heat * 0.46) * dt) / 6.35);
    if (s.gold >= 1) s.lit = true;
  } else {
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
