// Small CPU-only path for browsers where worker WebGL or WASM is unavailable.
// Reads the original PICO facefinder tree format. Adapted from picornt.c,
// copyright (c) 2013 Nenad Markus, MIT (public/welcome/vision/PICO-LICENSE.txt).
import { direction, primary, columns, rows, type Head, type Reflection } from "./viewer";

export function faceFinder(model: ArrayBuffer) {
  // Check the exact layout before using indices from the local binary.
  const header = new DataView(model);
  const depth = 6,
    trees = 468,
    leaves = 1 << depth,
    stride = 2 * leaves;
  if (
    model.byteLength !== 16 + 4 * trees * stride ||
    header.getInt32(8, true) !== depth ||
    header.getInt32(12, true) !== trees
  )
    throw new Error("Invalid facefinder model");
  const codes = new Int8Array(model, 16);
  const weights = new Float32Array(model, 16);

  return (frame: ImageData) => {
    const { width, height, data } = frame;
    const gray = new Uint8Array(width * height);
    for (let i = 0, j = 0; i < gray.length; i++, j += 4)
      gray[i] = (2 * data[j] + 5 * data[j + 1] + data[j + 2]) >> 3;

    // Probe a sparse pyramid of square windows. Most are rejected by
    // the first few trees. Only cluster positive windows, never pixels.
    const groups: Head[] = [];
    const limit = Math.min(width, height);
    for (let size = Math.max(24, Math.round(limit * 0.19)); size < limit; size = Math.ceil(size * 1.16)) {
      const edge = Math.ceil(size / 2);
      const step = Math.max(2, Math.round(size * 0.075));
      for (let y = edge; y <= height - edge; y += step) {
        windowLoop: for (let x = edge; x <= width - edge; x += step) {
          let score = 0;
          for (let tree = 0; tree < weights.length; tree += stride) {
            let idx = 1;
            for (let level = 0; level < depth; level++) {
              const offset = (tree + idx - 1) * 4;
              const a = (y + ((codes[offset] * size) >> 8)) * width + x + ((codes[offset + 1] * size) >> 8);
              const b =
                (y + ((codes[offset + 2] * size) >> 8)) * width + x + ((codes[offset + 3] * size) >> 8);
              idx = 2 * idx + (gray[a] <= gray[b] ? 1 : 0);
            }
            score += weights[tree + idx - 1];
            const threshold = weights[tree + stride - 1];
            if (score <= threshold) continue windowLoop;
          }
          score -= weights[weights.length - 1];
          const group = groups.find((g) => Math.hypot(g.x - x, g.y - y) < 0.35 * (g.width + size));
          if (group) {
            const k = score / (score + group.score);
            group.x += (x - group.x) * k;
            group.y += (y - group.y) * k;
            group.width += (size - group.width) * k;
            group.score += score;
          } else groups.push({ x, y, width: size, score });
        }
      }
    }
    return groups
      .filter((g) => g.score >= 12)
      .map((g) => ({
        x: g.x / width,
        y: g.y / height,
        width: g.width / width,
        score: Math.min(1, g.score / 35),
      }));
  };
}

// A soft, anonymous head-and-shoulders shadow when segmentation isn't
// available. Only position and size affect it, never skin or clothing.
export function outline(head: Head | undefined, aspect: number) {
  const mask = new Uint8Array(columns * rows);
  if (!head) return mask;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      const dx = ((i + 0.5) / columns - head.x) / head.width;
      const dy = ((j + 0.5) / rows - head.y) / (head.width * aspect);
      const face = Math.hypot(dx / 0.59, (dy + 0.05) / 0.78);
      const shoulders = Math.hypot(dx / 1.63, Math.min(0, dy - 1.65) / 1.01);
      const neck = Math.hypot(dx / 0.37, (dy - 0.73) / 0.6);
      const v = Math.max(0, Math.min(1, (1.24 - Math.min(face, shoulders, neck)) / 0.55));
      mask[j * columns + i] = Math.round(220 * v * v * (3 - 2 * v));
    }
  return mask;
}

export async function lightweight(signal: AbortSignal) {
  const res = await fetch("/welcome/vision/facefinder-2013.bin", { signal });
  if (!res.ok) throw new Error("Missing local tracker");
  const find = faceFinder(await res.arrayBuffer());
  let last: Head | undefined;
  let seen = 0;
  return (frame: ImageData): Reflection => {
    const head = primary(find(frame), last);
    const time = performance.now();
    if (head) {
      last = head;
      seen = time;
    } else if (time - seen > 390) last = undefined;
    const aspect = frame.width / frame.height;
    return { kind: "front", lightweight: true, aspect, ...direction(last), mask: outline(last, aspect) };
  };
}
