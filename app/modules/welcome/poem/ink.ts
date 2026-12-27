import { usesPicture } from "./share";
import silhouette from "./silhouette.svg?raw";
import { cx, cy, type Drop, type Edit, type Point } from "./objects";
import { brush, cut } from "./marks";
import { currentEdits } from "./draft";
import { bloom, extent } from "./tide";

function layer(w: number, h: number, read = false) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext("2d", { willReadFrequently: read })!;
}

// Font metrics include different amounts of padding on Apple, Google and
// Microsoft systems. Fit the painted bounds, not the em square, to each lens.
function symbol(glyph: string, source?: HTMLImageElement) {
  const image = layer(320, 320, true);
  image.font = '222px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  image.textAlign = "center";
  image.textBaseline = "middle";
  if (source) image.drawImage(source, 0, 32, 320, 256);
  else image.fillText(glyph, 160, 160);
  const pixels = image.getImageData(0, 0, 320, 320).data;
  let left = 320,
    right = 0,
    top = 320,
    bottom = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 30) continue;
    const x = (i / 4) % 320,
      y = Math.floor(i / 1280);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  let side = Math.max(1, right - left + 2, bottom - top + 2);
  // A hand-drawn smile can have sharp corners. Include its furthest
  // painted point so the circular clip keeps the full drawing visible.
  if (source) {
    const mx = (left + right) * 0.5,
      my = (top + bottom) * 0.5;
    let maxRadiusSquared = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 30) continue;
      const dx = ((i / 4) % 320) - mx,
        dy = Math.floor(i / 1280) - my;
      maxRadiusSquared = Math.max(maxRadiusSquared, dx * dx + dy * dy);
    }
    side = Math.max(side, Math.sqrt(maxRadiusSquared) * 2.1 + 2);
  }
  return { img: image.canvas, left: (left + right - side) / 2, top: (top + bottom - side) / 2, side };
}

export function makeInk(canvas: HTMLCanvasElement, publish: (canvas?: HTMLCanvasElement) => void) {
  const ctx = canvas.getContext("2d")!;
  // Pigment is separate from faces. The small eraser only lifts pigment.
  let pigment: CanvasRenderingContext2D | undefined;
  const mask = layer(900, 600, true);
  const paths = Array.from(silhouette.matchAll(/ d="([^"]+)"/g), ([, d]) => new Path2D(d));
  for (const path of paths) mask.fill(path);
  const bounds = mask.getImageData(0, 0, 900, 600).data;
  const inside = ({ x, y }: Point) =>
    x >= 0 && y >= 0 && x < 900 && y < 600 && bounds[4 * (Math.floor(y) * 900 + Math.floor(x)) + 3] > 120;
  const pool = new WeakMap<Drop, ReturnType<typeof bloom>>();
  const glyphs = new Map<string, ReturnType<typeof symbol>>();
  let entries: Edit[] = [],
    frame = 0,
    previous = 0;
  const flat = matchMedia("(prefers-reduced-motion: reduce)");
  const scale = canvas.width / 900;
  // The same canvas can be mounted again when switching between reading and playing.
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  function paint(increment: number) {
    frame = 0;
    ctx.clearRect(0, 0, 900, 600);
    let live = false,
      painted = false;
    for (const edit of entries) {
      if (edit.type === "wipe" && painted) cut(ctx, edit.path);
      if (edit.type !== "wear" || edit.item.slot !== "face") continue;
      const { head, item } = edit;
      if (!glyphs.has(item.id)) {
        // Gallery browsing should not keep hundreds of decoded 320px canvases alive.
        if (glyphs.size >= 18) glyphs.delete(glyphs.keys().next().value!);
        if (usesPicture(item.id)) {
          const source = canvas.parentElement?.querySelector<HTMLImageElement>(
            '[data-face="' + item.id + '"] img',
          );
          if (!source?.complete || !source.naturalWidth) continue;
          glyphs.set(item.id, symbol("", source));
        } else glyphs.set(item.id, symbol(item.id));
      }
      const { img, left, top, side } = glyphs.get(item.id)!;
      const r = item.width / 2;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx[head], cy, r, 0, 2 * Math.PI);
      ctx.clip();
      ctx.drawImage(img, left, top, side, side, cx[head] - r, cy - r, r * 2, r * 2);
      ctx.restore();
      painted = true;
    }
    if (entries.some((e) => e.type === "pen" || e.type === "drop")) {
      if (!pigment) {
        pigment = layer(canvas.width, canvas.height);
        pigment.setTransform(scale, 0, 0, scale, 0, 0);
      }
      const ink = pigment;
      ink.clearRect(0, 0, 900, 600);
      for (const edit of entries) {
        if (edit.type === "wipe") cut(ink, edit.path);
        if (edit.type === "pen") brush(ink, edit);
        if (edit.type === "drop") {
          if (!pool.has(edit)) pool.set(edit, bloom(edit, mask));
          const wet = pool.get(edit)!;
          if (wet.step(flat.matches ? 216 : increment)) live = true;
          // White is a milky glaze over existing pigment. Multiplying it
          // would leave underlying colors unchanged.
          ink.save();
          ink.globalCompositeOperation = edit.color === "#ffffff" ? "source-over" : "multiply";
          ink.drawImage(wet.tile, wet.x, wet.y, extent, extent);
          ink.restore();
        }
      }
      ctx.drawImage(ink.canvas, 0, 0, 900, 600);
      painted = true;
    }
    if (painted) {
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(mask.canvas, 0, 0);
      ctx.globalCompositeOperation = "source-over";
    }
    publish(painted ? canvas : undefined);
    if (live) frame = requestAnimationFrame(run);
    else previous = 0;
  }

  function run(now: number) {
    const dt = previous ? now - previous : 42;
    if (dt < 39) {
      frame = requestAnimationFrame(run);
      return;
    }
    previous = now;
    paint(Math.min(6, Math.round(dt / 17)));
  }
  function update(edits: Edit[]) {
    entries = currentEdits(edits);
    canvas.dataset.glaze = entries.some(
      (e) =>
        (e.type === "drop" || e.type === "pen") && e.color === "#ffffff" && !(e.type === "pen" && e.erase),
    )
      ? "true"
      : "false";
    cancelAnimationFrame(frame);
    paint(0);
  }
  return { update, inside, refresh: () => update(entries), dispose: () => cancelAnimationFrame(frame) };
}
