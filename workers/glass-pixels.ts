import { HttpError } from "./lib/http";

export async function readBounded(stream: ReadableStream<Uint8Array> | null, limit: number) {
  const output = new Uint8Array(limit);
  if (!stream) return output.subarray(0, 0);
  const reader = stream.getReader();
  let offset = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return output.subarray(0, offset);
      if (value.length > limit - offset) {
        void reader.cancel().catch(() => {});
        throw new HttpError(413, "LIMIT", "内容太大。");
      }
      output.set(value, offset);
      offset += value.length;
    }
  } finally {
    reader.releaseLock();
  }
}

function word(n: number) {
  const data = new Uint8Array(4);
  new DataView(data.buffer).setUint32(0, n);
  return data;
}

const checks = Array.from({ length: 256 }, (_, i) => {
  let n = i;
  for (let k = 0; k < 8; k++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
  return n;
});
function chunk(tag: string, bytes: Uint8Array) {
  const part = new Uint8Array(12 + bytes.length);
  part.set(word(bytes.length));
  part.set(new TextEncoder().encode(tag), 4);
  part.set(bytes, 8);
  let checksum = 0xffffffff;
  for (let i = 4; i < part.length - 4; i++) checksum = checks[(checksum ^ part[i]) & 255] ^ (checksum >>> 8);
  part.set(word(checksum ^ 0xffffffff), part.length - 4);
  return part;
}

// Accept only a bounded stream of pixels. The visitor never chooses a file
// type, URL, object key, dimensions or metadata for public media.
export async function picture(req: Request, work: boolean) {
  const w = work ? 750 : 320,
    h = work ? 500 : 256;
  const size = w * h * 4;
  if (req.headers.get("content-type") !== "application/octet-stream")
    throw new HttpError(415, "PIXELS", "需要画布像素。");
  const body = await readBounded(req.body, size + 4096);
  let pixels: Uint8Array;
  try {
    const source = new Blob([body]).stream().pipeThrough(new DecompressionStream("deflate"));
    pixels = await readBounded(source, size);
  } catch {
    throw new HttpError(400, "PIXELS", "无法读取图案。");
  }
  if (pixels.length !== size) throw new HttpError(400, "PIXELS", "图案尺寸不正确。");
  const rows = new Uint8Array(size + h);
  let drawn = false;
  for (let y = 0; y < h; y++) {
    const start = y * w * 4;
    rows[start + y] = 1; // PNG Sub filter
    for (let k = start; k < start + w * 4; k++) {
      if (k % 4 === 3 && pixels[k] > 8) drawn = true;
      rows[k + y + 1] = pixels[k] - (k >= start + 4 ? pixels[k - 4] : 0);
    }
  }
  if (!drawn) throw new HttpError(400, "EMPTY", "先画一点东西吧。");
  const packed = await new Response(
    new Blob([rows]).stream().pipeThrough(new CompressionStream("deflate")),
  ).arrayBuffer();
  const header = new Uint8Array([...word(w), ...word(h), 8, 6, 0, 0, 0]);
  return new Blob([
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", new Uint8Array(packed)),
    chunk("IEND", new Uint8Array()),
  ]).arrayBuffer();
}
