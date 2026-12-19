// Shared by the browser and the Node uploader. Never send camera originals to R2.
export const PHOTO_LIMIT = 50;
export const SOURCE_BYTES = 30 * 1024 * 1024;
export const PHOTO_BYTES = 1_000_000;
export const PREVIEW_BYTES = 200_000;
export const PREVIEW_EDGE = 480;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export type Size = { width: number; height: number };

export function checkSource(size: number, type: string) {
  if (!size) throw new Error("文件为空。");
  if (size > SOURCE_BYTES) throw new Error("单张图片不得超过 30 MB。");
  if (type && !PHOTO_TYPES.includes(type))
    throw new Error("请选择 JPG、PNG 或 WebP 图片。");
}

export function scaled({ width, height }: Size, factor: number): Size {
  return {
    width: Math.max(1, Math.round(width * factor)),
    height: Math.max(1, Math.round(height * factor)),
  };
}

// Keep the largest usable resolution. Check actual bytes even for alpha-heavy PNGs.
// At a given size, first try high quality, then search above a quality floor.
// Every attempt must sample the original, never a previously compressed image.
export async function fitPhoto(
  source: Size,
  encode: (size: Size, quality: number) => Promise<Blob>,
  preview = false,
) {
  const max = preview ? PREVIEW_BYTES : PHOTO_BYTES;
  const edge = preview ? PREVIEW_EDGE : 16000;
  const factor = Math.min(
    1,
    edge / Math.max(source.width, source.height),
    Math.sqrt(39_980_000 / (source.width * source.height)),
  );
  let size = scaled(source, factor);
  for (let step = 0; step < 12; step++) {
    let low = preview ? 72 : 82;
    let high = preview ? 86 : 96;
    const first = await encode(size, high);
    if (!first.size) throw new Error("无法编码图片。");
    if (first.size <= max) return { ...size, blob: first };
    let best = await encode(size, low);
    if (!best.size) throw new Error("无法编码图片。");
    if (best.size <= max) {
      while (high - low > 1) {
        const mid = Math.floor((low + high) / 2);
        const trial = await encode(size, mid);
        if (trial.size && trial.size <= max) {
          best = trial;
          low = mid;
        } else high = mid;
      }
      return { ...size, blob: best };
    }
    size = scaled(size, Math.min(0.94, 0.98 * Math.sqrt(max / best.size)));
  }
  throw new Error("压缩后仍然超出限制，请检查图片。");
}

export async function runQueue<T>(
  items: T[],
  count: number,
  task: (item: T) => Promise<void>,
) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(count, items.length) }, async () => {
      while (next < items.length) await task(items[next++]);
    }),
  );
}
