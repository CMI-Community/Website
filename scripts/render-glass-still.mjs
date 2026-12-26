// Render t=0 with the homepage's own model and fragment shaders, never upscale a screenshot.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { buildSync } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";

const assets = "public/welcome/glass/";
const renderer = buildSync({
  entryPoints: ["app/modules/welcome/glass/render.ts"], bundle: true, format: "iife",
  globalName: "Glass", write: false,
}).outputFiles[0].text;
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: renderer });
  for (const width of [1200, 1800]) {
    const png = await page.evaluate(async ({ mesh, map, width }) => {
      const light = new Image();
      light.src = "data:image/webp;base64," + map;
      await light.decode();
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = width * 2 / 3;
      const bytes = Uint8Array.from(atob(mesh), c => c.charCodeAt(0)).buffer;
      const gpu = Glass.renderer(canvas, bytes, light);
      gpu.draw({ ...Glass.base, mode: 5 }, 0, 0, 0);
      const result = canvas.toDataURL("image/png");
      gpu.dispose();
      return result.split(",")[1];
    }, {
      width,
      mesh: gunzipSync(readFileSync(assets + "cmi-v1.bin")).toString("base64"),
      map: readFileSync(assets + "light-v1.webp").toString("base64"),
    });
    const frame = sharp(Buffer.from(png, "base64"));
    const stats = await frame.stats();
    if (stats.isOpaque || stats.channels[3].max < 240) throw new Error("Invalid transparent render");
    await frame.avif({ quality: 83, chromaSubsampling: "4:4:4", effort: 6 })
      .toFile(assets + "still-v2-" + width + ".avif");
    if (width === 1800) await frame.webp({ lossless: true, effort: 6 }).toFile(assets + "still-v2.webp");
  }
} finally {
  await browser.close();
}
