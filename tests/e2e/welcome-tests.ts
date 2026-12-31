import { expect, test } from "@playwright/test";
import { COMMUNITY_LINKS } from "../../app/shared/community-socials";

const workshop = "https://program.cmi.community/3D-AI-workshop?lang=en#gifts";
const prints = "https://tool.cmi.community/ukiyo-e/?lang=en";

export function defineWelcomeTests(waytoagiUrl: string) {
  test("New Year invitation links to the complete illustrated article and both books", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.setFixedTime(new Date("2026-12-30T10:00:00+07:00"));
    await page.route("**/api/v1/nye", route => route.fulfill({json:{entries:[],open:true,onsite:false,direct:true,roasts:0}}));
    await page.routeWebSocket("**/api/v1/nye/live", socket => socket.send(JSON.stringify({type:"seed",entries:[],more:false,total:0,hearts:7})));
    const pages: string[] = [];
    page.on("request", req => { if (/books\/\d-\d+\.webp/.test(req.url())) pages.push(req.url()); });
    await page.goto("/?lang=zh", { waitUntil: "domcontentloaded" });
    const action = page.locator(".nye-banner a");
    await expect(action).toHaveCount(1);
    await expect(action).toHaveAccessibleName(/CMI 2026.*跨年活动实况.*立即进入/);
    await expect(action.locator(".nye-button")).toBeInViewport({ ratio: 1 });
    await action.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".nye-editorial h1")).toHaveText("CMI 社区跨年庆典");
    await expect(page.locator(".nye-salute")).toContainText("2026，感谢有你");
    await expect(page.locator(".nye-lead")).toContainText("2027 年元旦");
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /CMI 社区跨年庆典/);
    await expect(page.locator(".nye-article")).toHaveCount(0);
    await expect(page.locator(".nye-entry .ny-support b")).toHaveText("7");
    const times = page.locator("#schedule li time");
    await expect(times).toHaveText(["10:00","13:00","16:00","18:00","19:00","19:30","00:00"]);
    await page.locator("#schedule .ny-zones button").last().click();
    await expect(times).toHaveText(["11:00","14:00","17:00","19:00","20:00","20:30","01:00"]);
    await expect(page.locator(".ny-highlights")).toContainText("北京时间 · 20:00");
    await page.locator("#schedule .ny-zones button").first().click();
    await expect(page.locator(".nye-entry a").first()).toHaveAttribute("href", /screen=welcome/);
    await page.locator('.ny-dock a[href="#fire"]').click();
    const room = page.locator("#fire .px-room");
    const question = room.locator(".px-prompt h2");
    const explore = room.locator(".px-links button").first();
    const options = room.locator(".px-topic .px-options button");
    await expect(question).toBeInViewport();
    await expect(question).toContainText("这一年，你过得好吗？");
    await room.locator(".px-links button").nth(1).click();
    await expect(room).toHaveAttribute("data-topic", /^story-\d{2}$/);
    const drawn = await question.innerText();
    await expect(room.locator(".px-theme")).toHaveText("聊聊你的 2026 和 2027");
    await expect(page.locator("#fire .px-radio")).toContainText("赛博篝火夜聊");
    await explore.click();
    await expect(options).toHaveCount(3);
    await room.locator(".px-topic header button").first().click();
    await expect(options).toHaveCount(6);
    await expect(room.locator(".px-options [data-main=true]")).toHaveCount(3);
    await room.locator(".px-rail button").nth(1).click();
    await expect(room.locator(".ny-ledger")).toBeVisible();
    await expect(room.locator(".px-sky")).toHaveCount(0);
    await room.locator(".px-rail button").nth(1).click();
    await expect(room.locator(".px-sky")).toHaveCount(1);
    await room.locator(".px-immerse").click();
    await expect(room.locator(".px-prompt")).toBeHidden();
    await expect(room.locator(".px-composer")).toBeHidden();
    await expect(room.locator(".px-plate")).toBeHidden();
    await expect(room.locator(".px-skewer")).toBeVisible();
    await room.locator(".px-peek button").first().click();
    await expect(room.locator(".px-sky")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(room.locator(".px-plate")).toBeVisible();
    await room.locator(".px-sweet").click();
    await expect(room.locator(".px-skewer")).toBeVisible();
    await expect(page.locator("dialog")).toHaveCount(0);
    await room.locator(".px-skewer").press("Space");
    await page.keyboard.press("Escape");
    await expect(room.locator(".px-skewer")).toHaveCount(0);
    await explore.click();
    await options.last().click();
    await expect(room).toHaveAttribute("data-topic", /^story-\d{2}-2$/);
    await expect(question).not.toHaveText(drawn);
    await explore.click();
    await expect(question).toHaveText(drawn);
    await expect(page.locator("#words .ny-cross")).toContainText("我与 CMI 交汇的瞬间");
    await expect(page.locator("#words .ny-souvenirs button")).toHaveCount(4);
    await expect(page.locator(".ny-milestones button")).toHaveCount(6);
    await page.locator(".ny-milestones button").first().click();
    await expect(question).toContainText("有人出摊");
    await expect(options).toHaveCount(3);
    await room.locator(".px-input textarea").fill("第一行");
    await room.locator(".px-input textarea").press("Enter");
    await expect(room.locator(".px-input textarea")).toHaveValue("第一行\n");
    await room.locator(".px-input button").click();
    await expect(room.locator(".px-notice")).toBeVisible();
    await room.locator(".px-notice button").last().click();
    await page.locator(".ny-bubble").click();
    await expect(page.locator("dialog.ny-chat")).toBeVisible();
    await expect(page.locator(".ny-say textarea[name=chat]")).toHaveAttribute("rows", "3");
    await expect(page.locator(".ny-say-controls .ny-hold")).toBeVisible();
    await expect(page.locator(".ny-say-controls .ny-action")).toBeVisible();
    await page.locator(".ny-chat header button").click();
    await page.locator(".nye-entry a").last().click();
    await expect(page.locator(".nye-article img")).toHaveCount(14);
    await page.locator('.nye-index a[href="#schedule"]').click();
    await page.locator('#schedule a[href="#fire"]').click();
    await expect(page.locator(".nye-article #fire > h3")).toBeInViewport();
    await page.locator('.nye-index a[href$="#comics"]').click();
    await expect(page.locator(".nye-books a")).toHaveCount(2);
    expect(pages).toEqual([]);
    await page.locator(".nye-books a").first().click();
    const image = page.locator(".nye-frame img");
    await expect(image).toHaveAttribute("src", /1-0\.webp$/);
    await expect(page.locator(".nye-reader header button")).toBeEnabled();
    await page.getByRole("link", { name: "下一页" }).click();
    await expect(image).toHaveAttribute("src", /1-1\.webp$/);
    await page.keyboard.press("ArrowLeft");
    await expect(image).toHaveAttribute("src", /1-0\.webp$/);
    await page.locator(".nye-reader select").selectOption("20");
    await page.getByRole("link", { name: "读下篇" }).click();
    await expect(image).toHaveAttribute("src", /2-0\.webp$/);
    await page.locator(".nye-reader header button").click();
    await expect(page.locator(".nye-frame")).toHaveAttribute("data-zoom", "true");
    await page.locator(".nye-reader select").selectOption("19");
    await expect(image).toHaveAttribute("src", /2-18\.webp$/);
    await page.getByRole("link", { name: "回专页" }).click();
    await expect(page.locator(".nye-shelf h2")).toBeInViewport();
  });

  test("the letter anchor opens a blank page in place and makes a private PNG without posting", async ({page})=>{
    const sent:string[]=[];
    page.on("request",r=>{if(r.method()==="POST"&&r.url().includes("/api/v1/nye"))sent.push(r.url())});
    await page.goto("/new-year/2026");
    await page.locator('.ny-dock [href="#letter"]').click();
    const desk=page.locator("#letter");
    await expect(desk).toBeInViewport();
    await expect(page.locator("dialog")).toHaveCount(0);
    await desk.locator("textarea").fill("谢谢你。\n明年再见。");
    await desk.getByText("存到本机",{exact:true}).click();
    await expect(desk.locator("select")).toBeVisible();
    await desk.locator(".ny-mail-main").click();
    await expect(desk.locator(".ny-finished img")).toHaveAttribute("src",/^blob:/);
    const [file]=await Promise.all([page.waitForEvent("download"),desk.locator(".ny-mail-main").click()]);
    expect(file.suggestedFilename()).toMatch(/\.png$/);
    await page.reload();
    await expect(desk.locator("select")).toBeVisible();
    await expect(desk.locator("textarea")).toHaveValue("");
    await desk.locator("select").selectOption({index:1});
    await expect(desk.locator("textarea")).toHaveValue("谢谢你。\n明年再见。");
    expect(sent).toEqual([]);
  });

  test("the opening shares a public link and sends consecutive likes to the fireside", async ({ page }) => {
    let total = 8;
    await page.routeWebSocket("**/api/v1/nye/live", socket => {
      socket.onMessage(raw => {
        const note = JSON.parse(raw.toString());
        if (note.type === "cheer") {
          total += note.count;
          socket.send(JSON.stringify({type:"hearts", hearts:total, receipt:note.receipt}));
        }
      });
      socket.send(JSON.stringify({type:"seed",entries:[],more:false,total:0,hearts:total}));
    });
    await page.goto("/new-year/2026");
    const likes = page.locator(".nye-entry .ny-support");
    await expect(likes.locator("b")).toHaveText("8");
    for (let i=0;i<3;i++) await likes.click();
    await expect(page.locator("#fire .ny-support b")).toHaveText("11");
    await expect.poll(()=>total).toBe(11);
    await page.locator(".nye-entry a").first().click();
    await expect(page.locator(".ny-welcome h1")).toHaveText("CMI 社区跨年庆典");
    await expect(page.locator(".ny-welcome .ny-support b")).toHaveText("11");
    await expect(page.locator(".ny-welcome .ny-pass svg")).toBeVisible();
    await page.locator(".ny-stage-head .ny-share").click();
    await expect(page.locator(".ny-share-sheet section > svg")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".ny-share-sheet")).toHaveCount(0);
  });

  test("New Year screens keep the brand and count forward at Chiang Mai midnight", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-31T23:59:59+07:00"));
    await page.goto("/new-year/2026?screen=schedule");
    const clock=page.locator(".ny-party-clock");
    await expect(clock.locator("time")).toHaveText("00:00:01");
    await page.clock.setFixedTime(new Date("2027-01-01T00:00:00+07:00"));
    await expect(clock).toContainText("Welcome to 2027");
    await expect(clock.locator("time")).toHaveText("+00:00:00");
    await page.clock.setFixedTime(new Date("2027-01-01T01:03:02+07:00"));
    const tabs=page.locator(".ny-scene-tabs>button");
    await expect(tabs).toHaveText(["欢迎页","庆典日程","照片墙","写一封信","赛博篝火夜聊","送祝福","玩玻璃","年度混剪","跨年倒数"]);
    const fire = tabs.filter({hasText:"赛博篝火夜聊"});
    await expect(fire.locator(".px-mark")).toBeVisible();
    for(const tab of await tabs.all()){
      await tab.click();
      await expect(tab).toHaveAttribute("aria-pressed","true");
      if (await tab.getAttribute("data-scene")==="fire") {
        await expect(page.locator(".px-fire")).toBeVisible();
        await expect(page.locator(".px-input textarea")).toBeVisible();
        await page.locator(".px-input textarea").evaluate(el => el.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true})));
        await expect(fire).toHaveAttribute("aria-pressed","true");
      }
      await expect(page.locator(".ny-stage-head .ny-share")).toBeVisible();
      await expect(page.locator(".ny-signature img")).toBeVisible();
      await expect(page.locator(".ny-signature")).toContainText("CMI Community");
      await expect(clock.locator("img")).toBeVisible();
      await expect(clock.locator("time")).toHaveText("+01:03:02");
    }
  });

  test("the projected post office links straight to a private letter for the selected year", async ({ page }) => {
    await page.goto("/new-year/2026?screen=letter");
    const invite = page.locator(".ny-letter-stage");
    await expect(invite.locator(".ny-paper svg")).toBeVisible();
    await expect(page.locator("textarea, #letter, .ny-pass")).toHaveCount(0);
    const write = invite.getByRole("link");
    await expect(write).toHaveAttribute("href", "/new-year/2026?to=2027#write");
    await invite.getByRole("button", { name: "写给 2026" }).click();
    await expect(write).toHaveAttribute("href", "/new-year/2026?to=2026#write");
    await write.click();
    await expect(page.locator("#write .ny-paper label")).toHaveText("写给 2026 年的我");
    await expect(page.locator("#ny-writing")).toBeInViewport();
  });

  test("the programme moves once on an end signal from its own player", async ({ page })=>{
    await page.route(/^https:\/\/(www\.youtube-nocookie\.com|player\.bilibili\.com)\//, route=>route.fulfill({contentType:"text/html",body:"<body>Test player</body>"}));
    await page.goto("/new-year/2026?screen=cinema");
    await expect(page.locator(".ny-projection iframe")).toHaveCount(0);
    await expect(page.locator(".ny-party-clock")).toBeVisible();
    await page.locator(".ny-marquee").click();
    const player=page.frameLocator(".ny-projection iframe").locator("body");
    const entries=page.locator(".ny-projection li button");
    await expect(player).toHaveText("Test player");
    await player.evaluate(()=>parent.postMessage({event:"onStateChange",info:2},"*"));
    await expect(entries.nth(0)).toHaveAttribute("aria-pressed","true");
    await player.evaluate(()=>{for(let i=0;i<2;i++)parent.postMessage({event:"onStateChange",info:0},"*")});
    await expect(entries.nth(1)).toHaveAttribute("aria-pressed","true");
    const toggle=page.locator(".ny-sequence [role=switch]");
    await toggle.click();
    await player.evaluate(()=>parent.postMessage({type:"ended"},"*"));
    await expect(entries.nth(1)).toHaveAttribute("aria-pressed","true");
    await toggle.click();
    await player.evaluate(()=>parent.postMessage({type:"ended"},"*"));
    await expect(entries.nth(2)).toHaveAttribute("aria-pressed","true");
    await entries.last().click();
    await expect(page.locator(".ny-skip")).toHaveCount(0);
  });

  test("a live photo interrupts the slideshow and disappears after withdrawal without reloading", async ({ page }) => {
    let posted = false;
    let notify: (() => void) | undefined;
    await page.route("**/api/v1/nye", r=>r.fulfill({json:{entries:[],open:true,direct:true}}));
    await page.route("**/api/v1/nye/gallery?*", r=>r.fulfill({json:{
      accepting:true,more:false,total:posted ? 1 : 0,
      entries:posted ? [{id:42,author:"",body:"Test image",state:"public",mine:0,created:10}] : []
    }}));
    await page.route("**/api/v1/nye/gallery/42", r=>r.fulfill({path:"public/brand/cmi-community-logo.png",contentType:"image/png"}));
    await page.routeWebSocket("**/api/v1/nye/live", ws=>{
      notify=()=>ws.send(JSON.stringify({type:"changed",area:"gallery"}));
      ws.send(JSON.stringify({type:"seed",entries:[],total:0,hearts:0}));
    });
    await page.goto("/new-year/2026?screen=memory");
    const hero=page.locator(".ny-keepsake figure");
    await expect(page.locator('.ny-scene-tabs [aria-pressed=true]')).toHaveText("照片墙");
    await expect(hero).toHaveAttribute("data-source","archive");
    await expect(page.locator(".ny-keepsake .ny-turn")).toContainText("0 张投稿");
    await expect.poll(()=>!!notify).toBe(true);
    const origin=await page.evaluate(()=>performance.timeOrigin);
    posted=true;
    notify!();
    await expect(hero.locator("img")).toHaveAttribute("src","/api/v1/nye/gallery/42");
    await expect.poll(()=>hero.locator("img").evaluate((img: HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
    posted=false;
    notify!();
    await expect(hero).toHaveAttribute("data-source","archive");
    await expect(page.locator('img[src*="gallery/42"]')).toHaveCount(0);
    expect(await page.evaluate(()=>performance.timeOrigin)).toBe(origin);
    await page.goto("/new-year/2026?screen=basket");
    await expect(page.locator(".ny-stage")).toHaveAttribute("data-scene","schedule");
    await page.locator(".ny-times li a").first().click();
    await expect(page.locator(".ny-stage")).toHaveAttribute("data-scene","photos");
  });

  test("the New Year galleries separate private drafts from the public screens", async ({page})=>{
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.goto("/new-year/2026");
    await expect(page.locator("#photos h2")).toHaveText("跨年照片墙");
    await expect(page.locator('#photos a[href*="screen=photos"]')).toHaveCount(1);
    await expect(page.locator('a[href*="screen=basket"],a[href*="screen=memory"]')).toHaveCount(0);
    await page.goto("/new-year/2026?page=memory#gallery");
    await expect(page.locator(".ny-memory h1")).toHaveText("跨年照片墙");
    await page.locator('.ny-collection nav a[href*="page=logo"]').click();
    const writes:string[]=[];
    page.on("request", r=>{if(r.method()==="POST"&&r.url().includes("/api/v1/nye/gallery"))writes.push(r.method())});
    await page.locator(".ny-maker .cm-read").click();
    await page.locator(".gp-piece").first().click();
    await page.locator('[data-target="0"]').click();
    await page.locator(".gp-festival").click();
    await expect(page.locator(".gc-form [type=submit]")).toBeEnabled();
    await expect(page.locator(".gc-form input[required]")).not.toBeChecked();
    expect(writes).toHaveLength(0);
    await page.goto("/new-year/2026?screen=logo");
    await expect(page.locator(".ny-scene-tabs>button")).toHaveCount(9);
    await expect(page.locator(".ny-keepsake")).toBeVisible();
  });

  test("the limited edition greets the new year and retires at Chiang Mai midnight", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-31T16:59:00Z") });
    await page.clock.pauseAt(new Date("2026-12-31T16:59:30Z"));
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".nye-ticket-go")).toHaveText("Enter now");
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", "/new-year/2026/favicon.svg");
    await expect(page.locator(".cm-language a").first()).toHaveAttribute("href", /^https?:/);
    await page.clock.fastForward(30_000);
    await expect(page.locator(".nye-ticket-go")).toHaveText("View recap");
    await page.clock.fastForward(86_400_000);
    await expect(page.locator(".nye-banner")).toHaveCount(0);
    await expect(page.locator("#home")).not.toHaveAttribute("data-festive");
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", "/favicon.svg");
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#efefe9");
    await page.goto("/new-year/2026");
    await expect(page.locator(".nye-books a")).toHaveCount(2);
    await page.locator(".nye-entry a").last().click();
    await expect(page.locator("#join h2")).toContainText("活动已结束");
  });

  test.describe("New Year countdown", () => {
    test.use({ timezoneId: "Asia/Shanghai" });

    test("follows the visitor's midnight and clears the last minute on time", async ({ page }) => {
      await page.clock.install({ time: new Date("2026-12-31T15:58:00Z") });
      await page.clock.pauseAt(new Date("2026-12-31T15:58:30Z"));
      await page.goto("/?lang=zh", { waitUntil: "domcontentloaded" });
      const line = page.locator(".cm-values + .cm-countdown");
      await expect(line).toContainText("2023 至 2026");
      await expect(line.getByRole("timer")).toHaveText("距 2027 还有 0 天 0 小时 2 分钟");
      await page.clock.fastForward(30_000);
      await expect(line.getByRole("timer")).toHaveText("距 2027 还有 0 天 0 小时 1 分钟");
      await page.clock.fastForward(60_000);
      await expect(line).toHaveCount(0);
    });

    test("uses Chiang Mai time when the device time zone is unavailable", async ({ page }) => {
      await page.addInitScript(() => {
        const options = Intl.DateTimeFormat.prototype.resolvedOptions;
        Intl.DateTimeFormat.prototype.resolvedOptions = function () {
          return { ...options.call(this), timeZone: "" };
        };
      });
      await page.clock.setFixedTime(new Date("2026-12-30T15:58:00Z"));
      await page.goto("/?lang=en", { waitUntil: "domcontentloaded" });
      await expect(page.locator(".cm-countdown")).toContainText("2023–2026");
      await expect(page.locator(".cm-countdown [role=timer]")).toHaveText("1 day 1 hr 2 min until 2027");
    });
  });

  test("glass camera requires a choice and stops before editing, hiding or leaving", async ({ page }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const loads: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/welcome/vision/")) loads.push(req.url());
    });
    await page.addInitScript(() => {
      let calls = 0;
      const tracks: MediaStreamTrack[] = [];
      Object.defineProperty(window, "lensState", {
        get: () => [calls, tracks.filter((t) => t.readyState === "live").length],
      });
      Object.defineProperty(navigator, "mediaDevices", {
        value: {
          async getUserMedia(opts: MediaStreamConstraints) {
            calls++;
            if (opts.audio !== false || typeof opts.video !== "object")
              throw new Error("Unexpected constraints");
            const facing = opts.video.facingMode;
            if (typeof facing !== "object" || !("exact" in facing) || facing.exact !== "environment")
              throw new DOMException("Denied", "NotAllowedError");
            const canvas = document.createElement("canvas");
            const stream = canvas.captureStream(12),
              track = stream.getVideoTracks()[0];
            tracks.push(track);
            const mode = calls === 2 ? "user" : "environment";
            track.getSettings = () => ({ facingMode: mode });
            const draw = () => {
              if (track.readyState !== "live") return;
              canvas.getContext("2d")!.fillRect(0, 0, 128, 128);
              requestAnimationFrame(draw);
            };
            draw();
            return stream;
          },
        },
      });
    });
    await page.goto("/?lang=zh", { waitUntil: "domcontentloaded" });
    const state = () => page.evaluate(() => Reflect.get(window, "lensState"));
    const open = page.locator(".gp-camera-button");
    const menu = page.locator(".gp-camera");
    const rear = menu.locator('[data-lens="rear"]');
    const shutter = menu.locator(".gp-shutter");
    await page.locator(".cm-read").click();
    await expect(open).toBeVisible({ timeout: 15_000 });
    await open.click();
    expect(await state()).toEqual([0, 0]);
    await menu.getByRole("button", { name: /前置跟随/ }).click();
    await expect(menu.getByRole("alert")).toContainText("权限");
    await expect(shutter).toBeEnabled();
    await rear.click();
    await expect(menu.getByRole("alert")).toContainText("无法确认后置镜头");
    await expect.poll(state).toEqual([2, 0]);
    await rear.click();
    await expect(rear).toHaveAttribute("data-live", "true");
    await page.locator(".gp-photo-back").click();
    await page.locator(".gp-toggle").click();
    await expect.poll(state).toEqual([3, 0]);
    await page.locator(".gp-links .gp-toggle").click();
    await open.click();
    await rear.click();
    await expect(rear).toHaveAttribute("data-live", "true");
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await expect.poll(state).toEqual([4, 0]);
    await rear.click();
    await expect(rear).toHaveAttribute("data-live", "true");
    await page.locator(".gp-close").click();
    await expect.poll(state).toEqual([5, 0]);
    expect(loads).toEqual([]);
  });

  test("glass camera keeps front tracking when the local vision worker fails", async ({ page }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.addInitScript(() => {
      const tracks: MediaStreamTrack[] = [];
      Object.defineProperty(window, "trackStates", { get: () => tracks.map(t => t.readyState) });
      Object.defineProperty(navigator, "mediaDevices", { value: {
        async getUserMedia(opts: MediaStreamConstraints) {
          if (opts.audio !== false) throw new Error("Unexpected microphone request");
          const canvas = document.createElement("canvas");
          const stream = canvas.captureStream(12);
          const track = stream.getVideoTracks()[0];
          tracks.push(track);
          track.getSettings = () => ({ facingMode: "user" });
          const draw = () => {
            if (track.readyState !== "live") return;
            canvas.getContext("2d")!.fillRect(0, 0, 32, 32);
            requestAnimationFrame(draw);
          };
          draw();
          return stream;
        }
      }});
      // A local model error after permission must not prompt for a second stream.
      Object.defineProperty(window, "Worker", { value: class {
        onmessage?: (event: MessageEvent) => void;
        constructor() { setTimeout(() => this.onmessage?.(new MessageEvent("message", { data: "failed" })), 1); }
        terminate() {}
      }});
    });
    await page.goto("/?lang=zh", { waitUntil: "domcontentloaded" });
    const state = () => page.evaluate(() => Reflect.get(window, "trackStates"));
    await page.locator(".cm-read").click();
    await page.locator(".gp-camera-button").click();
    const camera = page.locator('[data-lens="front"]');
    await camera.click();
    await expect(camera).toHaveAttribute("data-tracking", "light", { timeout: 15_000 });
    await expect(camera).toHaveText("轻量跟随");
    expect(await state()).toEqual(["live"]);
    await expect(page.locator(".gp-camera video, .gp-camera canvas")).toHaveCount(0);
    await camera.click();
    await expect.poll(state).toEqual(["ended"]);
    await expect(camera).not.toHaveAttribute("data-live", "true");
  });

  test("glass camera freezes both local PNGs without permission, including a transparent cutout", async ({ page }) => {
    test.setTimeout(75_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "mediaDevices", { value: undefined });
    });
    const sends: string[] = [];
    const initialViews: string[] = [];
    let opening = true;
    page.on("request", (r) => {
      // The only write before opening the camera is an empty public page view.
      if (opening && r.method() === "POST" && r.url() === new URL("/api/v1/public-counts", page.url()).href &&
          !r.postDataBuffer()?.length && !r.headers()["cookie"]) {
        initialViews.push(r.headers()["x-cmi-count"]);
        return;
      }
      if (r.method() !== "GET" || r.url().includes("/welcome/vision/")) sends.push(r.url());
    });
    await page.goto("/?lang=zh", { waitUntil: "domcontentloaded" });
    await expect.poll(() => initialViews).toEqual(["home|unknown|view|1|0"]);
    opening = false;
    await page.locator(".cm-read").click();
    await page.locator(".gp-toggle").click();
    await page.locator(".gp-piece").nth(1).click();
    await page.locator('[data-target="1"]').click();
    await expect(page.locator('[data-face="🥰"]')).toHaveCount(1);
    const targets = page.locator(".gp-links button, .gp-actions button, .gp-close");
    expect(await targets.evaluateAll((buttons) => buttons.every((button) => {
      const r = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }))).toBe(true);
    await page.locator(".gp-camera-button").click();
    await expect(page.locator('[data-lens="rear"]')).toBeDisabled();
    await page.locator(".gp-shutter").click();
    const review = page.locator(".gp-review[open]");
    const download = review.getByRole("link", { name: /下载/ });
    const image = review.locator("img");
    await expect(download).toHaveAttribute("download", /^CMI-poem-.*\.png$/);
    await expect(image).toHaveAttribute("alt", "完整画面");
    const shape = await image.evaluate(async (img: HTMLImageElement) => {
      await img.decode();
      return img.naturalWidth / img.naturalHeight - innerWidth / innerHeight;
    });
    expect(Math.abs(shape)).toBeLessThan(0.01);
    await review.getByRole("button", { name: "透明 LOGO" }).click();
    await expect(download).toHaveAttribute("download", /^CMI-logo-.*\.png$/);
    const mask = await image.evaluate(async (img: HTMLImageElement) => {
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const alpha = (x: number, y: number) => ctx.getImageData((x - 114) * 2, (y - 89) * 2, 1, 1).data[3];
      return [alpha(120, 100), alpha(263, 353), alpha(450, 158), alpha(635, 158), alpha(450, 420)];
    });
    expect(mask).toEqual([0, 0, 255, 255, 255]);
    const file = page.waitForEvent("download");
    await download.click();
    expect(await (await file).failure()).toBeNull();
    await review.locator(".gp-retake").click();
    await expect(review).toHaveCount(0);
    await page.locator(".gp-photo-back").click();
    await expect(page.locator(".gp-tools")).toBeVisible();
    await expect(page.locator('[data-face="🥰"]')).toHaveCount(1);
    expect(sends).toEqual([]);
  });

  test("glass poem reuses one canvas and settles in the same slot after animated re-entry", async ({ page, isMobile }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(isMobile ? "/?lang=zh" : "/?lang=en", { waitUntil: "domcontentloaded" });
    const trigger = page.getByRole("button", { name: "cosplay", exact: true });
    const dialog = page.locator("dialog.gp");
    const surface = page.locator(".cm-pane > canvas");
    await expect(trigger).toBeEnabled();
    await expect(page.locator(".cm-ripple-controls button:not(.cm-read,.cm-tilt)")).toHaveCount(0);
    if (!isMobile) await expect(page.locator(".cm-tilt")).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const original = await surface.elementHandle();
    await trigger.scrollIntoViewIfNeeded();
    const home = await surface.boundingBox();
    if (isMobile) {
      const button = await trigger.boundingBox();
      expect(button!.y).toBeGreaterThan(home!.y + home!.height * 0.85);
    }
    const settled = async () => {
      await page.waitForFunction(() => {
        const slot = document.querySelector(".gp-art");
        const dock = document.querySelector(".gp-dock");
        return slot && dock?.querySelector(".cm-pane > canvas") &&
          getComputedStyle(slot).transform === "none" && getComputedStyle(dock).transform === "none";
      }, null, { timeout: 10_000 });
      const box = await surface.evaluate((node, start) => {
        const side = node.closest(".gp-side")!.getBoundingClientRect();
        const { x, y, width, height } = node.getBoundingClientRect();
        return { same: node === start, x, y, width, height, offset: x + width / 2 - side.x - side.width / 2 };
      }, original);
      expect(box.same).toBe(true);
      expect(Math.abs(box.offset)).toBeLessThan(1);
      return box;
    };
    const close = async () => {
      await dialog.locator(".gp-close").click();
      await expect(dialog).toBeHidden();
      await expect(page.locator(".cm-glass .cm-pane > canvas")).toHaveCount(1);
      expect(await surface.boundingBox()).toEqual(home);
    };
    await trigger.click();
    const reading = await settled();
    const toggle = dialog.locator(".gp-toggle");
    await toggle.click();
    await expect(dialog.locator(".gp-tools")).toBeVisible();
    const playing = await settled();
    await close();
    await trigger.click();
    expect(await settled()).toEqual(reading);
    await dialog.locator(".gp-wipe").click();
    await expect(dialog.locator(".gp-clean")).toBeVisible();
    // Reverse before the last animation has settled.
    await toggle.click();
    await dialog.locator(".gp-links .gp-toggle").click();
    await expect(dialog.locator(".gp-tools")).toBeVisible();
    expect(await settled()).toEqual(playing);
    await close();
    await trigger.click();
    await close();
    await trigger.click();
    expect(await settled()).toEqual(reading);
    await close();
  });

  test("glass poem preserves reading, fits faces and exits only with its close control", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/?lang=zh", { waitUntil: "domcontentloaded" });
    const trigger = page.locator(".cm-read");
    const dialog = page.locator("dialog.gp");
    await trigger.click();
    await expect(dialog).toBeVisible();
    await expect(dialog.locator(".gp-lines p")).toHaveCount(67);
    await expect(dialog.locator(".gp-lines p").last()).toHaveText("正是一切意义的发源之地。");
    await page.keyboard.press("Escape");
    await page.mouse.click(7, 7);
    await expect(dialog).toBeVisible();
    await expect.poll(() => page.evaluate(() => history.state?.cmLayer)).toBe(1);
    await page.evaluate(() => history.back());
    await expect.poll(() => page.evaluate(() => history.state?.cmLayer ?? 0)).toBe(0);
    await expect(dialog).toBeVisible();
    await dialog.locator(".gp-poem").evaluate((e) => { e.scrollTop = 560; });
    await dialog.locator(".gp-toggle").click();
    await dialog.locator(".gp-piece").nth(1).click();
    await dialog.locator('[data-target="1"]').click();
    await expect(dialog.locator('[data-face="🥰"]')).toHaveCount(1);
    await dialog.locator('[data-tab="costume"]').click();
    await dialog.locator('[data-id="chef"]').dragTo(dialog.locator('[data-target="0"]'));
    await expect(dialog.locator('[data-prop="chef"]')).toHaveAttribute("data-head", "0");
    await dialog.locator(".gp-toggle").click();
    await expect.poll(() => dialog.locator(".gp-poem").evaluate((e) => e.scrollTop)).toBeGreaterThan(400);
    await expect(dialog.locator(".gp-prop")).toHaveCount(1);
    await dialog.locator(".gp-close").click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(page.locator(".cm-glass .cm-pane > canvas")).toHaveCount(1);
    await expect(page.locator(".cm-glass .gp-prop")).toBeVisible();
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator(".cm-glass .gp-prop")).toBeVisible();
    await trigger.click();
    await expect(dialog.locator(".gp-prop")).toHaveCount(1);
    await dialog.locator(".gp-wipe").click();
    await dialog.locator(".gp-clean button").click();
    await expect(dialog.locator(".gp-prop")).toHaveCount(0);
    await dialog.locator(".gp-close").click();
    await expect(page.locator(".cm-glass img")).toBeVisible();
  });

  test("glass library searches across shelves and persists fitted variants", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const images: string[] = [];
    page.on("request", r => { if (r.url().includes("/welcome/looks/")) images.push(r.url()); });
    await page.goto("/?lang=zh");
    await page.locator(".cm-read").click();
    await page.locator(".gp-toggle").click();
    const all = page.locator(".gp-all");
    await expect(all).toContainText("160");
    expect(images).toHaveLength(0);
    await all.click();
    await page.locator(".gl-search input").fill("熊猫");
    await page.locator('[data-design="1f43c"]').click();
    await page.locator('[data-style="paint"]').click();
    await page.locator(".gc-fit button").nth(1).click();
    const face = page.locator('[data-face="lib-paint-1f43c"]');
    await expect(face).toHaveAttribute("data-head","1");
    await all.click();
    await page.locator(".gl-search input").fill("violin");
    await page.locator('[data-style="ink"]').click();
    await page.locator('[data-design="1f3bb"]').click();
    await page.locator(".gc-fit button").last().click();
    const violin = page.locator('[data-prop="lib-ink-1f3bb"]');
    await expect(violin).toHaveAttribute("data-head","2");
    await page.locator(".gp-close").click();
    await page.reload({ waitUntil:"domcontentloaded" });
    await expect(face).toHaveAttribute("data-head","1");
    await expect(violin).toBeVisible();
    expect(images.length).toBeLessThan(100);
  });

  test("white lifts pigment, local erasing keeps the face, partial cleaning survives reload", async ({page})=>{
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.goto("/?lang=zh");
    const go=(sel:string)=>page.locator(sel).click();
    const press=async(x:number,y:number)=>{
      const box=(await page.locator(".gp-layer").boundingBox())!;
      await page.mouse.click(box.x+box.width*x/900,box.y+box.height*y/600);
    };
    const pixel=async(x:number,y:number)=>page.locator(".gp-ink").evaluate((el,pos)=>{
      const c=el as HTMLCanvasElement;
      return Array.from(c.getContext("2d")!.getImageData(Math.round(pos.x*c.width/900),Math.round(pos.y*c.height/600),1,1).data);
    },{x,y});
    await go(".cm-read");
    await go(".gp-toggle");
    await go('[data-target="0"]');
    await go('[data-tab="dye"]');
    await go('[data-color="#263549"]');
    await press(450,390);
    const dark=await pixel(450,390);
    await go('[data-color="#ffffff"]');
    await press(450,390);
    expect((await pixel(450,390))[0]).toBeGreaterThan(dark[0]+30);
    await go('[data-tab="draw"]');
    await go('[data-color="#ffffff"]');
    await press(450,390);
    expect((await pixel(450,390))[0]).toBeGreaterThan(200);
    await go(".gp-eraser");
    await press(450,390);
    expect((await pixel(450,390))[3]).toBe(0);
    await press(265,160);
    expect((await pixel(265,160))[3]).toBeGreaterThan(0);
    await go(".gp-toggle");
    await go(".gp-wipe");
    await press(183,155);
    const status=page.locator(".gp-clean p");
    await expect(status).toHaveText(/· [1-9][0-9]?%/);
    const part=await status.innerText();
    expect((await pixel(240,158))[3]).toBe(0);
    expect((await pixel(290,158))[3]).toBeGreaterThan(0);
    await go(".gp-close");
    await page.reload({waitUntil:"domcontentloaded"});
    await expect(page.locator(".cm-glass [data-face]")).toHaveCount(1);
    expect((await pixel(240,158))[3]).toBe(0);
    expect((await pixel(290,158))[3]).toBeGreaterThan(0);
    await go(".cm-read");
    await go(".gp-wipe");
    await expect(status).toHaveText(part);
    await go(".gp-clean button");
    await expect(page.locator("[data-face]")).toHaveCount(0);
    await expect.poll(()=>page.evaluate(()=>localStorage.getItem("cmi-glass-v2"))).toBeNull();
  });

  test("glass art is public only on submit, with a single counted vote across anonymous sessions", async ({ page, browser, baseURL }) => {
    test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), "Posting artwork and votes requires the isolated local database.");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/?lang=zh");
    await page.locator(".cm-read").click();
    await page.locator(".gp-toggle").click();
    await page.locator(".gp-piece").first().click();
    await page.locator('[data-target="0"]').click();
    await page.locator(".gp-share").click();
    const reader = await browser.newPage({ baseURL, reducedMotion: "reduce" });
    try {
      const note = "本地测试 " + crypto.randomUUID();
      await page.locator('textarea[name="note"]').fill(note);
      await page.locator(".gc [type=submit]").click();
      const work = page.locator(".gc-card").filter({ hasText: note });
      await expect(work).toBeVisible();
      await expect(work.locator("footer")).toContainText("未署名");
      await expect.poll(() => work.locator("img").evaluate((e: HTMLImageElement) => e.naturalWidth)).toBe(750);
      await reader.goto("/?lang=zh");
      await reader.locator(".cm-read").click();
      await reader.locator(".gp-wall").click();
      const other = reader.locator(".gc-card").filter({ hasText: note }).locator(".gc-up");
      await expect(other).toBeEnabled();
      await work.locator(".gc-up").click();
      await expect(work.locator(".gc-up")).toBeDisabled();
      await expect(work.locator(".gc-up b")).toHaveText("1");
      await other.click();
      await expect(other).toBeDisabled();
      await expect(other.locator("b")).toHaveText("1");
      await reader.locator(".gc-sub button").click();
      await expect(other).toHaveAttribute("aria-pressed","true");
      await expect(other.locator("b")).toHaveText("1");
    } finally {
      await reader.close();
    }
  });

  test("the homepage and navigation lead to the bilingual map even without scripts", async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
    try {
      for (const zh of [false, true]) {
        await page.goto(zh ? "/?lang=zh" : "/", { waitUntil: "domcontentloaded" });
        const link = page.getByRole("link", { name: zh ? /清迈吃喝玩乐地图.*查看地点/ : /Our Chiang Mai map.*Browse places/ });
        const path = zh ? "/map" : "/map?lang=en";
        // During the limited edition the event leads, with the original map immediately below it.
        if (await page.locator(".nye-banner").count()) {
          await expect(page.locator(".nye-banner .nye-button")).toBeInViewport();
          await link.scrollIntoViewIfNeeded();
        }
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
        await expect(page.locator(".places-save")).not.toContainText(zh ? "保存列表" : "Save list");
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
      if (await page.locator(".nye-banner").count()) await group.scrollIntoViewIfNeeded();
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

  test("public contact counts deduplicate successful actions and ignore failed copies", async ({ page }) => {
    const counts: string[] = [];
    const statuses: number[] = [];
    page.on("request", r => {
      if (new URL(r.url()).pathname === "/api/v1/public-counts") counts.push(r.headers()["x-cmi-count"]);
    });
    page.on("response", r => {
      if (new URL(r.url()).pathname === "/api/v1/public-counts") statuses.push(r.status());
    });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: {
        async writeText() { if (!document.body.hasAttribute("data-can-copy")) throw Error("Blocked"); },
      } });
      document.addEventListener("click", event => {
        if (event.target instanceof Element && event.target.closest(".cm-start-chat")) event.preventDefault();
      });
    });
    await page.goto("/contact?lang=zh", { waitUntil: "domcontentloaded" });
    const copy = page.locator('[data-kind="wechat"] button');
    await copy.click();
    await expect(page.locator(".cm-manual")).toBeVisible();
    await expect.poll(() => statuses).toEqual([204]);
    await page.locator("body").evaluate(el => el.setAttribute("data-can-copy", ""));
    await copy.click();
    await copy.click();
    await page.locator(".cm-start-chat").click();
    await page.locator(".cm-start-chat").click();
    await expect.poll(() => statuses).toEqual([204, 204, 204]);
    expect(counts).toEqual(["contact|unknown|view|1|0", "contact|unknown|wechat_copy|1|1", "contact|unknown|whatsapp|1|0"]);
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
    // Check the ordinary first viewport independently of the current date.
    await page.clock.setFixedTime(new Date("2027-01-03T00:00:00Z"));
    expect((await request.get("/", { maxRedirects: 0 })).status()).toBe(200);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator(".nye-banner")).toHaveCount(0);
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
