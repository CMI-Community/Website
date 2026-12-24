// Publish the same markup, typography and disclosure controller on non-React Workers.
// Build artifacts stay in output/. No visitor needs a cross-origin script or API.
import { mkdir, cp, copyFile, readFile, writeFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { runnerImport } from "vite";
import ts from "typescript";

const src = "app/modules/welcome/";
const out = "output/navigation/";
await mkdir(out + "cmi-nav", { recursive: true });
const { module: { Navigation } } = await runnerImport("./" + src + "Navigation.tsx", {
  configFile: false, oxc: { jsx: { runtime: "automatic" } },
});
const css = (await readFile(src + "navigation.css", "utf8")).replace("/welcome/manrope.woff2", "/cmi-nav/manrope.woff2");
const controller = ts.transpileModule(await readFile(src + "navigation-controller.ts", "utf8"), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText + '\nconnectNavigation(document.querySelector(".cm-header"));\n';

const head = '<link rel="stylesheet" href="/cmi-nav/navigation.css"><script type="module" src="/cmi-nav/navigation.js"></script>';
await Promise.all([
  copyFile("public/brand/cmi-community-logo.png", out + "cmi-nav/brand.png"),
  copyFile("public/welcome/manrope.woff2", out + "cmi-nav/manrope.woff2"),
  writeFile(out + "cmi-nav/navigation.css", css),
  writeFile(out + "cmi-nav/navigation.js", controller),
]);

for (const [name, pages] of Object.entries({ program: ["ai-3d", "ai-dojo"], tools: ["tools", "ukiyo-e"] })) {
  const markup = {};
  for (const current of pages) {
    markup[current] = {};
    for (const lang of ["en", "zh"]) {
      const html = renderToStaticMarkup(createElement(Navigation, { current, lang, standalone: true }));
      markup[current][lang] = html.slice(html.indexOf("<header"));
      if (!markup[current][lang].startsWith("<header") || /href="\//.test(html.slice(html.indexOf("<header")))) {
        throw Error("Expected standalone markup with fully qualified website links");
      }
    }
  }
  await writeFile(out + name + ".mjs", "export const head = " + JSON.stringify(head)
    + ";\nexport const navigation = " + JSON.stringify(markup, null, 2) + ";\n");
}
console.log("Exported both locales for all four standalone pages.");

// Package the directory Worker. The program Worker uses the same files as static assets.
const directory = out + "directory/";
await cp("tools/community-tools", directory, { recursive: true });
await Promise.all([
  copyFile(out + "cmi-nav/brand.png", directory + "images/brand.png"),
  copyFile(out + "cmi-nav/manrope.woff2", directory + "images/manrope.woff2"),
]);
const source = await readFile(out + "tools.mjs", "utf8");
await writeFile(directory + "navigation.mjs", source + `
import brand from './images/brand.png';
import font from './images/manrope.woff2';
export const files = new Map([
  ['/cmi-nav/navigation.css', {type:'text/css; charset=utf-8',body:${JSON.stringify(css)}}],
  ['/cmi-nav/navigation.js', {type:'application/javascript; charset=utf-8',body:${JSON.stringify(controller)}}],
  ['/cmi-nav/brand.png', {type:'image/png',body:brand}],
  ['/cmi-nav/manrope.woff2', {type:'font/woff2',body:font}],
]);
`);
