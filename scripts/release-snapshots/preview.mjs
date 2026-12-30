import sharp from "sharp";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

const allowed = new Set(("home english programs events menu services more footer photos posters blog site-tools series detail article event " +
  "dojo-archive market kitchen natural talk cooperation contact group printing partnership privacy archive lanna recap dojo workshop tools ukiyo " +
  "versions map search new-year-2026 nye-letter nye-fire nye-schedule nye-cinema nye-clock gifts print program-example color-spectrum color-differential time-asc random sticky-blog home-controls").split(" "));
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
export function previewKey(key) {
  return allowed.has(key.replace(/-(?:en|th)$/, "")) || /^(?:place-[1-9]\d{0,12}|series-[a-f0-9]{16}|event-[a-f0-9]{16}|article-[1-9]\d*|blog-page-[1-9]\d*)$/.test(key);
}

// The original, long captures, QR window, single-photo views, inputs, URLs,
// source, manifest and browser metadata never enter the publication directory.
export async function previews(folder, dir, { historic = false, repair = false } = {}) {
  const read = name => readFile(join(folder, name));
  const m = JSON.parse(await read("manifest.json"));
  if (m.source !== "https://cmi.community" ||
      !(m.phase === "production" || historic && m.phase === "reconstruction") ||
      (!historic && ((m.manual && !repair) || !m.contactInputsMasked || m.mock || !m.complete))) throw Error("Not a verified public capture");
  const coverage = await read("coverage.json");
  const cases = await read("cases.json");
  if (digest(coverage) !== m.coverageSha256 || digest(cases) !== m.casesSha256) throw Error("Invalid coverage");
  const titles = new Map(JSON.parse(cases).cases.map(c => [c.id, c]));
  const selected = new Map();
  for (const row of JSON.parse(coverage).items) {
    const c = titles.get(row.caseId);
    // The featured event can change. Preserve the first historical event key
    // and otherwise group by permanent public URL, even when the order changes.
    const key = c?.route?.startsWith("/events/") && /^(event|event-[a-f0-9]{16})$/.test(row.caseId)
      ? (c.route === "/events/a4987341-e79d-4b5f-aaa2-7221934c917b" ? "event" : "event-" + digest(c.route).slice(0,16))
      : row.caseId;
    const source = historic && m.phase === "reconstruction" ? "historical-reconstruction" : "public-readonly";
    if (!previewKey(key) || row.status !== "captured" || row.dataSource !== source ||
      !/^images\/[a-z0-9-]+\.(?:png|jpg)$/.test(row.image)) continue;
    if (c.route && /^\/(?:api|admin|auth)(?:\/|$)/.test(c.route)) throw Error("Non-public route");
    if (c.origin && !["https://cmi.community", "https://program.cmi.community", "https://tool.cmi.community"].includes(c.origin)) throw Error("Invalid host");
    const info = m.images[row.image];
    if (![390, 1280, 1440].includes(info.width) || info.height > 1200) continue;
    const id = key + (info.width < 600 ? ":phone" : ":desktop");
    if (selected.has(id) && info.width !== 1280) continue;
    selected.set(id, { key, title: c.title.slice(0, 110), image: row.image, info });
  }
  await mkdir(dir, { recursive: true });
  const pictures = [];
  for (const {key, title, image, info} of selected.values()) {
    const bytes = await read(image);
    if (digest(bytes) !== info.sha256) throw Error("Invalid screenshot");
    const { data, info: size } = await sharp(bytes, { limitInputPixels: 2000000 })
      .resize({ width: 1080, withoutEnlargement: true }).webp({ quality: 83, effort: 4 }).toBuffer({ resolveWithObject: true });
    const file = digest(data).slice(0, 32) + ".webp";
    await writeFile(join(dir, file), data);
    pictures.push({ key, title, w: size.width, h: size.height, file });
  }
  return { pictures, sha: m.frontendSha, deployedAt: m.deployedAt, deployment: m.deploymentId };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = "output/public-versions";
  const entry = await previews("output/package", dir);
  if (entry.sha !== process.env.GITHUB_SHA || !entry.pictures.some(p => p.key === "home")) throw Error("Wrong publication");
  await writeFile(join(dir, "entry.json"), JSON.stringify(entry));
  console.log("Public previews", entry.pictures.length);
}
