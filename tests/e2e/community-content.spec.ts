import { createHash, createHmac, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, expect, type BrowserContext } from "@playwright/test";
import { patternPng } from "../../scripts/seed-lanna-e2e.mjs";
import type { CommunityPhoto, CommunitySeries } from "../../app/modules/community-content/content-schema";
import type { EventRecord } from "../../app/modules/activities/event-schema";
import type { ArchiveEvent } from "../../app/modules/community-content/archive-repository.server";
import type { BlogPost } from "../../app/modules/blog/blog-schema";

const origin = "http://127.0.0.1:5173";
test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });
const sessionIds: string[] = [];
const headers = { Origin: origin };
const image = Buffer.from(patternPng(120, 1600, [[30, 75, 55], [224, 214, 184]]));
const logo = Buffer.from(patternPng(96, 96, [[30, 75, 55], [224, 214, 184]]));

async function signIn(context: BrowserContext) {
  const config = Object.fromEntries(readFileSync(".dev.vars", "utf8").split(/\r?\n/)
    .map(line => line.match(/^([A-Z_]+)=(.*)$/)).filter(Boolean)
    .map(match => [match![1], match![2].replace(/^['"]|['"]$/g, "")]));
  if (!config.BETTER_AUTH_SECRET || !config.EVENT_ADMIN_EMAIL)
    throw new Error("Synthetic local administrator configuration is missing.");
  const id = `content-e2e-${randomUUID()}`, token = randomUUID();
  sessionIds.push(id);
  const now = new Date().toISOString(), expires = new Date(Date.now() + 3600_000).toISOString();
  const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;
  const directory = mkdtempSync(join(tmpdir(), "cmi-content-e2e-"));
  const file = join(directory, "session.sql");
  writeFileSync(file, `INSERT OR IGNORE INTO auth_users(id,name,email,emailVerified,createdAt,updatedAt) VALUES(${quote(id)},'Synthetic administrator',${quote(config.EVENT_ADMIN_EMAIL)},1,${quote(now)},${quote(now)}); INSERT OR IGNORE INTO user_roles(user_id,role) SELECT id,'admin' FROM auth_users WHERE email=${quote(config.EVENT_ADMIN_EMAIL)}; INSERT INTO auth_sessions(id,userId,token,expiresAt,createdAt,updatedAt) SELECT ${quote(id)},id,${quote(token)},${quote(expires)},${quote(now)},${quote(now)} FROM auth_users WHERE email=${quote(config.EVENT_ADMIN_EMAIL)}; INSERT INTO event_admin_otp_sessions(session_id,verified_at) VALUES(${quote(id)},${quote(now)});`, { mode: 0o600 });
  try {
    execFileSync("npx", ["wrangler", "d1", "execute", "DB", "--local", "--file", file, "--json"], { stdio: "pipe" });
  } catch { throw new Error("Synthetic administrator fixture did not complete."); }
  finally { rmSync(directory, { recursive: true }); }
  await context.addCookies([{ name: "better-auth.session_token", value: encodeURIComponent(`${token}.${createHmac("sha256", config.BETTER_AUTH_SECRET).update(token).digest("base64")}`), url: origin, httpOnly: true, sameSite: "Lax" }]);
}

test.afterAll(() => {
  if (sessionIds.length) execFileSync("npx", ["wrangler", "d1", "execute", "DB", "--local", "--command", `DELETE FROM auth_sessions WHERE id IN (${sessionIds.map(id => `'${id}'`).join(",")})`, "--json"], { stdio: "pipe" });
});

test("photo and series administration requires the existing administrator login", async ({ page }) => {
  for (const path of ["/admin/photos", "/admin/series", "/admin/archive-events/synthetic-community-archive"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.getByRole("heading", { name: "管理员登录" })).toBeVisible();
  }
});

test("administrator publishes a series and related photos, browses the gallery and manages historical activities", async ({ page, context, browser, request }) => {
  test.setTimeout(180_000);
  await signIn(context);
  const suffix = randomUUID().slice(0, 8);
  const name = `合成系列 ${suffix}`, slug = `synthetic-series-${suffix}`;
  const caption = `合成现场照片 ${suffix}`;
  let series: CommunitySeries | undefined;
  let photo: CommunityPhoto | undefined;
  let secondPhoto: CommunityPhoto | undefined;
  let event: EventRecord | undefined;
  let originalArchive: ArchiveEvent | undefined;
  const visitor = await browser.newPage({ viewport: page.viewportSize()! });
  await visitor.route("https://assets.cmi.community/**", route => route.fulfill({ contentType: "image/png", body: logo }));
  try {
    await page.goto("/admin/series");
    await page.getByRole("button", { name: "创建栏目 ＋" }).click();
    await page.getByLabel("栏目名称 *", { exact: true }).fill(name);
    await page.getByLabel("栏目网址标识 *", { exact: true }).fill(slug);
    await page.getByLabel("栏目介绍", { exact: true }).fill("仅用于本地端到端验证的合成系列介绍。");
    const uploaded = page.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/admin/media" && response.request().method() === "POST");
    await page.getByLabel("上传栏目 Logo", { exact: true }).setInputFiles({ name: "synthetic-logo.png", mimeType: "image/png", buffer: logo });
    expect((await uploaded).status()).toBe(201);
    await expect(page.getByRole("status")).toContainText("Logo 上传完成");
    await page.getByLabel("发布状态", { exact: true }).selectOption("published");
    const createdSeries = page.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/admin/series" && response.request().method() === "POST");
    await page.getByRole("button", { name: "保存并发布栏目", exact: true }).click();
    series = (await (await createdSeries).json()).series;
    expect(series?.logoMediaId).toBeTruthy();
    await expect(page.getByRole("status")).toContainText("栏目已保存");
    await visitor.goto(`/series/${slug}`);
    await expect(visitor.getByRole("heading", { name, exact: true })).toBeVisible();
    expect((await request.get(series!.logoUrl!)).status()).toBe(200);

    const eventResponse = await context.request.post("/api/v1/admin/events", { headers, data: {
      title: `合成关联活动 ${suffix}`, startsAt: "2026-01-15T10:00:00+07:00", endsAt: "2026-01-15T12:00:00+07:00",
      location: "本地合成测试空间", category: "合成验证", summary: "仅用于验证照片关联与栏目索引。",
      posterMediaId: series!.logoMediaId, status: "published",
    } });
    expect(eventResponse.status()).toBe(201);
    event = (await eventResponse.json()).event;
    const membership = await context.request.patch(`/api/v1/admin/event-series/${event!.id}`, { headers: { ...headers, "If-Match": '"v0"' }, data: { seriesId: series!.id } });
    expect(membership.ok()).toBe(true);

    await page.goto("/admin/photos");
    await page.getByRole("button", { name: "上传新照片 ＋" }).click();
    await page.getByLabel("选择照片 *", { exact: true }).setInputFiles({ name: "synthetic-tall-photo.png", mimeType: "image/png", buffer: image });
    await expect(page.locator(".photo-entry__preview img")).toHaveAttribute("src", /^blob:/);
    await expect(page.getByRole("status")).toContainText("待保存 1 张");
    await page.getByLabel("照片说明 *", { exact: true }).fill(caption);
    await page.getByLabel("关联活动", { exact: true }).selectOption(event!.id);
    await expect(page.getByLabel("所属栏目", { exact: true })).toHaveValue(series!.id);
    await page.getByLabel("发布状态", { exact: true }).selectOption("published");
    const createdPhoto = page.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/admin/photos" && response.request().method() === "POST");
    await page.getByRole("button", { name: "保存并发布照片", exact: true }).click();
    photo = (await (await createdPhoto).json()).photo;
    await expect(page.getByRole("status")).toContainText("照片已保存");
    expect((await request.get(photo!.url)).status()).toBe(200);
    const secondPhotoResponse = await context.request.post("/api/v1/admin/photos", { headers, data: {
      mediaId: series!.logoMediaId, alt: `另一张合成照片 ${suffix}`, status: "published", seriesId: series!.id, eventId: event!.id,
    } });
    expect(secondPhotoResponse.status()).toBe(201);
    secondPhoto = (await secondPhotoResponse.json()).photo;
    await page.getByLabel("查找照片", { exact: true }).fill(`no-result-${suffix}`);
    await expect(page.getByRole("heading", { name: "没有符合条件的照片" })).toBeVisible();
    await page.getByLabel("查找照片", { exact: true }).fill(caption);
    await expect(page.locator(".content-grid--photos article")).toHaveCount(1);

    await visitor.goto(`/series/${slug}`);
    await expect(visitor.getByRole("heading", { name: event!.title, exact: true })).toBeVisible();
    const trigger = visitor.getByRole("button", { name: `放大查看：${caption}`, exact: true });
    await trigger.scrollIntoViewIfNeeded(); await trigger.focus();
    const beforeScroll = await visitor.evaluate(() => window.scrollY);
    await trigger.click();
    const dialog = visitor.getByRole("dialog", { name: "栏目照片浏览" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "关闭照片 ×", exact: true })).toBeFocused();
    await expect(dialog.locator("img")).toBeVisible();
    const bounds = await dialog.locator("img").boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0); expect(bounds!.y).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(visitor.viewportSize()!.width);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(visitor.viewportSize()!.height);
    await visitor.keyboard.press("ArrowRight");
    await expect(dialog.locator("img")).toHaveAttribute("alt", secondPhoto!.alt);
    await visitor.keyboard.press("ArrowLeft");
    await expect(dialog.locator("img")).toHaveAttribute("alt", caption);
    await expect(visitor.locator("body")).toHaveCSS("overflow", "hidden");
    await visitor.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible(); await expect(trigger).toBeFocused();
    expect(Math.abs(await visitor.evaluate(() => window.scrollY) - beforeScroll)).toBeLessThan(2);
    await expect(visitor.locator("body")).not.toHaveCSS("overflow", "hidden");
    await trigger.click(); await dialog.getByRole("button", { name: "关闭照片 ×", exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await trigger.click(); await dialog.getByRole("button", { name: "关闭照片背景", exact: true }).click({ position: { x: 2, y: 2 } });
    await expect(dialog).not.toBeVisible();

    // The homepage uses a separate lightbox. A real very tall PNG must leave
    // every control in the viewport, including when the browser rotates.
    const originalViewport = visitor.viewportSize()!;
    await visitor.emulateMedia({ reducedMotion: "reduce" });
    for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 900 }, { width: 844, height: 390 }]) {
      await visitor.setViewportSize(viewport);
      await visitor.goto(`/?lang=zh&photoViewport=${viewport.width}#photo-museum`, { waitUntil: "domcontentloaded" });
      const museum = visitor.locator(".photo-museum");
      await expect(museum).toHaveAttribute("data-paused", "true");
      await expect(museum).toBeInViewport({ ratio: 0.8 });
      // Wait for the measured lane and use the tile under the pointer.
      const copies = visitor.locator(`.photo-museum__card[data-photo-id="${photo!.id}"]`);
      await expect(copies.first()).toBeAttached();
      const visibleCopy = await copies.evaluateAll(elements => elements.findIndex(element => {
        const bounds = element.getBoundingClientRect();
        const x = bounds.x + bounds.width / 2, y = bounds.y + bounds.height / 2;
        return x >= 0 && x <= innerWidth && y >= 0 && y <= innerHeight;
      }));
      expect(visibleCopy).toBeGreaterThanOrEqual(0);
      const photoButton = copies.nth(visibleCopy);
      await expect(photoButton).toBeVisible();
      // Record the viewport after native pointer focus and before React opens the viewer.
      await photoButton.evaluate(button => {
        (button as HTMLElement).focus({ preventScroll: true });
        button.addEventListener("click", () => {
          (button as HTMLElement).dataset.testScrollAtOpen = String(window.scrollY);
        }, { once: true, capture: true });
      });
      const oldOverflow = await visitor.locator("body").evaluate(body => body.style.overflow);
      await photoButton.click();
      const oldScroll = Number(await photoButton.getAttribute("data-test-scroll-at-open"));
      const lightbox = visitor.locator(".photo-lightbox");
      await expect(lightbox).toBeVisible();
      await expect(lightbox.locator("figure img")).toHaveAttribute("alt", caption);
      await expect(lightbox.locator("figure img")).toHaveCSS("object-fit", "contain");
      for (const target of [lightbox, lightbox.locator("figure img"), lightbox.locator(".photo-lightbox__header button"), lightbox.locator(".photo-lightbox__controls")]) {
        const rectangle = await target.boundingBox();
        expect(rectangle).not.toBeNull();
        expect(rectangle!.x).toBeGreaterThanOrEqual(-0.5); expect(rectangle!.y).toBeGreaterThanOrEqual(-0.5);
        expect(rectangle!.x + rectangle!.width).toBeLessThanOrEqual(viewport.width + 0.5);
        expect(rectangle!.y + rectangle!.height).toBeLessThanOrEqual(viewport.height + 0.5);
      }
      await visitor.keyboard.press("ArrowRight");
      await expect(lightbox.locator("figure img")).not.toHaveAttribute("alt", caption);
      await visitor.keyboard.press("ArrowLeft");
      await expect(lightbox.locator("figure img")).toHaveAttribute("alt", caption);
      await visitor.keyboard.press("Escape");
      await expect(lightbox).toHaveCount(0); await expect(photoButton).toBeFocused();
      expect(await visitor.locator("body").evaluate(body => body.style.overflow)).toBe(oldOverflow);
      expect(Math.abs(await visitor.evaluate(() => window.scrollY) - oldScroll)).toBeLessThan(2);
      await photoButton.click(); await visitor.locator(".photo-lightbox__header button").click();
      await expect(lightbox).toHaveCount(0); await expect(photoButton).toBeFocused();
      await photoButton.click(); await visitor.locator(".photo-lightbox__backdrop").click({ position: { x: 3, y: 3 } });
      await expect(lightbox).toHaveCount(0); await expect(photoButton).toBeFocused();
      expect(await visitor.locator("body").evaluate(body => body.style.overflow)).toBe(oldOverflow);
    }
    await visitor.setViewportSize(originalViewport);

    // Hiding a series closes its page and logo without changing published photos.
    const hiddenSeriesResponse = await context.request.patch(`/api/v1/admin/series/${series!.id}`, { headers: { ...headers, "If-Match": `"v${series!.version}"` }, data: { status: "unpublished" } });
    series = (await hiddenSeriesResponse.json()).series;
    expect((await request.get(`/series/${slug}`)).status()).toBe(404);
    expect((await request.get(series!.logoUrl!)).status()).toBe(404);
    expect((await request.get(photo!.url)).status()).toBe(200);
    const visibleSeriesResponse = await context.request.patch(`/api/v1/admin/series/${series!.id}`, { headers: { ...headers, "If-Match": `"v${series!.version}"` }, data: { status: "published" } });
    series = (await visibleSeriesResponse.json()).series;

    const archiveResponse = await context.request.get("/api/v1/admin/archive-events/synthetic-community-archive");
    expect(archiveResponse.ok()).toBe(true);
    originalArchive = (await archiveResponse.json()).event;
    await page.goto("/admin/archive-events/synthetic-community-archive");
    const historyTitle = `已修订历史活动 ${suffix}`;
    await page.getByLabel("活动标题 *", { exact: true }).fill(historyTitle);
    await page.getByLabel("所属系列栏目", { exact: true }).selectOption(series!.id);
    await page.getByRole("button", { name: "保存并公开", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("历史活动已保存");
    await visitor.goto(`/series/${slug}`);
    await expect(visitor.getByRole("heading", { name: historyTitle, exact: true })).toBeVisible();
    await expect(visitor.getByText(originalArchive!.eventTime, { exact: true })).toBeVisible();
    await page.getByLabel("发布状态", { exact: true }).selectOption("unpublished");
    await page.getByRole("button", { name: "保存并下架", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("已下架");
    await visitor.reload();
    await expect(visitor.getByRole("heading", { name: historyTitle, exact: true })).toHaveCount(0);

    await page.goto("/admin/photos");
    await page.getByLabel("查找照片", { exact: true }).fill(caption);
    await page.getByRole("button", { name: "编辑照片", exact: true }).click();
    await page.getByLabel("照片说明 *", { exact: true }).fill(`${caption} · 已修订`);
    await page.getByLabel("发布状态", { exact: true }).selectOption("unpublished");
    await page.getByRole("button", { name: "保存并下架照片", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("已下架");
    expect((await request.get(photo!.url)).status()).toBe(404);
    await visitor.reload();
    await expect(visitor.getByRole("button", { name: `放大查看：${caption}`, exact: true })).toHaveCount(0);
  } finally {
    async function hide(path: string, property: "series" | "photo" | "event") {
      const response = await context.request.get(path);
      if (!response.ok()) return;
      const item = (await response.json())[property];
      if (item.status !== "unpublished") await context.request.patch(path, { headers: { ...headers, "If-Match": `"v${item.version}"` }, data: { status: "unpublished" } });
    }
    if (photo) await hide(`/api/v1/admin/photos/${photo.id}`, "photo");
    if (secondPhoto) await hide(`/api/v1/admin/photos/${secondPhoto.id}`, "photo");
    if (event) await hide(`/api/v1/admin/events/${event.id}`, "event");
    if (series) await hide(`/api/v1/admin/series/${series.id}`, "series");
    if (originalArchive) {
      const path = "/api/v1/admin/archive-events/synthetic-community-archive";
      const current = await context.request.get(path);
      if (current.ok()) {
        const currentEvent = (await current.json()).event as ArchiveEvent;
        const { title, summary, category, initiator, seriesId, status } = originalArchive;
        await context.request.patch(path, { headers: { ...headers, "If-Match": `"v${currentEvent.version}"` }, data: { title, summary, category, initiator, seriesId, status } });
      }
    }
    await visitor.close();
  }
});

test("blog supports bylines, long rich-text paste, related content, revisions and withdrawal", async ({ page, context, browser, request }) => {
  test.setTimeout(180_000);
  await signIn(context);
  const visitor = await browser.newPage({ viewport: page.viewportSize()! });
  const suffix = randomUUID().slice(0, 8);
  const authorName = "合成博客作者 " + suffix;
  const title = "合成社区回顾——从相识到共同实践的现场记录和下一次工作坊的准备 " + suffix;
  const alt = "合成博客图库 " + suffix;
  const source = "https://mp.weixin.qq.com/s/synthetic-blog-" + suffix;
  const slug = "synthetic-blog-series-" + suffix;
  const archivePath = "/api/v1/admin/archive-events/synthetic-community-archive";
  let series: CommunitySeries | undefined;
  let event: EventRecord | undefined;
  let photo: CommunityPhoto | undefined;
  let archive: ArchiveEvent | undefined;
  let post: BlogPost | undefined;
  let newer: BlogPost | undefined;
  const originalTitle = title;
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  visitor.on("pageerror", error => errors.push(error.message));
  const putVersion = (version: number) => ({ ...headers, "If-Match": '"v' + version + '"' });

  try {
    const mediaUpload = await context.request.post("/api/v1/admin/media", {
      headers, multipart: { file: { name: "synthetic-blog-photo.png", mimeType: "image/png", buffer: logo } },
    });
    expect(mediaUpload.status()).toBe(201);
    const media = (await mediaUpload.json()).media;
    const seriesResponse = await context.request.post("/api/v1/admin/series", {
      headers, data: { slug, name: "合成博客关联系列 " + suffix, status: "published" },
    });
    expect(seriesResponse.status()).toBe(201);
    series = (await seriesResponse.json()).series;
    const eventResponse = await context.request.post("/api/v1/admin/events", { headers, data: {
      title: "合成博客关联活动 " + suffix, startsAt: "2025-01-15T10:00:00+07:00", endsAt: "2025-01-15T12:00:00+07:00",
      location: "合成活动现场", category: "合成测试", summary: "本地博客验证活动。", posterMediaId: media.id, status: "published",
    } });
    expect(eventResponse.status()).toBe(201);
    event = (await eventResponse.json()).event;
    expect((await context.request.patch("/api/v1/admin/event-series/" + event!.id, {
      headers: putVersion(0), data: { seriesId: series!.id },
    })).ok()).toBe(true);
    const photoResponse = await context.request.post("/api/v1/admin/photos", {
      headers, data: { mediaId: media.id, alt, status: "published", seriesId: series!.id, eventId: event!.id },
    });
    expect(photoResponse.status()).toBe(201);
    photo = (await photoResponse.json()).photo;
    archive = (await (await context.request.get(archivePath)).json()).event;
    expect((await context.request.patch(archivePath, {
      headers: putVersion(archive!.version), data: { seriesId: series!.id, status: "published" },
    })).ok()).toBe(true);

    await visitor.goto("/admin/blog/new");
    await expect(visitor).toHaveURL(/\/admin\/login$/);
    const denied = await request.post("/api/v1/admin/blog/authors", { headers, data: { displayName: "Unauthorized", active: true } });
    expect(denied.status()).toBe(401);
    await page.goto("/admin/blog/authors");
    await page.getByRole("form", { name: "新建作者" }).getByLabel("作者署名", { exact: true }).fill(authorName);
    await page.getByRole("button", { name: "添加作者", exact: true }).click();
    await expect(page.getByRole("status")).toHaveText("作者已添加。");
    await page.goto("/admin/blog/new");
    await page.getByLabel("文章标题").fill(title);
    await page.getByLabel("摘要（可选）").fill("用来验收长文和关联的社区回顾。");
    await page.getByLabel("发布日期").fill("2025-01-03");
    await page.getByLabel("文章作者").selectOption({ label: authorName });
    await page.getByLabel("公众号原文网址（可选）").fill(source);
    const coverFile = Buffer.from(patternPng(1920, 1080, [[23, 81, 65], [223, 206, 172]]));
    const heroFile = Buffer.from(patternPng(2560, 1440, [[38, 74, 101], [237, 218, 149]]));
    for (const [label, filename, buffer] of [
      ["列表封面", "cover.png", coverFile],
      ["文章头图", "hero.png", heroFile],
    ] as const) {
      const upload = page.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/admin/blog/images" && response.request().method() === "POST");
      await page.getByLabel("上传" + label, { exact: true }).setInputFiles({ name: filename, mimeType: "image/png", buffer });
      expect((await upload).status()).toBe(201);
      await expect(page.getByRole("group", { name: label, exact: true }).locator("img")).toBeVisible();
    }

    await page.route("**/api/v1/admin/blog/wechat", route => route.fulfill({
      status: 422, json: { error: { message: "公众号页面暂时无法读取。请复制图文到编辑器。" } },
    }), { times: 1 });
    await page.getByRole("button", { name: "导入公众号链接" }).click();
    await expect(page.getByRole("alert")).toBeInViewport();
    await expect(page.getByLabel("公众号原文网址（可选）")).toHaveValue(source);

    const paragraphs = Array.from({ length: 45 }, (_, i) => "<p>合成长文第 " + (i + 1) + " 段，验证段落完整性和正文顺序。</p>").join("");
    const png = "data:image/png;base64," + logo.toString("base64");
    const html = '<h2>活动现场</h2><figure><img src="' + png + '" alt="第一张图"><figcaption>第一张图注</figcaption></figure>' +
      paragraphs + '<figure><img src="' + png + '" alt="第二张图"><figcaption>第二张图注</figcaption></figure>' +
      "<mpvoice></mpvoice><p>公众号长文最终段</p>";
    const textbox = page.getByRole("textbox", { name: "文章正文" });
    await expect(textbox).toBeEditable();
    await textbox.evaluate((element, markup) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/html", markup);
      element.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
    }, html);
    await expect(page.locator(".blog-editor").getByRole("status")).toHaveText("已粘贴图文。");
    await expect(textbox.locator("figure img")).toHaveCount(2);
    await page.locator(".blog-picker summary").filter({ hasText: "活动" }).click();
    await page.getByLabel("搜索活动").fill(suffix);
    await page.getByRole("checkbox", { name: new RegExp(event!.title) }).check();
    await expect(page.getByText("通过活动关联到 " + series!.name)).toBeVisible();
    await page.getByLabel("搜索活动").fill("synthetic-community-archive");
    await page.getByRole("checkbox", { name: /历史活动/ }).check();
    await page.locator(".blog-picker summary").filter({ hasText: "照片" }).click();
    await page.getByLabel("搜索照片").fill(alt);
    await page.getByRole("checkbox", { name: alt }).check();
    await page.getByRole("button", { name: "预览文章" }).click();
    await expect(page.getByRole("article", { name: "文章预览" }).locator("figcaption")).toHaveText(["第一张图注", "第二张图注"]);
    await expect(page.locator(".blog-admin-preview .blog-article__hero img")).toHaveAttribute("width", "2560");
    await page.getByRole("button", { name: "返回编辑" }).click();

    let saved = page.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/admin/blog/posts" && response.request().method() === "POST");
    await page.getByRole("button", { name: "保存草稿" }).click();
    expect((await saved).status()).toBe(201);
    post = (await (await saved).json()).post;
    const publicPath = "/b/" + post!.shortId;
    const legacyPath = "/blog/" + encodeURIComponent(post!.slug);
    const coverPath = "/media/blog/" + post!.shortId + "/" + post!.draft.coverImageId;
    const heroPath = "/media/blog/" + post!.shortId + "/" + post!.draft.heroImageId;
    await expect(page).toHaveURL(new RegExp("/admin/blog/" + post!.id + "$"));
    for (const path of [publicPath, legacyPath, coverPath, heroPath]) {
      expect((await request.get(path, { maxRedirects: 0 })).status()).toBe(404);
    }

    const published = page.waitForResponse(response => new URL(response.url()).pathname.endsWith("/publish") && response.request().method() === "POST");
    await page.getByRole("button", { name: "发布文章", exact: true }).click();
    expect((await published).status()).toBe(200);
    post = (await (await published).json()).post;
    const redirect = await request.get(legacyPath + "?from=legacy", { maxRedirects: 0 });
    expect(redirect.status()).toBe(308);
    expect(redirect.headers().location).toBe(publicPath + "?from=legacy");
    await visitor.goto(publicPath);
    await expect(visitor.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await expect(visitor.locator('link[rel="canonical"]')).toHaveAttribute("href", origin + publicPath);
    await expect(visitor.locator('meta[property="og:image"]')).toHaveAttribute("content", origin + coverPath);
    await expect(visitor.locator(".blog-article__hero img")).toHaveAttribute("src", heroPath);
    await expect(visitor.locator(".blog-article__hero img")).toHaveAttribute("width", "2560");
    const lead = visitor.getByRole("link", { name: "查看头图原图" });
    await expect(lead).toHaveAttribute("href", heroPath);
    await expect(visitor.locator(".cm-language a").first()).toHaveAttribute("href", /^https?:/);
    await lead.click();
    await expect(visitor.locator(".blog-lightbox[open] img")).toHaveAttribute("src", heroPath);
    await expect.poll(() => visitor.evaluate(() => history.state?.cmLayer)).toBe(1);
    await visitor.goBack();
    await expect(visitor.locator(".blog-lightbox")).not.toBeVisible();
    await expect(lead).toBeFocused();
    await expect(visitor).toHaveURL(origin + publicPath);
    expect(await (await request.get(coverPath)).body()).toEqual(coverFile);
    expect(await (await request.get(heroPath)).body()).toEqual(heroFile);
    await expect(visitor.locator(".blog-byline time")).toHaveText("2025-01-03");
    await expect(visitor.locator(".cm-header")).toHaveCount(1);
    await expect(visitor.locator(".cm-trail ol a").last()).toHaveAttribute("href", "/blog");
    await expect(visitor.locator(".blog-byline")).toContainText(authorName);
    await expect(visitor.locator("figcaption")).toHaveText(["第一张图注", "第二张图注"]);
    await expect(visitor.getByText("公众号长文最终段", { exact: true })).toBeVisible();
    await expect(visitor.locator(".blog-prose__embed a")).toHaveAttribute("href", source);
    const publicImage = await visitor.locator(".blog-prose img").first().getAttribute("src");
    expect(publicImage?.startsWith("/media/blog/")).toBe(true);
    expect((await request.get(publicImage!)).status()).toBe(200);
    const legacyImage = "/media" + legacyPath + "/" + publicImage!.split("/").at(-1);
    expect((await request.get(legacyImage)).status()).toBe(200);
    await expect(visitor.getByRole("button", { name: "放大查看：" + alt })).toBeVisible();

    const newTitle = "Another synthetic review " + suffix;
    const second = await context.request.post("/api/v1/admin/blog/posts", { headers, data: {
      ...post!.draft, title: newTitle, summary: "", locale: "en", displayDate: "2026-10-03", sourceUrl: "",
      coverImageId: null, heroImageId: null,
      events: [], seriesIds: [], photoIds: [],
    } });
    expect(second.status()).toBe(201);
    newer = (await second.json()).post;
    const secondPublication = await context.request.post("/api/v1/admin/blog/posts/" + newer!.id + "/publish", { headers: putVersion(newer!.version) });
    expect(secondPublication.status()).toBe(200);
    newer = (await secondPublication.json()).post;
    await visitor.goto("/blog");
    await expect(visitor.locator(".blog-story h2")).toHaveText([newTitle, title]);
    const firstRow = visitor.getByRole("link", { name: newTitle, exact: true });
    const secondRow = visitor.getByRole("link", { name: title, exact: true });
    await expect(firstRow.locator("img")).toHaveAttribute("src", "/media/blog/" + newer!.shortId + "/" + publicImage!.split("/").at(-1));
    await expect(firstRow).toContainText("合成长文第 1 段");
    await expect(secondRow).toHaveAttribute("href", publicPath);
    await expect(secondRow.locator("img")).toHaveAttribute("src", coverPath);
    await expect(secondRow.locator(".blog-story__picture")).toHaveCSS("aspect-ratio", "16 / 9");
    await secondRow.scrollIntoViewIfNeeded();
    await visitor.evaluate(() => document.fonts.ready);
    const fullTitleIsVisible = await secondRow.locator("h2").evaluate(heading => {
      const text = document.createRange();
      text.selectNodeContents(heading);
      const bounds = text.getBoundingClientRect();
      const card = heading.closest(".blog-story")!.getBoundingClientRect();
      const style = getComputedStyle(heading);
      return style.getPropertyValue("-webkit-line-clamp") === "none" && style.overflowY === "visible"
        && bounds.top >= card.top && bounds.bottom <= card.bottom
        && bounds.left >= card.left && bounds.right <= card.right;
    });
    expect(fullTitleIsVisible).toBe(true);
    const [firstRect, secondRect] = await Promise.all([firstRow.boundingBox(), secondRow.boundingBox()]);
    expect(secondRect!.width).toBeCloseTo(firstRect!.width);
    expect(secondRect!.y).toBeGreaterThanOrEqual(firstRect!.y + firstRect!.height);
    const deactivated = await context.request.put("/api/v1/admin/blog/authors/" + post!.draft.authorId, {
      headers: putVersion(1), data: { displayName: authorName, active: false },
    });
    expect(deactivated.status()).toBe(200);
    await visitor.goto(publicPath);
    await expect(visitor.locator(".blog-byline")).toContainText(authorName);

    const translationPath = "**/api/v1/blog/*/translation";
    await visitor.route(translationPath, route => route.fulfill({
      status: 503, json: { error: { message: "全文翻译暂不可用。" } },
    }), { times: 1 });
    await visitor.getByRole("button", { name: "English" }).click();
    await expect(visitor.getByRole("alert")).toContainText("全文翻译暂不可用");
    await expect(visitor.getByRole("heading", { name: originalTitle, exact: true })).toBeVisible();
    let translationRequests = 0;
    await visitor.route(translationPath, route => {
      translationRequests++;
      return translationRequests === 1 ? route.fulfill({ status: 202, json: { done: 0, total: 1 } }) : route.fulfill({
        status: 200, json: { locale: "en", revisionId: post!.revisionId, title: "Synthetic English recap", summary: "", body: post!.draft.body },
      });
    });
    await visitor.getByRole("button", { name: "English" }).click();
    await expect(visitor.getByRole("heading", { name: "Synthetic English recap" })).toBeVisible();
    await expect(visitor.locator(".blog-article__hero img")).toHaveAttribute("src", heroPath);
    await visitor.getByRole("button", { name: "View original" }).click();
    await expect(visitor.getByRole("heading", { name: title, exact: true })).toBeVisible();

    await visitor.goto("/series/" + slug);
    await expect(visitor.locator("#series-blog").getByRole("link", { name: title, exact: true })).toHaveCount(1);
    await expect(visitor.locator("#series-events").getByRole("link", { name: title, exact: true })).toHaveCount(1);
    await visitor.goto("/events/" + event!.id);
    await expect(visitor.getByRole("link", { name: title, exact: true })).toBeVisible();

    await page.getByLabel("文章标题").fill(title + " · 待更新");
    await page.getByRole("button", { name: "使用列表封面" }).click();
    saved = page.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/admin/blog/posts/" + post!.id && response.request().method() === "PUT");
    await page.getByRole("button", { name: "保存草稿" }).click();
    expect((await saved).status()).toBe(200);
    post = (await (await saved).json()).post;
    await visitor.goto(publicPath);
    await expect(visitor.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await expect(visitor.locator(".blog-article__hero img")).toHaveAttribute("src", heroPath);

    expect((await context.request.patch("/api/v1/admin/photos/" + photo!.id, {
      headers: putVersion(photo!.version), data: { status: "unpublished" },
    })).ok()).toBe(true);
    await visitor.reload();
    await expect(visitor.getByRole("button", { name: "放大查看：" + alt })).toHaveCount(0);
    const updated = page.waitForResponse(response => response.url().endsWith("/publish") && response.request().method() === "POST");
    await page.getByRole("button", { name: "更新公开版本" }).click();
    expect((await updated).status()).toBe(200);
    post = (await (await updated).json()).post;
    expect("/b/" + post!.shortId).toBe(publicPath);
    await visitor.goto(legacyPath);
    await expect(visitor).toHaveURL(origin + publicPath);
    await expect(visitor.getByRole("heading", { name: title + " · 待更新", exact: true })).toBeVisible();
    await expect(visitor.locator(".blog-article__hero img")).toHaveAttribute("src", coverPath);
    expect((await request.get(heroPath)).status()).toBe(404);
    await page.getByRole("button", { name: "下架", exact: true }).click();
    const withdrawn = page.waitForResponse(response => response.url().endsWith("/unpublish") && response.request().method() === "POST");
    await page.getByRole("button", { name: "确认下架", exact: true }).click();
    expect((await withdrawn).status()).toBe(200);
    post = (await (await withdrawn).json()).post;
    expect((await request.get(publicPath)).status()).toBe(404);
    expect((await request.get(legacyPath, { maxRedirects: 0 })).status()).toBe(404);
    expect((await request.get(coverPath)).status()).toBe(404);
    expect((await request.get(publicImage!)).status()).toBe(404);
    await visitor.goto("/series/" + slug);
    await expect(visitor.locator("#series-blog").getByRole("link", { name: title, exact: true })).toHaveCount(0);
    expect(errors).toEqual([]);
  } finally {
    if (post?.revisionId) await context.request.post("/api/v1/admin/blog/posts/" + post.id + "/unpublish", { headers: putVersion(post.version) });
    if (newer?.revisionId) await context.request.post("/api/v1/admin/blog/posts/" + newer.id + "/unpublish", { headers: putVersion(newer.version) });
    async function hide(path: string, property: "series" | "photo" | "event") {
      const response = await context.request.get(path);
      if (!response.ok()) return;
      const item = (await response.json())[property];
      if (item.status !== "unpublished") await context.request.patch(path, { headers: putVersion(item.version), data: { status: "unpublished" } });
    }
    if (photo) await hide("/api/v1/admin/photos/" + photo.id, "photo");
    if (event) await hide("/api/v1/admin/events/" + event.id, "event");
    if (series) await hide("/api/v1/admin/series/" + series.id, "series");
    if (archive) {
      const current = (await (await context.request.get(archivePath)).json()).event as ArchiveEvent;
      const { title, summary, category, initiator, seriesId, status } = archive;
      await context.request.patch(archivePath, { headers: putVersion(current.version), data: { title, summary, category, initiator, seriesId, status } });
    }
    await visitor.close();
  }
});
test("photo batch limit, independent captions, local previews and failed-only retry", async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(180_000);
  await signIn(context);
  await page.goto("/admin/photos");
  await page.getByRole("button", { name: "上传新照片 ＋" }).click();
  const picker = page.getByLabel("选择照片 *", { exact: true });
  const files = Array.from({ length: 51 }, (_, i) => ({
    name: "photo-" + (i + 1) + ".png",
    mimeType: "image/png",
    buffer: i === 0 ? image : logo,
  }));
  await picker.setInputFiles(files);
  await expect(page.getByRole("alert")).toContainText("最多 50 张");
  const cards = page.locator(".photo-entry");
  await expect(cards).toHaveCount(0);
  await picker.setInputFiles(files.slice(0, 50));
  await expect(cards).toHaveCount(50);
  await cards.first().getByLabel("照片说明 *").fill("草地上的圆桌");
  await cards.last().getByLabel("照片说明 *").fill("厨房的灯");
  await expect(page.locator(".photo-entry__preview img")).toHaveCount(50, {
    timeout: 45000,
  });
  await expect(page.getByRole("status")).toContainText("待保存 50 张", {
    timeout: 45000,
  });
  await expect(cards.nth(1).getByLabel("照片说明 *")).toHaveValue("");
  await expect(cards.first().getByLabel("照片说明 *")).toHaveValue(
    "草地上的圆桌",
  );
  await expect(cards.last().getByLabel("照片说明 *")).toHaveValue("厨房的灯");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.locator(".photo-progress").scrollIntoViewIfNeeded();
  await testInfo.attach("photo-batch", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  await page.getByRole("button", { name: "清空编辑区" }).click({ trial: true });
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "清空编辑区" }).click();
  await page.getByRole("button", { name: "上传新照片 ＋" }).click();
  await picker.setInputFiles(files.slice(0, 2));
  await expect(page.getByRole("status")).toContainText("待保存 2 张");
  const caption = "合成批量测试 " + randomUUID().slice(0, 8);
  await cards
    .first()
    .getByLabel("照片说明 *")
    .fill(caption + " A");
  await cards
    .last()
    .getByLabel("照片说明 *")
    .fill(caption + " B");
  let attempts = 0;
  await page.route("**/api/v1/admin/photos", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    if (++attempts === 1)
      return route.fulfill({
        status: 503,
        json: { error: { message: "合成临时故障" } },
      });
    return route.continue();
  });
  await page.getByRole("button", { name: "批量保存 2 张" }).click();
  await expect(page.getByRole("status")).toContainText("1 张未保存");
  await page.getByRole("button", { name: "批量保存 1 张" }).click();
  await expect(page.getByRole("status")).toHaveText("照片已保存 1 张。");
  expect(attempts).toBe(3);
  await page.getByLabel("查找照片", { exact: true }).fill(caption);
  await expect(page.locator(".content-grid--photos article")).toHaveCount(2);
});

// Only runs against the local test server with synthetic administrator fixtures.
test("private phone inbox receives photos with no anonymous download", async ({ context, page, request, baseURL }) => {
  test.skip(baseURL !== origin, "local fixtures only");
  test.setTimeout(75_000);
  await signIn(context);
  await page.goto("/admin/inbox");
  await expect(page.getByRole("heading", {name:"采集箱", exact:true})).toBeVisible();
  await page.getByRole("button", { name:"连接拾页" }).click();
  const response = page.waitForResponse(r => r.url().endsWith("/api/v1/admin/api-keys") && r.request().method()==="POST");
  await page.getByRole("button", { name:"生成 7 天采集密钥" }).click();
  const issued = await response;
  expect(issued.status()).toBe(201);
  const {token,key} = await issued.json();
  const api = "/api/v1/integrations/link-inbox/inbox/";
  const auth = {Authorization:"Bearer "+token};
  const id = randomUUID();
  try {
    expect((await request.get(api+"catalog")).status()).toBe(401);
    expect((await request.get(api+"catalog",{headers:auth})).status()).toBe(200);
    const bytes = await page.screenshot({type:"jpeg", quality:65, clip:{x:0,y:0,width:96,height:96}});
    const note = "Test receipt " + id;
    const digest = createHash("sha256").update(bytes).digest("hex");
    const manifest = {version:1,id,createdAt:new Date().toISOString(),text:"剪藏原文 https://mp.weixin.qq.com/s/synthetic_test",note,container:"photo",
      files:[{name:"local.jpg",mime:"image/jpeg",bytes:bytes.length,sha256:digest}]};
    const result = await request.put(api+id+"/0",{headers:auth,multipart:{
      manifest:JSON.stringify(manifest),asset:{name:"asset",mimeType:"application/octet-stream",buffer:bytes},
    }});
    expect(result.status()).toBe(200);
    expect(await result.json()).toEqual({version:1,id,slot:0,stored:true});
    const download = "/api/v1/admin/inbox/link-inbox/"+id+"/0";
    expect((await request.get(download)).status()).toBe(401);
    const file = await context.request.get(download);
    expect(file.status()).toBe(200);
    expect(file.headers()["cache-control"]).toContain("no-store");
    expect(await file.body()).toEqual(bytes);
    await page.reload();
    await expect(page.getByRole("heading",{name:note})).toBeVisible();
    const doc=await context.request.post("/api/v1/admin/studio/spaces/personal/docs",{headers,data:{title:"引用测试",html:"<p>合成文字</p>"}});
    expect(doc.ok()).toBeTruthy();
    const article=await doc.json();
    await page.locator("article").filter({has:page.getByRole("heading",{name:note})}).getByRole("link",{name:"引用到文稿"}).click();
    await expect(page.getByText(/指定剪藏/)).toBeVisible();
    await page.getByLabel("搜索官网和剪藏").fill(note);
    const card=page.locator(".site-list article").filter({has:page.getByRole("button",{name:"插入文字"})}).first();
    await card.getByRole("button",{name:"引用公众号原文"}).click();
    await expect(card.getByText("已关联")).toBeVisible();
    await page.getByLabel("搜索官网和剪藏").fill("local.jpg");
    await page.locator(".site-list article").first().getByRole("button",{name:"插入图片"}).click();
    await expect(page.locator(".site-list article").first().getByText("已关联")).toBeVisible();
    await page.getByRole("button",{name:"完成",exact:true}).click();
    await expect.poll(async()=>{const r=await context.request.get("/api/v1/admin/studio/spaces/personal/docs/"+article.id);return (await r.json()).html}).toContain(download);
    await page.reload();
    await expect(page.locator('.ProseMirror a[href="https://mp.weixin.qq.com/s/synthetic_test"]').first()).toBeVisible();
    await expect(page.locator(".ProseMirror img").first()).toBeVisible();
  } finally {
    await context.request.post("/api/v1/admin/api-keys/"+key.id+"/revoke",{headers,data:{}});
  }
});

test("private Studio loads the real editor, saves references, and checks revisions",async({page,context,request,baseURL})=>{
 test.skip(baseURL!==origin,"local fixtures only");
 test.setTimeout(75000);
 const path="/api/v1/admin/studio", docs=path+"/spaces/personal/docs";
 expect((await request.get(path+"/library")).status()).toBe(401);
 await signIn(context);
 const api=context.request;
 const data=await api.get(path+"/library");
 expect(data.status()).toBe(200);
 const {options}=await data.json();
 expect(options).toEqual(expect.arrayContaining([expect.objectContaining({key:"series:program:ai-3d"}),expect.objectContaining({key:"place:1"})]));
 const title="Studio "+randomUUID();
 const initial=await api.post(docs,{headers,data:{title,html:"<p>合成文字</p>"}});
 expect(initial.status()).toBe(200);
 const d=await initial.json(),url=docs+"/"+d.id;
 const v=await api.post(url+"/versions",{headers,data:{label:"保存测试",revision:1}});
 expect(v.status()).toBe(200);
 expect((await api.put(url,{headers,data:{...d,title:"更新",sources:["place:1"]}})).status()).toBe(200);
 expect((await api.put(url,{headers,data:d})).status()).toBe(409);
 expect((await api.post(url+"/restore",{headers,data:{versionId:(await v.json()).id,revision:2}})).status()).toBe(200);
 expect((await request.get(url)).status()).toBe(401);
 await page.goto("/admin/studio");
 expect(options.some((o:{kind:string;href?:string;text?:string})=>o.kind==="活动"&&o.href?.startsWith("https://")&&o.text)).toBeTruthy();
 await expect(page.getByRole("textbox",{name:"正文",exact:true}).or(page.locator('[contenteditable=true][aria-label="正文"]')).first()).toBeVisible({timeout:20000});
});

test("map visitors find a shop, vote once, post, and an editor can update the place and hide a comment", async ({
  page,
  context,
  browser,
  request,
}) => {
  test.setTimeout(90000);
  const suffix = randomUUID().slice(0, 7);
  const route = origin + "/api/v1/places/118";
  const before = (await (await request.get(route)).json()).place;
  expect((await request.post(origin + "/api/v1/admin/places/118", { headers, data: {} })).status()).toBe(401);
  await page.goto("/map");
  await page.getByRole("searchbox").fill("燕窝");
  await expect(page.locator(".place-name")).toHaveCount(1);
  await page.locator(".place-info").click();
  await expect(page).toHaveURL(/\/map\/118$/);
  await expect(page.locator("meta[property='og:url']")).toHaveAttribute(
    "content",
    "https://cmi.community/map/118",
  );
  if (!before.voted) await page.locator(".place-like").click();
  await expect(page.locator(".place-like")).toHaveAttribute("aria-pressed", "true");
  const other = await browser.newContext({ baseURL: origin });
  try {
    const vote = await other.request.post(route + "/vote", { headers, data: {} });
    expect(await vote.json()).toEqual({ votes: before.votes + Number(!before.voted), voted: true });
    const comment = "<em>" + suffix + "</em>";
    // A returning voter can see an already-pressed vote on the server-rendered page.
    // Wait for the detail page to hydrate before editing the controlled field.
    await expect(page.locator(".cm-language a").first()).toHaveAttribute("href", /^https?:/);
    await page.getByLabel("留言内容").fill(comment);
    await page.getByRole("button", { name: "发布留言" }).click();
    await expect(page.locator("#comments article").first()).toContainText(comment);
    await expect(page.locator("#comments article em")).toHaveCount(0);
    await expect(page.locator("#comments article").first()).toContainText("匿名");
    const guest = await other.newPage();
    await guest.goto("/map?q=bird+nest");
    await expect(guest.locator("#place-118 .place-actions a").first()).toContainText(
      String(before.comments + 1),
    );
    await signIn(context);
    await page.goto("/admin/places?id=118");
    const linked = page.locator(".place-options label").filter({ hasText: "牛来" }).first().locator("input");
    await linked.check();
    await page.getByText("从本机手记读入这一处").click();
    await page.getByLabel("选择手记文件").setInputFiles({
      name: "local-draft.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({
        format: "cmi-place-notes/1",
        rows: [{id:118,title:before.title,met:"合成日期",recommendation:"合成验收 " + suffix}],
      })),
    });
    await expect(page.getByLabel("我们为什么推荐")).toHaveValue(before.recommendation);
    await page.getByRole("button",{name:"填入当前表单"}).click();
    await expect(page.getByLabel(/初遇时间/)).toHaveValue("合成日期");
    await expect(page.getByLabel("我们为什么推荐")).toHaveValue("合成验收 " + suffix);
    expect((await (await request.get(route)).json()).place.recommendation).toBe(before.recommendation);
    await page.getByRole("button", { name: "保存地点" }).click();
    await expect(page.getByRole("status")).toContainText("已保存");
    await guest.goto("/search?q=" + suffix);
    await expect(guest.locator("main a[href='/map/118']")).toHaveCount(1);
    await page
      .locator("article")
      .filter({ hasText: comment })
      .getByRole("button", { name: "隐藏留言" })
      .click();
    await expect(page.locator("article").filter({ hasText: comment })).toContainText("恢复展示");
    await guest.goto("/map/118");
    await expect(guest.locator(".place-story")).toContainText(suffix);
    await expect(guest.locator("#comments")).not.toContainText(comment);
    await expect(guest.locator(".place-links")).toContainText("牛来");
    await linked.uncheck();
    await page.getByLabel("我们为什么推荐").fill(before.recommendation);
    await page.getByLabel(/初遇时间/).fill(before.met);
    await page.getByRole("button", { name: "保存地点" }).click();
    await expect(page.getByRole("status")).toContainText("已保存");
  } finally {
    await other.close();
  }
});

test("place links, tag filtering, interactive pins and manual sharing work on narrow screens", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  // No requests to external map services during automated regression.
  await page.route("https://tile.openstreetmap.org/**", (r) => r.abort());
  await page.goto("/map?q=shampoo");
  await expect(page.locator("#place-82")).toBeVisible();
  await expect(page.locator(".cm-language a[lang=en]")).toHaveAttribute("href", /q=shampoo/);
  await page.locator("#place-82 .place-tags button").first().click();
  await expect(page.locator(".places-summary button")).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveValue("");
  await page.locator(".places-summary button").click();
  await page.getByRole("searchbox").fill("燕窝");
  await page.locator(".place-toggle button").last().click();
  await expect(page.locator(".cmi-pin")).toHaveCount(1);
  await page.locator(".cmi-pin").click();
  await expect(page.locator(".place-info")).toHaveAttribute("href", "/map/118");
  await page.locator(".place-share button").first().click();
  await expect(page.getByLabel("复制链接")).toHaveValue(origin + "/map/118");
  await page.locator(".place-info").click();
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/map/118?lang=en");
  await expect(page.locator("main h1")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
