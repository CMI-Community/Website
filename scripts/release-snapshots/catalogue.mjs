import { parse } from "parse5";
import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { origin, inspectHome, plan } from "./cases.mjs";

function nodes(node, tag, results = []) {
  if (node.tagName === tag) results.push(node);
  for (const child of node.childNodes ?? []) nodes(child, tag, results);
  return results;
}
function text(node) {
  return node.value ?? (node.childNodes ?? []).map(text).join("").trim();
}
function href(a) {
  return a.attrs.find(x => x.name === "href")?.value ?? "";
}

// Resolve published records only. Never follow free-form links from posts, events,
// sign-up URLs or translated content, and never invoke a translation endpoint.
export function indexLinks(html, kind) {
  const match = kind === "place" ? /^\/map\/[1-9]\d{0,12}$/ : kind === "series" ? /^\/series\/[a-zA-Z0-9_-]+$/ : /^\/b\/[1-9]\d*$/;
  const anchors = nodes(parse(html), "a");
  const records = new Map();
  for (const a of anchors) {
    const path = href(a);
    if (!match.test(path)) continue;
    const title = nodes(a, "h2")[0];
    records.set(path, title ? text(title).slice(0, 100) : path);
  }
  return { records, pages: anchors.map(href).filter(v => /^\/blog\?page=[1-9]\d*$/.test(v)) };
}

function detail(path, id, title, selector, length = "auto") {
  const widths = ["event", "article", "detail"].includes(id) ? [390, 1280, 320] : [390, 1280];
  return { url: origin + path, length, views: [{ id, title, selector, widths, action: "open" }] };
}
function short(path) {
  return createHash("sha256").update(path).digest("hex").slice(0, 16);
}

async function get(path) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(origin + path, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(18000) });
      if (r.ok) return await r.text();
    } catch { /* retry only this public listing */ }
    if (i < 2) await sleep(1500 * (i + 1));
  }
  throw new Error("Unavailable public index: " + path);
}

export async function catalogue(live, load = get) {
  const read = async (url, kind) => {
    const html = await load(url);
    if (inspectHome(html).manifest !== live.manifest) throw new Error("Different build in public catalogue");
    return indexLinks(html, kind);
  };
  const [series, blog, data] = await Promise.all([read("/series", "series"), read("/blog", "blog"), load("/api/v1/events")]);
  const events = JSON.parse(data).events;
  if (!Array.isArray(events)) throw new Error("Missing public event list");
  const pages = plan(live.event || "/").filter(g => !["event", "article", "detail"].includes(g.views[0].id));
  if (live.map) {
    pages.push(detail("/map", "map", "社区地图", ".cm-places h1", "viewport"));
    const entries = await read("/map", "place");
    if (entries.records.size) {
      pages.push(detail("/search", "search", "全站搜索", ".site-search h1", "viewport"));
      for (const [path,title] of entries.records) {
        pages.push(detail(path,"place-"+path.slice(5),"地点 · "+title,".place-cover h1","viewport"));
      }
    }
  }
  if (live.versions) pages.push(detail("/versions", "versions", "版本记录", ".cm-versions h1", "viewport"));
  const posts = new Map(blog.records);
  let next = blog;
  for (let i = 2; next.pages.includes("/blog?page=" + i); i++) {
    if (i > 10000) throw new Error("Review blog pagination");
    const path = "/blog?page=" + i;
    pages.push(detail(path, "blog-page-" + i, "博客 · " + i, ".blog-story-list"));
    next = await read(path, "blog");
    for (const [url, title] of next.records) posts.set(url, title);
  }

  for (const [path, title] of series.records) {
    const id = path === "/series/cmi-ai-dojo" ? "detail" : "series-" + short(path);
    pages.push(detail(path, id, "系列 · " + title, "#series-events", id === "detail" ? "full" : "auto"));
  }
  for (const [path, title] of posts) {
    const id = path === "/b/2" ? "article" : "article-" + path.slice(3);
    pages.push(detail(path, id, "文章 · " + title, ".blog-article h1", id === "article" ? "full" : "auto"));
  }
  for (const event of events) {
    const path = event.publicUrl;
    if (typeof path !== "string" || !/^\/events\/[a-zA-Z0-9-]{1,160}$/.test(path)) throw new Error("Unexpected public event route");
    const id = path === live.event ? "event" : "event-" + short(path);
    pages.push(detail(path, id, "活动 · " + String(event.title).slice(0, 100), ".public-event h1", id === "event" ? "full" : "auto"));
  }

  const lanna = "/project/waytoagi/26-lanna-museum";
  pages.push(detail(lanna + "/recap", "recap", "兰纳博物馆 · 回顾", ".recap-page"),
    detail("/contact?lang=zh&topic=printing", "printing", "3D 打印询价", ".cm-contact-details"),
    detail("/contact?lang=zh&topic=partnership", "partnership", "活动合作咨询", ".cm-contact-details"));
  for (const l of ["en", "th"]) {
    pages.push(detail("/" + l + lanna, "lanna-" + l, "兰纳博物馆 · " + l.toUpperCase(), "#top", "viewport"),
      detail("/" + l + lanna + "/recap", "recap-" + l, "兰纳回顾 · " + l.toUpperCase(), ".recap-page", "viewport"));
  }
  for (const g of [...pages]) {
    const v = g.views[0];
    if (["blog", "series", "site-tools", "market", "kitchen", "talk", "natural", "dojo-archive", "cooperation",
      "group", "contact", "printing", "partnership", "privacy", "versions", "map", "search"].includes(v.id)) {
      const u = new URL(g.url);
      u.searchParams.set("lang", "en");
      pages.push(detail(u.pathname + u.search, v.id + "-en", v.title + " · EN", v.selector, "viewport"));
    }
  }
  const ids = pages.flatMap(g => g.views.map(v => v.id));
  if (new Set(ids).size !== ids.length) throw new Error("Duplicate public page");
  return pages;
}
