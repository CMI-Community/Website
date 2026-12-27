import { cropped } from "./marks";
import type { mount } from "../glass/mount";

// Freeze the exact artwork before prompting the visitor for publication.
export async function frameGlass(host: HTMLElement, gpu: ReturnType<typeof mount> | null) {
  const stage = host.parentElement!;
  const plate = host.querySelector<HTMLCanvasElement>(".gp-ink")!;
  const output = document.createElement("canvas");
  output.width = 1800;
  output.height = 1200;
  const ctx = output.getContext("2d")!;
  ctx.fillStyle = "#f5f2ec";
  ctx.fillRect(0, 0, output.width, output.height);
  const still = stage.querySelector<HTMLImageElement>(".cm-pane img")!;
  const faces = Array.from(host.querySelectorAll<HTMLImageElement>("[data-face] img"));
  if (faces.length) await Promise.all(faces.map((img) => img.decode()));
  const src = gpu?.capture();
  const glass = src ? new Image() : still;
  if (src) glass.src = src;
  const props = Array.from(host.querySelectorAll<HTMLImageElement>(".gp-prop"));
  await Promise.all([glass, ...props].map((img) => img.decode()));
  ctx.drawImage(glass, 0, 0, 1800, 1200);
  if (!src) drawInk(ctx, plate);
  drawProps(ctx, props);
  return output;
}

export function drawInk(ctx: CanvasRenderingContext2D, plate: HTMLCanvasElement) {
  ctx.save();
  ctx.globalCompositeOperation = plate.dataset.glaze === "true" ? "source-over" : "multiply";
  ctx.globalAlpha = 0.84;
  ctx.drawImage(plate, 0, 0, 1800, 1200);
  ctx.restore();
}

export function drawProps(ctx: CanvasRenderingContext2D, props: HTMLImageElement[]) {
  ctx.save();
  ctx.shadowColor = "rgba(51,33,18,.25)";
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 9;
  ctx.shadowBlur = 10;
  for (const img of props) {
    const x = parseFloat(img.style.left) * 18,
      y = parseFloat(img.style.top) * 12;
    const width = parseFloat(img.style.width) * 18;
    ctx.drawImage(cropped(img), x - width / 2, y - width * 0.4, width, width * 0.8);
  }
  ctx.restore();
}

export async function saveGlass(host: HTMLElement, gpu: ReturnType<typeof mount> | null) {
  const output = await frameGlass(host, gpu);
  const a = document.createElement("a");
  a.href = output.toDataURL("image/png");
  a.download = "CMI-glass.png";
  a.click();
}
