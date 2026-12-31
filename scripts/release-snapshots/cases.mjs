import places from "../../app/modules/places/places.json" with { type: "json" };

// Only fetch the exact public thumbnails in the community list, never follow Maps links.
const thumbnails = new Set(places.map(p => p.photo).filter(url => /^https:\/\/lh3\.googleusercontent\.com\/grass-cs\/[\w-]+=w\d+-h300-k-no$/.test(url)));

export const origin = "https://cmi.community";
export const program = "https://program.cmi.community";
export const tools = "https://tool.cmi.community";
export const main = [390, 1280, 320, 1440];
const pair = [390, 1280];
const primary = [390, 1280, 320];
const view = (id, title, selector, widths = pair, action = "open") => ({ id, title, selector, widths, action });
const page = (path, id, title, selector, widths = pair, length = "full") => ({
  url: new URL(path, origin).href, length, views: [view(id, title, selector, widths)],
});

// Stable ids let the offline gallery compare the same page across releases.
// catalogue.mjs expands detail templates from same-site public indexes.
export function plan(eventPath) {
  return [
    { url: origin + "/?lang=zh", length: "full", views: [
      view("home", "中文首页", "#cm-title", main),
      view("menu", "栏目菜单", "#cm-programs", main, "programs"),
      view("services", "业务菜单", "#cm-services", primary, "services"),
      view("more", "更多导航", "#cm-more", [390, 320], "more"),
      view("wechat", "公众号弹窗", ".cm-contact-modal[open]", pair, "wechat"),
      view("programs", "社区栏目", "#programs", main, "scroll"),
      view("events", "近期活动", "#events", main, "scroll"),
      view("photos", "照片馆", "#photo-museum .photo-museum", main, "scroll"),
      view("posters", "海报馆", "#event-museum .cmi-poster-wall", main, "scroll"),
      view("footer", "首页页脚", ".cm-footer", pair, "scroll"),
    ] },
    page("/", "english", "英文首页", '#home[lang="en"] #cm-title', main),
    page("/new-year/2026", "new-year-2026", "CMI 社区跨年庆典", ".nye-issue h1", pair, "viewport"),
    page("/new-year/2026?lang=en", "new-year-2026-en", "CMI New Year’s Celebration", ".nye-issue h1", pair, "viewport"),
    page("/new-year/2026?page=letter", "nye-letter", "跨年邀请函", ".nye-article h2", pair, "viewport"),
    page("/new-year/2026?screen=fire", "nye-fire", "赛博篝火夜聊大屏", ".px-prompt h2", pair, "viewport"),
    page("/new-year/2026#letter", "nye-post", "CMI 跨年邮局", ".ny-paper", pair, "viewport"),
    page("/new-year/2026?screen=welcome", "nye-welcome", "庆典欢迎页", ".ny-welcome h1", pair, "viewport"),
    page("/new-year/2026?screen=schedule", "nye-schedule", "跨年日程大屏", ".ny-times h2", pair, "viewport"),
    page("/new-year/2026?screen=cinema", "nye-cinema", "年度混剪大屏", ".ny-cinema h2", pair, "viewport"),
    page("/new-year/2026?screen=clock", "nye-clock", "跨年倒数大屏", ".ny-midnight", pair, "viewport"),
    page("/blog", "blog", "博客", ".blog-shell .cm-collection-intro, .blog-index-intro", main),
    page("/tools", "site-tools", "官网工具目录", ".cm-directory .project", main),
    page("/b/2", "article", "文章", ".blog-prose", primary),
    page("/series", "series", "系列目录", ".community-series .cm-collection-intro, .community-series__intro", main),
    page("/series/cmi-ai-dojo", "detail", "系列详情", "#series-events", primary),
    page(eventPath, "event", "活动详情", ".public-event h1", primary),
    page("/programs/ai-dojo?lang=zh", "dojo-archive", "道场活动档案", ".cm-detail", pair),
    page("/programs/shangri-la?lang=zh", "market", "香格里拉市集", ".cm-detail"),
    page("/programs/kitchen?lang=zh", "kitchen", "空想食堂", ".cm-detail"),
    page("/programs/natural-food?lang=zh", "natural", "食天然", ".cm-detail"),
    page("/programs/talk?lang=zh", "talk", "CMI Talk", ".cm-detail"),
    page("/cooperation", "cooperation", "活动合作须知", ".cooperation-intro"),
    page("/contact?lang=zh", "contact", "联系我们", ".cm-contact-details"),
    page("/contact?lang=zh&topic=group", "group", "微信加群", ".cm-contact-details"),
    page("/privacy", "privacy", "隐私说明", ".policy-page"),
    page("/archive/posters", "archive", "海报档案", ".cmi-wall-stage img", primary),
    page("/project/waytoagi/26-lanna-museum", "lanna", "兰纳博物馆", "#top"),
    page(program + "/ai-dojo?lang=zh", "dojo", "AI 道场", "#dojo", primary),
    // The seasonal market (#gifts) is hidden outside events. The workshop details stay visible.
    page(program + "/3D-AI-workshop?lang=zh", "workshop", "AI + 3D 工坊", "main #visit h2", primary),
    page(tools + "/", "tools", "工具目录", "main section", primary),
    // The 191-print catalogue can exceed a browser's maximum bitmap height.
    page(tools + "/ukiyo-e/", "ukiyo", "浮世绘图录", "#grid img", primary, "viewport"),
  ];
}

export function matrix(pages) {
  const viewports = main.map(width => ({
    id: (width < 600 ? "mobile-" : "desktop-") + width, width, height: width < 600 ? 844 : 900,
  }));
  const cases = pages.flatMap(({ url, views, length }) => views.map(v => ({
    id: v.id, title: v.title, route: new URL(url).pathname + new URL(url).search, origin: new URL(url).origin,
    fullPageRequired: length === "full" && v.action === "open",
    viewports: viewports.filter(s => v.widths.includes(s.width)).map(s => s.id),
  })));
  return { viewports, cases };
}

export function allowed(url, method) {
  const u = new URL(url);
  return ["GET", "HEAD"].includes(method) &&
    (thumbnails.has(url) || [origin, tools, program, "https://assets.cmi.community", "https://fonts.googleapis.com",
      "https://fonts.gstatic.com"].includes(u.origin)) &&
    !/^\/api\/v1\/nye(?:\/|$)/i.test(u.pathname) &&
    !/^\/(?:admin|auth|api\/(?:(?:v1\/)?(?:admin|integrations)|auth))(?:\/|$)/i.test(u.pathname);
}

export function inspectHome(html) {
  const manifest = html.match(/\/assets\/(manifest-[\w-]+\.js)/)?.[1];
  const event = html.match(/href="(\/events\/[a-f0-9-]{36})"/)?.[1];
  if (!manifest) throw new Error("No production manifest");
  return { manifest, event, map: /href="\/map(?:\?|")/.test(html), versions: /href="\/versions(?:\?|")/.test(html) };
}
