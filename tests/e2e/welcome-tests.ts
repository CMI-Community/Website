import { expect, test } from "@playwright/test";
import { COMMUNITY_LINKS } from "../../app/shared/community-socials";

const workshop = "https://program.cmi.community/3D-AI-workshop#gifts";
const prints = "https://tool.cmi.community/ukiyo-e/";

export function defineWelcomeTests(waytoagiUrl: string) {
  test("market links go directly to the workshop and collection and old bookmarks resolve", async ({ page, request }) => {
    for (const suffix of ["", "?lang=zh"]) {
      await page.goto("/programs/shangri-la" + suffix, { waitUntil: "domcontentloaded" });
      const links = page.locator(".cm-related a");
      await expect(links).toHaveCount(2);
      await expect(links.first()).toHaveAttribute("href", workshop);
      await expect(links.last()).toHaveAttribute("href", prints);
      for (const [slug, target] of [["ai-3d", workshop], ["ukiyo-e", prints]]) {
        const response = await request.get("/programs/" + slug + suffix, { maxRedirects: 0 });
        expect(response.status()).toBe(302);
        expect(response.headers().location).toBe(target);
      }
    }
  });

  test("English landing page, bilingual services and AI Dojo routes", async ({ page, request }) => {
    test.setTimeout(60_000);
    expect((await request.get("/", { maxRedirects: 0 })).status()).toBe(200);
    const requests: string[] = [];
    page.on("request", (r) => requests.push(r.url()));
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
    await expect(hero.getByRole("button", { name: "WeChat Official" })).toBeInViewport();
    await expect(hero.locator(".cm-primary")).toBeInViewport();
    await expect(page.locator('main a:is([href="#photo-museum"], [href="#event-museum"], [href="/series"], [href="/cooperation"])')).toHaveCount(0);
    await expect(page.locator('a[href="/cooperation"]')).toHaveCount(1);
    await expect(page.locator('.cm-footer a[href="/cooperation"]')).toHaveText("Event partnerships");
    await expect(hero.locator(".cm-primary")).toHaveAttribute("href", /^https:\/\/wa.me\/66641565702/);
    const trigger = page.locator(".cm-header").getByRole("button", { name: "Services", exact: true });
    const links = page.locator(".cm-services a");
    // A language switch loads a new document. Its navigation is visible before hydration.
    const openServices = async (name: "Services" | "业务") => {
      const control = page.locator(".cm-header").getByRole("button", { name, exact: true });
      await expect(async () => {
        if (!await links.first().isVisible()) await control.click();
        await expect(links).toHaveCount(2, { timeout: 1000 });
      }).toPass({ timeout: 15_000 });
    };
    await openServices("Services");
    await expect(links.first()).toHaveAttribute("href", "https://3dprint.cmi.community/");
    await expect(links.last()).toHaveAttribute("href", prints);
    await expect(page.locator(".cm-services")).toBeInViewport({ ratio: 0.99 });
    await page.keyboard.press("Escape");
    await expect(links).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await page.getByRole("button", { name: "Programs", exact: true }).click();
    await expect(page.locator('.cm-menu-programs a[href="/series"]')).toHaveText("View all series");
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
    await expect(page.locator('.cm-card[data-program="ai-3d"]')).toHaveAttribute("href", workshop);
    await expect(page.locator('.cm-card[data-program="ukiyo-e"]')).toHaveAttribute("href", prints);
    await openServices("业务");
    await expect(links).toHaveCount(2);
    await expect(links.last()).toHaveAttribute("href", prints);
    await page.locator(".cm-header").getByRole("button", { name: "栏目", exact: true }).click();
    await expect(page.locator(".cm-menu-programs a")).toHaveCount(8);
    await expect(page.locator('.cm-menu-programs a[href="/series"]')).toHaveText("查看全部系列");
    await expect(page.locator('.cm-footer a[href="/cooperation"]')).toHaveText("活动合作须知");
    await expect(hero.locator(".cm-wechat")).toHaveText("微信公众号");
    await expect(hero.getByRole("link", { name: "加入 CMI LINE 群" })).toHaveAttribute("href", COMMUNITY_LINKS.lineGroup);
    await expect(page.locator(".cm-footer").getByRole("link", { name: "LINE 群" })).toHaveAttribute("href", COMMUNITY_LINKS.lineGroup);
    await expect(hero.locator(".cm-channels")).toContainText("哔哩哔哩");
    await expect(hero.locator(".cm-channels")).toContainText("小红书");
    await expect(page.locator(".cm-menu-programs a", { hasText: "AI + 3D" })).toHaveAttribute("href", workshop);
    await expect(page.locator(".cm-menu-programs a", { hasText: "浮世绘" })).toHaveAttribute("href", prints);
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
