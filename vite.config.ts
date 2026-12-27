import { cloudflare } from "@cloudflare/vite-plugin";
import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";
import { buildSync } from "esbuild";
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// MediaPipe's WASM loader requires importScripts. Serve the same classic
// worker in dev and production, separate from the initial page and SSR.
function prepareGlassVision() {
  const dest = "public/welcome/vision/runtime";
  const pkg = dirname(fileURLToPath(import.meta.resolve("@mediapipe/tasks-vision")));
  mkdirSync(dest, { recursive: true });
  for (const suffix of ["internal", "nosimd_internal"]) {
    for (const ext of ["js", "wasm"]) {
      const name = `vision_wasm_${suffix}.${ext}`;
      copyFileSync(join(pkg, "wasm", name), join(dest, name));
    }
  }
  buildSync({
    entryPoints: ["app/modules/welcome/camera/viewer.worker.ts"],
    bundle: true,
    minify: true,
    platform: "browser",
    format: "iife",
    outfile: join(dest, "viewer-v2.js"),
  });
}

export default defineConfig({
  plugins: [
    { name: "cmi:glass-vision", config: prepareGlassVision },
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    reactRouter(),
  ],
  resolve: { tsconfigPaths: true },
});
