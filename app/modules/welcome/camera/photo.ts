import type { mount } from "../glass/mount";
import { drawInk, drawProps } from "../poem/save";
import silhouette from "../poem/silhouette.svg?raw";

export type Photos = { page: File; logo: File };
const paper = "#f5f2ec";

function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No photo buffer");
  return ctx;
}

// Keep the poem's real line breaks, including a partially scrolled stanza.
// Only the visible Chinese poem is typeset. No UI, hidden text or other DOM.
function drawPoem(ctx: CanvasRenderingContext2D, reader: HTMLElement) {
  const box = reader.getBoundingClientRect();
  const fade = ctx.createLinearGradient(0, box.top, 0, box.bottom);
  const ink = getComputedStyle(reader).color;
  fade.addColorStop(0, "transparent");
  fade.addColorStop(0.1, ink);
  fade.addColorStop(0.82, ink);
  fade.addColorStop(0.995, "transparent");
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.left, box.top, box.width, box.height);
  ctx.clip();
  ctx.fillStyle = fade;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  const range = document.createRange();
  for (const p of Array.from(reader.querySelectorAll(".gp-lines > p"))) {
    const line = p.getBoundingClientRect();
    const text = p.firstChild;
    if (line.bottom < box.top || line.top > box.bottom || !(text instanceof Text)) continue;
    const style = getComputedStyle(p);
    ctx.font = style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
    let start = 0;
    for (const char of text.data) {
      range.setStart(text, start);
      start += char.length;
      range.setEnd(text, start);
      const r = range.getBoundingClientRect();
      ctx.fillText(char, r.left + r.width / 2, r.top + r.height / 2);
    }
  }
  ctx.restore();
}

// Exactly the same 900 × 600 paths as painting and cleaning. Draw each
// independently to keep overlaps solid and leave the C counter transparent.
function cutout(plate: HTMLCanvasElement) {
  const ctx = surface(1344, 840);
  ctx.translate(-228, -178);
  ctx.scale(2, 2);
  for (const [, d] of silhouette.matchAll(/ d="([^"]+)"/g)) ctx.fill(new Path2D(d));
  ctx.globalCompositeOperation = "source-in";
  ctx.drawImage(plate, 0, 0, 900, 600);
  return ctx.canvas;
}

async function png(canvas: HTMLCanvasElement, name: string) {
  try {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("PNG unavailable");
    return new File([blob], name, { type: "image/png" });
  } finally {
    canvas.width = canvas.height = 0;
  }
}

// Both PNGs use a single shutter exposure. Finish reading the DOM and GPU
// before the first await, so the caller can release the lens immediately.
export async function photograph(
  host: HTMLElement,
  reader: HTMLElement,
  gpu: ReturnType<typeof mount> | null,
): Promise<Photos> {
  const stage = host.parentElement!;
  const screen = reader.closest("dialog")!.getBoundingClientRect();
  const box = stage.getBoundingClientRect();
  const scale = Math.min(Math.max(2, devicePixelRatio), 3, 3200 / Math.max(screen.width, screen.height));
  const glass = surface(1800, 1200);
  glass.fillStyle = paper;
  glass.fillRect(0, 0, 1800, 1200);
  if (gpu) {
    if (!gpu.copyPhoto(glass)) throw new Error("Glass not ready");
  } else {
    const still = stage.querySelector<HTMLImageElement>("picture img");
    if (!still?.naturalWidth) throw new Error("Image not ready");
    glass.drawImage(still, 0, 0, 1800, 1200);
    const ink = host.querySelector<HTMLCanvasElement>(".gp-ink");
    if (ink) drawInk(glass, ink);
  }
  const props = Array.from(host.querySelectorAll<HTMLImageElement>(".gp-prop"));
  if (props.some((img) => !img.naturalWidth)) throw new Error("Accessory not ready");
  drawProps(glass, props);
  const frame = surface(Math.round(screen.width * scale), Math.round(screen.height * scale));
  frame.fillStyle = paper;
  frame.fillRect(0, 0, frame.canvas.width, frame.canvas.height);
  frame.scale(scale, scale);
  frame.translate(-screen.left, -screen.top);
  frame.drawImage(glass.canvas, box.left, box.top, box.width, box.height);
  drawPoem(frame, reader);
  const mask = cutout(glass.canvas);
  glass.canvas.width = glass.canvas.height = 0;
  const stamp = new Date().toISOString().slice(0, 19).replace(/[-:]/g, "");
  const [page, logo] = await Promise.all([
    png(frame.canvas, "CMI-poem-" + stamp + ".png"),
    png(mask, "CMI-logo-" + stamp + ".png"),
  ]);
  return { page, logo };
}
