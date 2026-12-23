import { expect, test } from "@playwright/test";

export function defineWelcomeTests(waytoagiUrl: string) {
  test("English landing page, bilingual services and AI Dojo routes", async ({ page, request }) => {
    test.setTimeout(60_000);
    expect((await request.get("/", { maxRedirects: 0 })).status()).toBe(200);
    const requests: string[] = [];
    page.on("request", (r) => requests.push(r.url()));
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { name: "CMI Community", exact: true })).toBeVisible();
    await expect(page.locator(".cm-card")).toHaveCount(7);
    await expect(page.locator(".cm-card").first()).toHaveAttribute("href", "/programs/ai-3d");
    await expect(page.locator(".cm-card").nth(1)).toHaveAttribute("href", "/programs/ukiyo-e");
    const dojo = "https://program.cmi.community/ai-dojo";
    await expect(page.locator('.cm-card[data-program="ai-dojo"]')).toHaveAttribute("href", dojo);
    await expect(page.locator(".cm-header")).not.toContainText("Projects");
    await expect(page.locator('.cm-footer a[href="https://discord.gg/BbaPPTRr9d"]')).toBeVisible();
    await expect(page.locator('.cm-footer a[href^="https://space.bilibili.com/3706956986452842"]')).toBeVisible();
    await expect(page.locator(".cm-actions a")).toHaveAttribute("href", /^https:\/\/wa.me\/66641565702/);
    const trigger = page.locator(".cm-header").getByRole("button", { name: "Services", exact: true });
    const links = page.locator(".cm-services a");
    await expect(async () => {
      if (!await links.first().isVisible()) await trigger.click();
      await expect(links).toHaveCount(2, { timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await expect(links.first()).toHaveAttribute("href", "https://3dprint.cmi.community/");
    await expect(links.last()).toHaveAttribute("href", "https://tool.cmi.community/ukiyo-e/?lang=en");
    await expect(page.locator(".cm-services")).toBeInViewport({ ratio: 0.99 });
    await page.keyboard.press("Escape");
    await expect(links).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await page.locator(".cm-wechat").click();
    await expect(page.getByRole("dialog")).toContainText("LinkLinkGuan");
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
    await page.locator(".cm-header").getByRole("button", { name: "业务", exact: true }).click();
    await expect(links).toHaveCount(2);
    await expect(links.last()).toHaveAttribute("href", "https://tool.cmi.community/ukiyo-e/?lang=zh");
    await page.locator(".cm-header").getByRole("button", { name: "栏目", exact: true }).click();
    await expect(page.locator(".cm-menu-programs a")).toHaveCount(7);
    await expect(page.locator('.cm-card[data-program="ai-dojo"]')).toHaveAttribute("href", dojo + "?lang=zh");
    await expect(page.locator(".cm-menu-programs a", { hasText: "AI 道场" })).toHaveAttribute("href", dojo + "?lang=zh");
    await page.goto("/programs/ai-dojo?lang=zh", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".cm-related a")).toHaveAttribute("href", dojo + "?lang=zh");
    await expect(page.locator(".cm-projects")).toContainText("AI 开放麦");
    await expect(page.locator(".cm-projects a", { hasText: "#26" })).toHaveAttribute("href", "/project/waytoagi/26-lanna-museum");
    await expect(page.locator(".cm-projects a", { hasText: "#27" })).toHaveAttribute("href", waytoagiUrl);
    await expect(page.locator(".cm-join")).toBeAttached();
  });
}
