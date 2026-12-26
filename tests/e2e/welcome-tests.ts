import { expect, test } from "@playwright/test";
import { COMMUNITY_LINKS } from "../../app/shared/community-socials";

const workshop = "https://program.cmi.community/3D-AI-workshop?lang=en#gifts";
const prints = "https://tool.cmi.community/ukiyo-e/?lang=en";

export function defineWelcomeTests(waytoagiUrl: string) {
  test("the homepage and navigation lead to the bilingual map even without scripts", async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
    try {
      for (const zh of [false, true]) {
        await page.goto(zh ? "/?lang=zh" : "/", { waitUntil: "domcontentloaded" });
        const link = page.getByRole("link", { name: zh ? /清迈吃喝玩乐地图.*查看地点/ : /Our Chiang Mai map.*Browse places/ });
        const path = zh ? "/map" : "/map?lang=en";
        await expect(link).toBeInViewport({ ratio: 0.99 });
        await expect(link).toHaveAttribute("href", path);
        await expect(link).not.toHaveAttribute("target", "_blank");
        await expect(link).toContainText(zh ? "泰国特色" : "Thailand");
        await expect(link).toContainText(zh ? "CMI 社区推荐" : "CMI Community picks");
        await expect(page.locator(".cm-nav-map")).toHaveAttribute("href", path);
        await link.click();
        await expect(page.locator(".cm-nav-map")).toHaveAttribute("aria-current", "page");
        await expect(page.locator(".places-save a")).toHaveAttribute("href", "https://maps.app.goo.gl/Fd9xLMAEsUwrQQ9q8?g_st=i");
        await expect(page.locator(".places-save a")).toHaveAttribute("rel", /noopener/);
        await expect(page.locator(".places-save")).toContainText(zh ? "保存列表" : "Save list");
        await expect(page.locator(".places-tools input")).toBeDisabled();
        await expect(page.locator(".places-tools button:enabled")).toHaveCount(0);
        await expect(page.locator(".place-photo img")).toHaveCount(133);
        await expect(page.locator(".place-route")).toHaveCount(133);
        await expect(page.locator(".place-route").first()).toHaveAttribute("href", /destination_place_id=ChIJ/);
        await expect(page.locator(".place-route").nth(42)).toHaveAttribute("href", /destination=20.165133%2C99.631727$/);
      }
    } finally {
      await page.close();
    }
  });

  test("the map filters by name, community note and category", async ({ page }) => {
    await page.goto("/map", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("searchbox")).toBeEnabled();
    await page.getByRole("button", { name: "逛街" }).click();
    await expect(page.getByRole("button", { name: "逛街" })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("searchbox").fill("艺术村");
    await expect(page.locator(".place-name")).toHaveCount(1);
    await expect(page.locator(".place-name")).toContainText("Baan Kang Wat");
    await page.getByRole("button", { name: "生活", exact: true }).click();
    await page.getByRole("button", { name: "查看全部地点" }).click();
    await expect(page.locator(".place-name")).toHaveCount(133);
    await page.getByRole("searchbox").fill("cmi STUDIO");
    await expect(page.locator(".place-name")).toContainText("CMI studio");
  });

  test("reading pages share the homepage menu and preserve the current page", async ({ page }) => {
    await page.goto("/blog?page=2", { waitUntil: "domcontentloaded" });
    const nav = page.locator(".cm-navigation");
    await expect(nav).toHaveCount(1);
    await expect(nav.locator(".cm-wide-links a").first()).toHaveAttribute("href", "/?lang=zh#events");
    await expect(nav.locator(".cm-language a").first()).toHaveAttribute("href", /page=2&lang=en$/);
    await nav.locator(".cm-language a").first().click();
    await expect(page).toHaveURL(/\/blog\?page=2&lang=en$/);
    await expect(nav).toHaveAttribute("aria-label", "Main navigation");
    await expect(nav.locator(".cm-wide-links a").last()).toHaveAttribute("href", "/tools?lang=en");
    await expect(nav.locator(".cm-language a").last()).toHaveAttribute("href", /page=2&lang=zh$/);
    await nav.getByRole("button", { name: "Programs", exact: true }).click();
    await nav.getByRole("link", { name: "View all series" }).click();
    await expect(page).toHaveURL(/\/series\?lang=en$/);
    await expect(nav.locator(".cm-brand")).toHaveAttribute("href", "/");
    await expect(nav.locator(".cm-wide-links a").nth(1)).toHaveAttribute("href", "/#photo-museum");
    await expect(page.locator(".cm-trail")).toBeVisible();
    const first = page.locator(".community-series__card").first();
    if (await first.count()) {
      await first.click();
      await expect(nav).toHaveCount(1);
      await expect(page.locator(".reading-nav a")).toHaveCount(3);
    }
  });

  test("subpages share one tab, parent links and modal Back behaviour", async ({ page, context }) => {
    test.setTimeout(60_000);
    await page.goto("/blog?lang=en", { waitUntil: "domcontentloaded" });
    const menu = page.locator(".cm-mobile-more summary");
    if (await menu.isVisible()) await menu.click();
    await page.locator('.cm-header a[href="/tools?lang=en"]:visible').click();
    await expect(page).toHaveURL(/\/tools\?lang=en$/);
    await expect(page.locator(".cm-directory .project")).toHaveCount(8);
    await expect(page.locator('.cm-directory a[target="_blank"]')).toHaveCount(6);
    await expect(page.locator('.cm-directory a[href*="tool.cmi.community"]')).toHaveCount(2);
    await expect(page.locator(".cm-return")).toHaveAttribute("href", "/");
    await expect(page.locator(".cm-language a").first()).toHaveAttribute("href", /^https?:/);
    await page.locator(".cm-return").click();
    await expect(page).toHaveURL(/\/blog\?lang=en$/);
    expect(context.pages()).toHaveLength(1);

    await page.goto("/tools", { waitUntil: "domcontentloaded" });
    await page.locator(".cm-return").click();
    await expect(page).toHaveURL(/\/\?lang=zh$/);
    await expect(page.locator(".cm-language a").first()).toHaveAttribute("href", /^https?:/);
    const routeLoads: string[] = [];
    page.on("request", request => {
      const path = new URL(request.url()).pathname;
      if (path.endsWith(".data")) routeLoads.push(path);
    });
    await page.locator(".cm-hero .cm-primary").click();
    await expect(page.locator("dialog[open]")).toBeVisible();
    await expect.poll(() => page.evaluate(() => history.state?.cmLayer)).toBe(1);
    await page.goBack({ waitUntil: "domcontentloaded" });
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    await expect(page).toHaveURL(/\/\?lang=zh$/);
    await expect(page.locator(".cm-hero .cm-primary")).toBeFocused();

    // Escape also unwinds one entry. A late route reload would undo #events.
    await page.locator(".cm-hero .cm-wechat").click();
    await expect(page.locator("dialog[open]")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    await page.locator("#programs .cm-text-link").click();
    await expect(page.locator("#activity-timeline-title")).toBeInViewport();
    await expect.poll(() => page.evaluate(() => history.state?.cmLayer ?? 0)).toBe(0);
    expect(routeLoads).toEqual([]);
  });

  test("navigation menus work before any scripts load", async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
    try {
      await page.goto("/blog?page=2&lang=en", { waitUntil: "domcontentloaded" });
      const nav = page.locator(".cm-navigation");
      await nav.getByRole("button", { name: "Programs", exact: true }).click();
      await expect(nav.getByRole("link", { name: "View all series" })).toBeVisible();
      await nav.getByRole("button", { name: "Services", exact: true }).click();
      await expect(nav.locator("#cm-programs")).toBeHidden();
      await expect(nav.locator("#cm-services a")).toHaveCount(2);
      await expect(nav.locator("#cm-services a").first()).toBeVisible();
      const more = nav.locator('[data-panel="more"]');
      if (await more.isVisible()) {
        await more.click();
        await expect(nav.locator("#cm-services")).toBeHidden();
        await expect(nav.locator("#cm-more a").first()).toBeVisible();
      }
    } finally {
      await page.close();
    }
  });

  test("market links go directly to the workshop and collection and old bookmarks resolve", async ({ page, request }) => {
    for (const suffix of ["", "?lang=zh"]) {
      await page.goto("/programs/shangri-la" + suffix, { waitUntil: "domcontentloaded" });
      const links = page.locator(".cm-related a");
      await expect(links).toHaveCount(2);
      const localized = (url: string) => suffix ? url.replace("lang=en", "lang=zh") : url;
      await expect(links.first()).toHaveAttribute("href", localized(workshop));
      await expect(links.last()).toHaveAttribute("href", localized(prints));
      for (const [slug, target] of [["ai-3d", workshop], ["ukiyo-e", prints]]) {
        const response = await request.get("/programs/" + slug + suffix, { maxRedirects: 0 });
        expect(response.status()).toBe(302);
        expect(response.headers().location).toBe(localized(target));
      }
    }
  });

  test("personal chat, group invitation and official account have distinct bilingual paths", async ({ page }) => {
    test.setTimeout(90_000);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: {
        writeText: async (value: string) => {
          if (document.documentElement.lang === "zh-CN") throw new Error("Clipboard blocked");
          document.body.dataset.copied = value;
        },
      } });
    });
    for (const zh of [false, true]) {
      await page.goto("/" + (zh ? "?lang=zh" : ""), { waitUntil: "domcontentloaded" });
      const hero = page.locator(".cm-hero");
      const group = hero.getByRole("link", { name: zh ? "微信加群" : "Join WeChat group", exact: true });
      const contact = hero.getByRole("link", { name: zh ? "联系我们" : "Contact us", exact: true });
      const dialog = page.getByRole("dialog");
      await expect(group).toBeInViewport();
      await expect(group).toHaveAttribute("href", zh ? "/contact?lang=zh&topic=group" : "/contact?topic=group");
      await group.click();
      // A link activated before hydration falls back to the same server-rendered content.
      const groupContent = page.locator(".cm-contact-details");
      await expect(groupContent).toBeVisible();
      await expect(groupContent.getByRole("textbox")).toHaveValue(COMMUNITY_LINKS.wechat);
      await expect(groupContent).toContainText(zh ? "想加入 CMI 微信群" : "friend request");
      await expect(groupContent.locator("img,a")).toHaveCount(0);
      await groupContent.getByRole("button").click();
      if (zh) {
        await expect(groupContent.getByRole("status")).toContainText("长按");
        await expect(groupContent.locator("input")).toBeFocused();
        expect(await groupContent.getByRole("textbox").evaluate((node: HTMLInputElement) =>
          node.value.slice(node.selectionStart ?? 0, node.selectionEnd ?? 0))).toBe(COMMUNITY_LINKS.wechat);
      } else {
        await expect(page.locator("body")).toHaveAttribute("data-copied", COMMUNITY_LINKS.wechat);
        await expect(groupContent.getByRole("button")).toHaveText("Copied");
      }
      if (await dialog.isVisible()) {
        await page.keyboard.press("Escape");
        await expect(group).toBeFocused();
      } else {
        await page.goBack({ waitUntil: "domcontentloaded" });
      }
      await contact.click();
      await expect(dialog).toBeVisible();
      await expect(dialog.locator(".cm-method")).toHaveCount(2);
      const chat = dialog.getByRole("link");
      await expect(chat).toHaveAttribute("href", /^https:\/\/wa\.me\/66641565702\?text=/);
      await expect(dialog.locator('[data-kind="wechat"] input')).toHaveValue(COMMUNITY_LINKS.wechat);
      await expect(dialog.locator('[data-kind="whatsapp"] input')).toHaveValue("+66641565702");
      await dialog.locator('[data-kind="whatsapp"] button').click();
      if (zh) await expect(dialog.getByRole("status")).toContainText("长按");
      else await expect(page.locator("body")).toHaveAttribute("data-copied", "+66641565702");
      await dialog.getByRole("button", { name: zh ? "关闭" : "Close" }).click();
      await expect(dialog).toHaveCount(0);
      await expect(hero.locator(".cm-wechat")).toHaveAttribute("href", "/welcome/official.png");
    }
  });

  test("contact links work without JavaScript and preserve the inquiry language", async ({ browser, baseURL }) => {
    test.setTimeout(75_000);
    const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      for (const zh of [false, true]) {
        await page.goto(zh ? "/cooperation" : "/cooperation?lang=en", { waitUntil: "domcontentloaded" });
        await expect(page.locator("html")).toHaveAttribute("lang", zh ? "zh-CN" : "en");
        await expect(page.locator(".cooperation-section")).toHaveCount(6);
        await page.locator(".cooperation-contact").first().click();
        await expect(page.locator("[data-kind=wechat] input")).toHaveValue(COMMUNITY_LINKS.wechat);
        expect(decodeURIComponent((await page.locator(".cm-start-chat").getAttribute("href"))!)).toContain(zh ? "活动合作" : "partnership");
        await page.goto(zh ? "/contact?lang=zh&topic=printing" : "/contact?topic=printing", { waitUntil: "domcontentloaded" });
        expect(decodeURIComponent((await page.locator(".cm-start-chat").getAttribute("href"))!)).toContain(zh ? "报价" : "quote");
        await page.goto(zh ? "/?lang=zh" : "/", { waitUntil: "domcontentloaded" });
        await page.locator(".cm-hero .cm-group").click();
        await expect(page.locator(".cm-contact-details input")).toHaveValue(COMMUNITY_LINKS.wechat);
        await expect(page.locator(".cm-copy button")).toHaveCount(0);
        await expect(page.locator(".cm-copy")).toContainText(zh ? "长按" : "Press and hold");
        await expect(page.locator(".cm-start-chat")).toHaveCount(0);
      }
    } finally {
      await context.close();
    }
  });

  test("English landing page exposes all programs, partnerships and contact links", async ({ page, request }) => {
    test.setTimeout(60_000);
    expect((await request.get("/", { maxRedirects: 0 })).status()).toBe(200);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { name: "CMI Community", exact: true })).toBeVisible();
    await expect(page.locator(".cm-card")).toHaveCount(7);
    await expect(page.locator(".cm-card").first()).toHaveAttribute("href", workshop);
    await expect(page.locator(".cm-card").nth(1)).toHaveAttribute("href", prints);
    const dojo = "https://program.cmi.community/ai-dojo";
    await expect(page.locator('.cm-card[data-program="ai-dojo"]')).toHaveAttribute("href", dojo);
    await expect(page.locator(".cm-header")).not.toContainText("Projects");
    await expect(page.locator('.cm-footer a[href="https://discord.gg/BbaPPTRr9d"]')).toBeVisible();
    await expect(page.locator('.cm-footer a[href^="https://space.bilibili.com/3706956986452842"]')).toBeVisible();
    const hero = page.locator(".cm-hero");
    await expect(hero.locator(".cm-channels a")).toHaveCount(6);
    await expect(hero.getByRole("link", { name: "Join the CMI LINE group" })).toHaveAttribute("href", "https://line.me/ti/g/6dALjXJfTL");
    for (const id of ["lineGroup", "bilibili", "xiaohongshu", "discord", "github", "reddit"] as const) {
      const link = hero.locator(`a[href="${COMMUNITY_LINKS[id]}"]`);
      await expect(link).toBeInViewport({ ratio: 0.98 });
      await expect(link).toHaveAttribute("target", "_blank");
    }
    await expect(hero.getByRole("link", { name: "WeChat Official" })).toBeInViewport();
    await expect(hero.getByRole("link", { name: "Contact us", exact: true })).toBeInViewport();
    await expect(hero.getByRole("link", { name: "Join WeChat group" })).toBeInViewport();
    await expect(hero.locator(".cm-whatsapp")).toBeInViewport();
    await expect(page.locator('main a:is([href="#photo-museum"], [href="#event-museum"], [href="/series"], [href^="/cooperation"])')).toHaveCount(0);
    await expect(page.locator('a[href^="/cooperation"]')).toHaveCount(1);
    await expect(page.locator('.cm-footer a[href^="/cooperation"]')).toHaveText("Event partnerships");
    await expect(hero.locator(".cm-whatsapp")).toHaveAttribute("href", /^https:\/\/wa.me\/66641565702/);
  });

  // Keep the full keyboard, dialog, language and route journey together.
  // Static first-screen assertions have their own page and test deadline.
  test("English landing page supports bilingual services and AI Dojo routes", async ({ page }) => {
    test.setTimeout(60_000);
    const requests: string[] = [];
    page.on("request", (r) => requests.push(r.url()));
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const hero = page.locator(".cm-hero");
    const dojo = "https://program.cmi.community/ai-dojo";
    const trigger = page.locator(".cm-header").getByRole("button", { name: "Services", exact: true });
    const links = page.locator(".cm-services:visible a");
    // A language switch loads a new document. Its navigation is visible before hydration.
    const openServices = async (name: "Services" | "业务") => {
      const control = page.locator(".cm-header").getByRole("button", { name, exact: true });
      await expect(async () => {
        if (!await links.first().isVisible()) await control.click();
        await expect(links).toHaveCount(2, { timeout: 1000 });
      }).toPass({ timeout: 15_000 });
    };
    // The menu itself opens natively. Escape is handled by the navigation script.
    await expect(page.locator(".cm-language a").first()).toHaveAttribute("href", /^https?:/);
    await openServices("Services");
    await expect(links.first()).toHaveAttribute("href", "/contact?topic=printing");
    await expect(links.last()).toHaveAttribute("href", prints);
    await expect(page.locator(".cm-services")).toBeInViewport({ ratio: 0.99 });
    await page.keyboard.press("Escape");
    await expect(links).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await page.getByRole("button", { name: "Programs", exact: true }).click();
    await expect(page.locator('.cm-menu-programs a[href="/series?lang=en"]')).toHaveText("View all series");
    await page.keyboard.press("Escape");
    const official = hero.locator(".cm-contact-modal img");
    await expect(official).toHaveAttribute("loading", "eager");
    await expect(official).toHaveAttribute("fetchpriority", "high");
    expect(requests.some(url => url.endsWith("/welcome/official.png"))).toBe(true);
    await hero.locator(".cm-wechat").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.locator("body")).not.toContainText(COMMUNITY_LINKS.wechat);
    await expect(page.getByRole("dialog").locator("img")).toHaveJSProperty("complete", true);
    await expect.poll(() => page.getByRole("dialog").locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(page.getByRole("dialog").locator("img")).toHaveAttribute("src", "/welcome/official.png");
    await page.keyboard.press("Escape");
    expect(requests.some((url) => url.includes("/lanna-museum/"))).toBe(false);
    await expect(page.locator("#programs .cm-text-link")).toHaveAttribute("href", "#events");
    const sections = await page.locator("main #programs, main #events, main #photo-museum, main #event-museum")
      .evaluateAll(nodes => nodes.map(node => node.id));
    expect(sections).toEqual(["programs", "events", "photo-museum", "event-museum"]);
    await page.locator("#programs .cm-text-link").click();
    await expect(page).toHaveURL(/\/#events$/);
    await expect(page.locator("#activity-timeline-title")).toBeInViewport();
    await page.locator(".cm-language").getByText("中文").click();
    await expect(page).toHaveURL(/\/\?lang=zh#events$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
    await expect(page.locator(".cm-card").nth(1)).toContainText("浮世绘");
    await expect(page.locator('.cm-card[data-program="ai-3d"]')).toHaveAttribute("href", workshop.replace("lang=en", "lang=zh"));
    await expect(page.locator('.cm-card[data-program="ukiyo-e"]')).toHaveAttribute("href", prints.replace("lang=en", "lang=zh"));
    await openServices("业务");
    await expect(links).toHaveCount(2);
    await expect(links.last()).toHaveAttribute("href", prints.replace("lang=en", "lang=zh"));
    await page.locator(".cm-header").getByRole("button", { name: "栏目", exact: true }).click();
    await expect(page.locator(".cm-menu-programs a")).toHaveCount(8);
    await expect(page.locator('.cm-menu-programs a[href="/series"]')).toHaveText("查看全部系列");
    await expect(page.locator('.cm-footer a[href^="/cooperation"]')).toHaveText("活动合作须知");
    await expect(hero.locator(".cm-wechat")).toHaveText("微信公众号");
    await expect(hero.locator(".cm-group")).toHaveText("微信加群");
    await expect(hero.locator(".cm-primary")).toHaveText("联系我们");
    await expect(links).toHaveCount(0);
    await expect(hero.getByRole("link", { name: "加入 CMI LINE 群" })).toHaveAttribute("href", COMMUNITY_LINKS.lineGroup);
    await expect(page.locator(".cm-footer").getByRole("link", { name: "LINE 群" })).toHaveAttribute("href", COMMUNITY_LINKS.lineGroup);
    await expect(hero.locator(".cm-channels")).toContainText("哔哩哔哩");
    await expect(hero.locator(".cm-channels")).toContainText("小红书");
    await expect(page.locator(".cm-menu-programs a", { hasText: "AI + 3D" })).toHaveAttribute("href", workshop.replace("lang=en", "lang=zh"));
    await expect(page.locator(".cm-menu-programs a", { hasText: "浮世绘" })).toHaveAttribute("href", prints.replace("lang=en", "lang=zh"));
    await expect(page.locator('.cm-card[data-program="ai-dojo"]')).toHaveAttribute("href", dojo + "?lang=zh");
    await expect(page.locator(".cm-menu-programs a", { hasText: "AI 道场" })).toHaveAttribute("href", dojo + "?lang=zh");
    await page.goto("/programs/ai-dojo?lang=zh", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".cm-related a")).toHaveAttribute("href", dojo + "?lang=zh");
    await expect(page.locator(".cm-projects")).toContainText("AI 开放麦");
    await expect(page.locator(".cm-projects a", { hasText: "#26" })).toHaveAttribute("href", "/project/waytoagi/26-lanna-museum");
    await expect(page.locator(".cm-projects a", { hasText: "#27" })).toHaveAttribute("href", waytoagiUrl);
    await expect(page.locator(".cm-join")).toBeAttached();
    await expect(page.locator("body")).not.toContainText(COMMUNITY_LINKS.wechat);
    await expect(page.locator(".cm-join > .cm-qr img")).toHaveAttribute("src", "/welcome/official.png");
  });
}
