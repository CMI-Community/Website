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
const { module: { Directory } } = await runnerImport("./" + src + "Directory.tsx", {
  configFile: false, oxc: { jsx: { runtime: "automatic" } },
});
const css = (await Promise.all(["navigation.css", "collection.css"].map(file => readFile(src + file, "utf8")))).join("\n").replace("/welcome/manrope.woff2", "/cmi-nav/manrope.woff2");
const interaction = await readFile(src + "interaction.ts", "utf8");
const menu = (await readFile(src + "navigation-controller.ts", "utf8")).replace('import { connectInteractions } from "./interaction";', "");
const toolsCss = css + "\n" + await readFile("tools/community-tools/public.css", "utf8");
const controller = ts.transpileModule(interaction + "\n" + menu, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText + '\nconnectNavigation(document.querySelector(".cm-header"));\n';

const head = '<link rel="stylesheet" href="/cmi-nav/navigation.css?v=095"><script type="module" src="/cmi-nav/navigation.js?v=095"></script>';
await Promise.all([
  copyFile("public/brand/cmi-community-logo.png", out + "cmi-nav/brand.png"),
  copyFile("public/welcome/manrope.woff2", out + "cmi-nav/manrope.woff2"),
  writeFile(out + "cmi-nav/navigation.css", css),
  writeFile(out + "tools.css", toolsCss),
  writeFile(out + "cmi-nav/navigation.js", controller),
]);

for (const [name, pages] of Object.entries({ program: ["ai-3d", "ai-dojo"], tools: ["tools", "ukiyo-e", "shaodian"] })) {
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
console.log("Exported both locales for all five standalone pages.");

// Package the directory Worker. The program Worker uses the same files as static assets.
const directory = out + "directory/";
await cp("tools/community-tools", directory, { recursive: true });
await Promise.all([
  copyFile(out + "cmi-nav/brand.png", directory + "images/brand.png"),
  copyFile(out + "cmi-nav/manrope.woff2", directory + "images/manrope.woff2"),
]);
const catalog = Object.fromEntries(["zh","en"].map(lang =>
  [lang, renderToStaticMarkup(createElement(Directory, { en: lang === "en", standalone: true }))]));
const source = await readFile(out + "tools.mjs", "utf8") + "export const catalog = " + JSON.stringify(catalog) + ";\n";
await writeFile(directory + "navigation.mjs", source + `
import brand from './images/brand.png';
import font from './images/manrope.woff2';
export const files = new Map([
  ['/cmi-nav/navigation.css', {type:'text/css; charset=utf-8',body:${JSON.stringify(toolsCss)}}],
  ['/cmi-nav/navigation.js', {type:'application/javascript; charset=utf-8',body:${JSON.stringify(controller)}}],
  ['/cmi-nav/brand.png', {type:'image/png',body:brand}],
  ['/cmi-nav/manrope.woff2', {type:'font/woff2',body:font}],
]);
`);
