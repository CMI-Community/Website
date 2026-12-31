import { homeScrollCapture, settleHome } from "./home.mjs";
import { chromium } from "playwright";
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { origin, allowed, matrix, inspectHome } from "./cases.mjs";
import { catalogue } from "./catalogue.mjs";

const target = JSON.parse(readFileSync("output/production-target.json", "utf8"));
const out = "output/package/";
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
function save(name, obj) {
  const body = JSON.stringify(obj, null, 2) + "\n";
  writeFileSync(out + name, body, { flag: "wx" });
  return digest(body);
}
async function inspect(expected) {
  for (let i = 0; i < 10; i++) {
    try {
      const get = async path => {
        const r = await fetch(origin + path, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(15000) });
        if (!r.ok) throw new Error("Public request failed");
        return r;
      };
      const health = await (await get("/api/v1/health")).json();
      const home = inspectHome(await (await get("/?lang=zh")).text());
      if (health.ok && health.environment === "production" && (!expected || home.manifest === expected)) return home;
    } catch { /* allow a short interval for edge propagation */ }
    if (i < 9) await sleep(5000);
  }
  throw new Error("Production health or asset identity could not be confirmed");
}

const started = new Date();
const live = await inspect(target.expected);
const pages = await catalogue(live);
const cases = matrix(pages);
mkdirSync("output", { recursive: true });
mkdirSync(out);
mkdirSync(out + "images");
const casesSha256 = save("cases.json", cases);
const images = {};
const items = cases.cases.flatMap(c => c.viewports.map(viewportId => ({
  caseId: c.id, viewportId, status: "pending", dataSource: "public-readonly",
})));
const browser = await chromium.launch();
const browserVersion = browser.version();
const badIdentity = new Set();

// Wait for visible content, including lazy images after every scroll. Ignore images
// outside the virtual galleries' viewport. Never inject site CSS, data or credentials.
async function settle(p) {
  await p.waitForFunction(() => document.fonts.status === "loaded", null, { timeout: 18000 });
  await p.waitForFunction(() => {
    const imgs = Array.from(document.images).filter(el => {
      const r = el.getBoundingClientRect();
      return r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0 &&
        r.width && r.height && el.getAttribute("src") && !el.closest("dialog:not([open])");
    });
    return imgs.every(i => i.complete && i.naturalWidth);
  }, null, { timeout: 45000, polling: 200 });
  await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

// Chromium can report complete and naturalWidth while async-decoded tiles
// are still blank. Decode only the images inside the requested frame.
async function paintImages(p, fullPage) {
  const ready = await p.waitForFunction(async long => {
    const imgs = Array.from(document.images).filter(el => {
      if (!el.getAttribute("src") || el.closest("dialog:not([open]),[hidden]")) return false;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || r.left >= innerWidth || r.right <= 0) return false;
      if (!long) return r.top < innerHeight && r.bottom > 0;
      // Infinite walls expose extra slots outside their clipped containers.
      const wall = el.closest(".photo-museum,.cmi-poster-wall")?.getBoundingClientRect();
      return !wall || (el.complete && el.naturalWidth && r.top < wall.bottom && r.bottom > wall.top);
    });
    if (imgs.some(el => !el.complete || !el.naturalWidth)) return false;
    try { await Promise.all(imgs.map(el => el.decode())); }
    catch { return false; }
    return { count: imgs.length };
  }, fullPage, { timeout: 25000, polling: 250 });
  const { count } = await ready.jsonValue();
  await ready.dispose();
  return count;
}

async function shoot(p, row, viewport, fullPage, { fallback = false, section } = {}) {
  const name = "images/" + row.caseId + "-" + viewport.id + (fullPage ? "-full" : "") + ".png";
  const options = { fullPage, animations: "disabled", timeout: 35000,
    mask: [p.locator(".cm-copy input:visible"),p.locator(".place-discussion article:visible")], maskColor: "#dddcd8" };
  if (!fallback) {
    const count = await paintImages(p, fullPage);
    // A first compositor pass lets Chromium paint dense galleries and content
    // outside the physical viewport. Only the final masked PNG is retained.
    if (count >= 12) await p.screenshot({ ...options, type: "jpeg", quality: 30 });
    await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  }
  // Visibility in the DOM alone does not guarantee the requested section is
  // on screen. Reject a late scroll restoration before saving a mislabeled PNG.
  const checkPosition = async () => {
    if (section && !await section.evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.left < innerWidth && r.right > 0 && r.top < innerHeight && r.bottom > 0
        && Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) >= Math.min(48, r.height);
    })) throw new Error("section outside viewport");
  };
  await checkPosition();
  const scrollCapture = fullPage && ["home", "english"].includes(row.caseId);
  const data = scrollCapture ? await homeScrollCapture(p, options) : await p.screenshot({ ...options, type: "png" });
  if (scrollCapture) row.fullPageMethod = "viewport-scroll";
  await checkPosition();
  const width = data.readUInt32BE(16);
  const height = data.readUInt32BE(20);
  if (width < viewport.width || (!fullPage && (width !== viewport.width || height !== viewport.height))) {
    throw new Error("dimensions");
  }
  writeFileSync(out + name, data);
  images[name] = { width, height, sha256: digest(data) };
  row[fullPage ? "fullPageImage" : "image"] = name;
}

async function show(p, view) {
  if (view.action === "scroll") {
    const anchor = view.selector.split(" ")[0];
    await p.locator(anchor).first().evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" }));
  } else if (view.action === "wechat") {
    await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await p.locator(".cm-intro .cm-wechat").click({ timeout: 5000 });
  } else if (view.action !== "open") {
    await p.locator('[data-panel="' + view.action + '"]').click();
  }
  await p.locator(view.selector).first().waitFor({ state: "visible" });
  if (view.action === "open" && ["home", "english"].includes(view.id)) {
    await p.waitForFunction(() => document.querySelector(".cm-language a")?.getAttribute("href")?.startsWith("https://"));
  }
  await settle(p);
  if (["programs", "events", "photos", "posters"].includes(view.id)) await settleHome(p);
}

async function warmLongPage(p) {
  const height = await p.evaluate(() => document.documentElement.scrollHeight);
  if (height <= p.viewportSize().height + 1) return false;
  if (height > 50000) throw new Error("page-too-long");
  if (await p.locator("#home").count()) return true;
  for (let y = 0; y < height; y += Math.floor(p.viewportSize().height * 1.25)) {
    await p.evaluate(top => window.scrollTo({ top, behavior: "instant" }), y);
    await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  }
  await settle(p);
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await settle(p);
  // Ordinary lazy images need to finish decoding before a full-length screenshot.
  await p.waitForFunction(() => Array.from(document.images).every(el =>
    el.closest("dialog,.photo-museum,.cmi-poster-wall,[hidden]") ||
    !el.offsetWidth || !el.getAttribute("src") || el.complete && el.naturalWidth ||
    el.getBoundingClientRect().left >= innerWidth || el.getBoundingClientRect().right <= 0
  ), null, { timeout: 20000, polling: 250 });
  return true;
}

async function capture(context, group, viewport, attempt) {
  const p = await context.newPage();
  p.setDefaultTimeout(12000);
  const rows = group.views.filter(v => v.widths.includes(viewport.width)).map(view => ({
    view, row: items.find(r => r.caseId === view.id && r.viewportId === viewport.id),
  })).filter(job => job.row.status !== "captured")
    // Closing a native dialog can asynchronously restore the old scroll position.
    .sort((a, b) => Number(a.view.action === "wechat") - Number(b.view.action === "wechat"));
  if (!rows.length) { await p.close(); return; }
  let stage = "navigation";
  try {
    const r = await p.goto(group.url, { waitUntil: "domcontentloaded", timeout: 35000 });
    if (!r?.ok() || new URL(p.url()).origin !== new URL(group.url).origin ||
        new URL(p.url()).pathname !== new URL(group.url).pathname) throw new Error("navigation");
    if (new URL(group.url).origin === origin) {
      stage = "release-identity";
      const asset = inspectHome(await r.text()).manifest;
      if (live.manifest !== asset) {
        badIdentity.add(group.views[0].id);
        throw new Error(stage);
      }
    }
    for (const { view, row } of rows) {
      stage = "page-content";
      try {
        await show(p, view);
        const appearance = await p.evaluate(() => {
          const values = {};
          for (const key of ["body", "h1", "#cm-title", "#cm-title em", "#cm-title span", ".cm-header", ".cm-button", "main"]) {
            const el = document.querySelector(key);
            if (!el) continue;
            const s = getComputedStyle(el);
            values[key] = [s.fontFamily, s.fontSize, s.fontWeight, s.lineHeight, s.color, s.backgroundColor, s.borderRadius];
          }
          return { values, scrollWidth: document.documentElement.scrollWidth, scrollHeight: document.documentElement.scrollHeight };
        });
        stage = "viewport";
        await shoot(p, row, viewport, false, {
          section: view.action === "scroll" ? p.locator(view.selector).first() : undefined,
        });
        row.appearance = appearance;
        row.observed = view.title + " · " + viewport.width + "×" + viewport.height;
        if (group.length === "auto" && appearance.scrollHeight <= 28000) {
          // Always retain the viewport. A very long gallery or unavailable
          // below-fold image must not discard the record for this page.
          try {
            if (await warmLongPage(p)) await shoot(p, row, viewport, true);
          } catch { row.longPageWarning = "viewport-only"; }
        } else if (group.length === "full" && view.action === "open") {
          stage = "full-page";
          if (await warmLongPage(p)) await shoot(p, row, viewport, true);
        }
        row.status = "captured";
        delete row.reason;
      } catch (e) {
        row.status = "blocked";
        row.reason = stage + " / " + e.name;
        // Preserve the real viewport after a redesign even if an expected locator
        // disappears. It remains blocked, never a successful assertion.
        if (attempt === 2 && !row.image && view.action === "open") {
          await shoot(p, row, viewport, false, { fallback: true }).catch(() => {});
        }
        if (!process.env.CI) console.warn(view.id, viewport.width, stage, e.message.slice(0, 140));
      } finally {
        if (!["open", "scroll"].includes(view.action)) await p.keyboard.press("Escape").catch(() => {});
      }
    }
  } catch (e) {
    for (const { row } of rows) if (row.status !== "captured") {
      row.status = "blocked";
      row.reason = stage + " / " + e.name;
    }
  } finally {
    await p.close();
  }
  const failed = rows.filter(job => job.row.status !== "captured");
  if (failed.length && attempt < 3) {
    await sleep(attempt * 1200);
    return capture(context, group, viewport, attempt + 1);
  }
  console.log(viewport.width, group.views[0].id, failed.length ? "blocked: " + failed.map(f => f.view.id).join(",") : "ok");
}

async function collect(viewport) {
  const mobile = viewport.width < 600;
  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, locale: "zh-CN", timezoneId: "Asia/Bangkok",
    reducedMotion: "reduce", serviceWorkers: "block" });
  await context.routeWebSocket("**/api/v1/nye/live", socket => socket.close());
  await context.route("**/*", r => allowed(r.request().url(), r.request().method()) ? r.continue() : r.abort());
  try {
    for (const group of pages) {
      if (group.views.some(v => v.widths.includes(viewport.width))) await capture(context, group, viewport, 1);
    }
  } finally { await context.close(); }
}
try {
  const queue = [...cases.viewports];
  const worker = async () => { while (queue.length) await collect(queue.shift()); };
  await Promise.all([worker(), worker()]);
} finally { await browser.close(); }

const confirmed = await inspect(live.manifest);
if (badIdentity.size || confirmed.manifest !== live.manifest) throw new Error("Mixed release assets");
const coverageSha256 = save("coverage.json", { casesSha256, items });
const captured = items.filter(r => r.status === "captured").length;
const complete = captured === items.length;
save("manifest.json", {
  schemaVersion: 1, ...target, phase: "production", source: origin, frontendSha: target.sha, backendSha: target.sha,
  createdAtUtc: started.toISOString(), createdAtBangkok: new Date(+started + 7*3600000).toISOString().replace("Z", "+07:00"),
  completedAtUtc: new Date().toISOString(), assetManifest: live.manifest, browser: "Chromium " + browserVersion,
  platform: process.platform, dpr: 1, reducedMotion: true, mock: false, contactInputsMasked: true,
  complete, counts: { captured, expected: items.length, blocked: items.length - captured },
  casesSha256, coverageSha256, images,
});
const report = "Production " + target.deploymentId + " · " + target.sha.slice(0, 12) + " · " +
  captured + "/" + items.length + " views · " + Object.keys(images).length + " PNG";
console.log(report);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, "complete=" + complete + "\n");
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report + "\n\n" +
  items.filter(i => i.status === "blocked").map(i => "- " + i.caseId + " / " + i.viewportId + " / " + i.reason).join("\n") + "\n");
