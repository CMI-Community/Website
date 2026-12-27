import { type Pen, type Point, type Rub, type Wear, type Edit, cx, cy } from "./objects";

// Geometry is kept in logo coordinates, independent of screen size and zoom.
export const clothRadius = 85;
type Ctx = CanvasRenderingContext2D;
function line(ctx: Ctx, path: Point[], width: number) {
  const first = path[0];
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
  if (path.length === 1) ctx.lineTo(first.x + 0.01, first.y);
  ctx.stroke();
}
export function cut(ctx: Ctx, path: Point[]) {
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.strokeStyle = "#000";
  line(ctx, path, clothRadius * 2);
  ctx.restore();
}

export function tipWidth(p: Point, size: number, erase = false) {
  const scale = p.pressure == null ? 1 : 0.32 + 1.55 * p.pressure;
  return size * (erase ? 4 : 1) * scale;
}
export function brush(ctx: Ctx, stroke: Pen) {
  const { path, width, erase, color } = stroke;
  ctx.save();
  ctx.globalCompositeOperation = erase ? "destination-out" : "source-over";
  ctx.strokeStyle = ctx.fillStyle = erase ? "#000" : color;
  if (!erase && color === "#ffffff") ctx.globalAlpha = 0.76;
  if (path[0].pressure === undefined) line(ctx, path, tipWidth(path[0], width, erase));
  else {
    // Fill the whole tapered ribbon once so soft white strokes have no dark seams.
    ctx.beginPath();
    let prev = path[0],
      r = tipWidth(prev, width, erase) / 2;
    for (const p of path) {
      const radius = tipWidth(p, width, erase) / 2;
      const dx = p.x - prev.x,
        dy = p.y - prev.y,
        len = Math.hypot(dx, dy);
      if (len) {
        const nx = -dy / len,
          ny = dx / len;
        ctx.moveTo(prev.x + nx * r, prev.y + ny * r);
        ctx.lineTo(prev.x - nx * r, prev.y - ny * r);
        ctx.lineTo(p.x - nx * radius, p.y - ny * radius);
        ctx.lineTo(p.x + nx * radius, p.y + ny * radius);
        ctx.closePath();
      }
      ctx.moveTo(p.x + radius, p.y);
      ctx.arc(p.x, p.y, radius, 0, 2 * Math.PI);
      prev = p;
      r = radius;
    }
    ctx.fill();
  }
  ctx.restore();
}

// Each accessory has its own print boundary. A later replacement in that
// slot has a fresh boundary, even on the same head.
export function wornMasks(edits: Edit[]) {
  const masks = new Map<Wear, Rub[]>();
  const holes: Rub[] = [];
  for (let i = edits.length - 1; i >= 0; i--) {
    const edit = edits[i];
    if (edit.type === "wipe") holes.push(edit);
    if (edit.type === "wear" && holes.length) masks.set(edit, holes.slice());
  }
  return masks;
}
export function frame(piece: Wear) {
  const { head, item } = piece;
  const width = item.slot === "face" ? 127 : item.width,
    height = item.slot === "face" ? 127 : width * 0.8;
  return {
    x: cx[head] + (item.dx ?? 0) - width / 2,
    y: (item.slot === "face" ? cy : item.y) - height / 2,
    width,
    height,
  };
}
const crops = new WeakMap<HTMLElement, { piece: Wear; wipes: Rub[]; mask: HTMLCanvasElement }>();
export function maskWear(node: HTMLElement, piece: Wear, wipes?: Rub[]) {
  const prior = crops.get(node);
  if (!wipes && !prior) return;
  if (!wipes) {
    node.style.maskImage = "";
    node.style.webkitMaskImage = "";
    crops.delete(node);
    return;
  }
  if (
    prior?.piece === piece &&
    prior.wipes.length === wipes.length &&
    wipes.every((r, i) => prior.wipes[i] === r)
  )
    return;
  const box = frame(piece);
  const mask = document.createElement("canvas");
  mask.width = 320;
  mask.height = piece.item.slot === "face" ? 320 : 256;
  const ctx = mask.getContext("2d")!;
  ctx.fillRect(0, 0, mask.width, mask.height);
  ctx.scale(mask.width / box.width, mask.height / box.height);
  ctx.translate(-box.x, -box.y);
  for (const wipe of wipes) cut(ctx, wipe.path);
  const url = "url(" + mask.toDataURL() + ")";
  node.style.maskSize = "100% 100%";
  node.style.webkitMaskSize = "100% 100%";
  node.style.maskImage = url;
  node.style.webkitMaskImage = url;
  crops.set(node, { piece, wipes, mask });
}
// Retain the exact same crop for PNG export and the public work preview.
export function cropped(img: HTMLImageElement) {
  const mask = crops.get(img)?.mask;
  if (!mask) return img;
  const out = document.createElement("canvas");
  out.width = mask.width;
  out.height = mask.height;
  const ctx = out.getContext("2d")!;
  ctx.drawImage(img, 0, 0, out.width, out.height);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(mask, 0, 0);
  return out;
}
