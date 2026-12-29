// This module is also bundled for program.cmi.community. Only a coarse source label may live in this tab.
export const mainPages = ["home", "contact", "group", "partnership", "printing", "cooperation",
  "programs", "series", "events", "blog", "article", "tools", "map", "posters"] as const;
export const programPages = ["dojo", "workshop"] as const;
export const sources = ["internal", "search", "ai", "social", "other", "unknown"] as const;
export const contactActions = ["wechat_copy", "whatsapp_copy", "whatsapp", "line", "discord"] as const;
export const actions = ["view", "register", ...contactActions] as const;
type Action = typeof actions[number];
type Page = typeof mainPages[number] | typeof programPages[number];

export function publicPage(url: URL, program = false): Page | undefined {
  const path = url.pathname.replace(/\/$/, "") || "/";
  if (program) {
    if (path === "/ai-dojo") return "dojo";
    if (path === "/3D-AI-workshop") return "workshop";
    return;
  }
  if (path === "/") return "home";
  if (path === "/contact") {
    const topic = url.searchParams.get("topic");
    return topic === "group" || topic === "partnership" || topic === "printing" ? topic : "contact";
  }
  if (path === "/archive/posters") return "posters";
  if (/^\/b\/[^/]+$/.test(path)) return "article";
  if (/^\/events\/[^/]+$/.test(path)) return "events";
  if (/^\/programs\/[^/]+$/.test(path)) return "programs";
  if (/^\/series(\/[^/]+)?$/.test(path)) return "series";
  if (path === "/blog" || path === "/map" || path === "/tools" || path === "/cooperation") return path.slice(1) as Page;
}

export function sourceGroup(referrer: string): typeof sources[number] {
  let host: string;
  try { host = new URL(referrer).hostname; } catch { return "unknown"; }
  if (!host) return "unknown";
  const matches = (domain: string) => host === domain || host.endsWith("." + domain);
  if (matches("cmi.community") || host === "127.0.0.1" || host === "localhost") return "internal";
  if (["chatgpt.com", "chat.openai.com", "perplexity.ai", "claude.ai", "gemini.google.com", "copilot.microsoft.com"].some(matches)) return "ai";
  if (["google.com", "google.co.th", "google.com.hk", "bing.com", "baidu.com", "duckduckgo.com"].some(matches)) return "search";
  if (["facebook.com", "instagram.com", "wechat.com", "weixin.qq.com", "xiaohongshu.com", "x.com", "t.co", "line.me"].some(matches)) return "social";
  return "other";
}

export function observePublicPage(program = false, internal = false) {
  if (navigator.doNotTrack === "1" || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
  const page = publicPage(new URL(location.href), program);
  if (!page) return;
  let source = internal ? "internal" : sourceGroup(document.referrer);
  try {
    // Store just a whitelisted label. A new external/direct navigation replaces it.
    const key = "cmi-source-category";
    if (internal || document.referrer && new URL(document.referrer).origin === location.origin ||
      (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type === "reload") {
      const previous = sessionStorage.getItem(key);
      source = sources.find(value => value === previous) ?? source;
    }
    sessionStorage.setItem(key, source);
  } catch { /* Private browsing and embedded WebViews may block storage. */ }
  const seen = new Set<Action>();
  let contacted = false;
  const send = (action: Action) => {
    if (seen.has(action)) return;
    seen.add(action);
    const first = !contacted && contactActions.some(key => key === action);
    if (first) contacted = true;
    const value = [page, source, action, Number(navigator.webdriver === true), Number(first)].join("|");
    void fetch("/api/v1/public-counts", {
      method: "POST", credentials: "omit", keepalive: true, referrerPolicy: "origin",
      redirect: "error", headers: { "X-CMI-Count": value },
    }).catch(() => { /* Best effort only. Never retry a possibly committed counter. */ });
  };
  const copied = (event: Event) => {
    const kind = (event as CustomEvent).detail;
    if (kind === "wechat" || kind === "whatsapp") send(kind === "wechat" ? "wechat_copy" : "whatsapp_copy");
  };
  const clicked = (event: MouseEvent) => {
    const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!(anchor instanceof HTMLAnchorElement)) return;
    if (anchor.hasAttribute("data-cmi-register")) return send("register");
    if (anchor.protocol !== "https:") return;
    if (anchor.hostname === "wa.me") send("whatsapp");
    if (anchor.hostname === "line.me") send("line");
    if (anchor.hostname === "discord.gg") send("discord");
  };
  send("view");
  document.addEventListener("cmi:copied", copied);
  document.addEventListener("click", clicked, true);
  return () => {
    document.removeEventListener("cmi:copied", copied);
    document.removeEventListener("click", clicked, true);
  };
}
