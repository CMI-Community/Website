// The only front-camera data visible to the renderer is a direction and
// a very small, soft, single-channel coverage map.
export const columns = 64;
export const rows = 48;
export type Head = { x: number; y: number; width: number; score: number };
export type Reflection = {
  kind: "front";
  lightweight?: boolean;
  x: number;
  y: number;
  aspect: number;
  mask: Uint8Array<ArrayBuffer>;
};
export type LiveView = Reflection | { kind: "rear"; video: HTMLVideoElement };
export type ViewerReply = "ready" | "unsupported" | "failed" | Reflection;

export function primary(heads: Head[], previous?: Head) {
  let best: Head | undefined;
  let top = 0;
  for (const h of heads) {
    const distance = previous ? Math.hypot(h.x - previous.x, h.y - previous.y) : 1;
    // Prefer the nearest viewer. Give the current viewer a small advantage
    // when two listeners are at comparable distance from the screen.
    const continuity = Math.max(0, 1 - distance / 0.26);
    const rank = h.width * h.score * (1.12 - 0.24 * Math.abs(h.x - 0.5) + 0.5 * continuity);
    if (rank > top) {
      best = h;
      top = rank;
    }
  }
  return best;
}

export function direction(head?: Head) {
  const bound = (n: number) => Math.min(1, Math.max(-1, n));
  // Unmirrored sensor coordinates -> the viewer's side of the display.
  return head ? { x: bound((0.5 - head.x) * 3.25), y: bound((0.42 - head.y) * 2.8) } : { x: 0, y: 0 };
}

export function silhouette(values: Float32Array, width: number, height: number, head: Head, aspect: number) {
  const small = new Float32Array(columns * rows);
  const area = (columns * rows) / (width * height);
  for (let j = 0; j < height; j++) {
    const row = Math.floor((j * rows) / height) * columns;
    for (let i = 0; i < width; i++)
      small[row + Math.floor((i * columns) / width)] += values[j * width + i] * area;
  }
  const mask = new Uint8Array(columns * rows);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      // A soft window around the selected head widens towards the shoulders.
      const dy = ((j + 0.5) / rows - head.y) / aspect;
      const radius = head.width * 0.74 + Math.max(0, dy) * 1.3;
      const gate = Math.max(0, Math.min(1, (radius - Math.abs((i + 0.5) / columns - head.x)) / 0.09 + 0.5));
      let sum = 0;
      for (let v = Math.max(0, j - 2); v <= Math.min(rows - 1, j + 2); v++)
        for (let u = Math.max(0, i - 2); u <= Math.min(columns - 1, i + 2); u++)
          sum += small[v * columns + u] * (3 - Math.abs(v - j)) * (3 - Math.abs(u - i));
      mask[j * columns + i] = Math.min(255, Math.round(((sum * 255) / 81) * gate));
    }
  return mask;
}
