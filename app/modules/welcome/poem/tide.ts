import type { Drop } from "./objects";

// A 2.5-unit grid travels with each release. Exchange mass only across
// shared wet edges. A dry neighbour is a wall, including inside the C.
const n = 112,
  count = n * n;
export const extent = 280;
export function transport(mask: Uint8Array, seed: number) {
  const density = new Float32Array(count),
    change = new Float32Array(count);
  const horizontal = new Float32Array(count),
    vertical = new Float32Array(count);
  // Only seed the connected piece beneath the tip. In particular a drop
  // near the base of a head must not start a second plume on a shoulder.
  const active: number[] = [];
  const visited = new Uint8Array(count);
  let nearest = -1,
    best = Infinity;
  for (let i = 0; i < count; i++) {
    if (!mask[i]) continue;
    const d = ((i % n) - n / 2) ** 2 + (Math.floor(i / n) - n / 2) ** 2;
    if (d < best) {
      nearest = i;
      best = d;
    }
  }
  function include(i: number) {
    if (mask[i] && !visited[i]) {
      active.push(i);
      visited[i] = 1;
    }
  }
  include(nearest);
  for (let j = 0; j < active.length; j++) {
    const i = active[j];
    if (i % n) include(i - 1);
    if (i % n !== n - 1) include(i + 1);
    include(i - n);
    include(i + n);
    const x = (i % n) - n / 2,
      y = Math.floor(i / n) - n / 2;
    const d2 = x * x + y * y;
    // Small eddies deflect the expanding front. The initial pressure
    // dissipates faster than the concentration gradient.
    const expand = 1 / Math.sqrt(30 + d2);
    horizontal[i] =
      0.135 * x * expand + 0.071 * Math.sin(y * 0.31 + seed) + 0.031 * Math.cos(0.48 * x + 0.28 * y);
    vertical[i] =
      0.128 * y * expand + 0.068 * Math.cos(x * 0.29 + seed) - 0.022 * Math.sin(0.23 * y - 0.37 * x);
    density[i] = 14 * Math.exp(-d2 / 50) + 7 * Math.exp(-d2 / 6);
  }
  function exchange(a: number, b: number, velocity: number, diffusion: number) {
    const flux = diffusion * (density[a] - density[b]) + velocity * (velocity > 0 ? density[a] : density[b]);
    change[a] -= flux;
    change[b] += flux;
  }
  function advance(step: number) {
    const flow = Math.exp(-step / 150),
      diffusion = 0.072 + 0.045 * flow;
    for (const i of active) {
      if (i % n !== n - 1 && mask[i + 1]) exchange(i, i + 1, horizontal[i] * flow, diffusion);
      if (mask[i + n]) exchange(i, i + n, vertical[i] * flow, diffusion);
    }
    for (const i of active) {
      density[i] += change[i];
      change[i] = 0;
    }
  }
  return { density, advance };
}

export function bloom({ at, color }: Drop, mask: CanvasRenderingContext2D) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = n;
  const ctx = tile.getContext("2d", { willReadFrequently: true })!;
  const x = at.x - extent / 2,
    y = at.y - extent / 2;
  ctx.drawImage(mask.canvas, x, y, extent, extent, 0, 0, n, n);
  const pixels = ctx.getImageData(0, 0, n, n);
  const rgb = parseInt(color.slice(1), 16);
  const wet = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const k = i * 4;
    wet[i] = pixels.data[k + 3] > 160 ? 1 : 0;
    pixels.data[k] = rgb >> 16;
    pixels.data[k + 1] = (rgb >> 8) & 255;
    pixels.data[k + 2] = rgb & 255;
  }
  let liquid: ReturnType<typeof transport> | null = transport(wet, at.x * 0.3 + at.y * 0.5);
  let tick = 0;
  function step(increment: number) {
    if (!liquid) return false;
    const to = Math.min(216, tick + increment);
    for (; tick < to; tick++) liquid.advance(tick);
    for (let i = 0; i < count; i++) pixels.data[4 * i + 3] = 219 * (1 - Math.exp(-liquid.density[i] * 1.65));
    ctx.putImageData(pixels, 0, 0);
    if (tick >= 216) liquid = null;
    return !!liquid;
  }
  return { tile, x, y, step };
}
