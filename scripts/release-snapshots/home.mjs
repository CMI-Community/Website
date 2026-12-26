import sharp from "sharp";

// A fullPage screenshot taken from y=0 would contain empty virtualized walls.
// Capture each range at its real scroll position, without modifying page CSS,
// and keep the sticky header only in the first range. Use DPR 1 and reduced motion.
export async function settleHome(page) {
  await page.waitForFunction(() => {
    const visible = el => {
      const r = el.getBoundingClientRect();
      return r.bottom > 1 && r.top < innerHeight - 1 && r.right > 1 && r.left < innerWidth - 1 && r.width && r.height;
    };
    for (const section of document.querySelectorAll("#photo-museum, #event-museum")) {
      if (!visible(section)) continue;
      if (!section.querySelector(".photo-museum, .cmi-poster-wall")) return false;
      if (!section.querySelector("[data-viewport-media]")) return false;
    }
    // Respect clipping by individual lanes and the horizontal activity list.
    return [...document.querySelectorAll("[data-viewport-media]")].filter(visible).every(el => {
      if (el.dataset.loaded === "true") return true;
      const rect = el.getBoundingClientRect();
      let left = Math.max(0, rect.left), right = Math.min(innerWidth, rect.right);
      let top = Math.max(0, rect.top), bottom = Math.min(innerHeight, rect.bottom);
      for (let parent = el.parentElement; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        const box = parent.getBoundingClientRect();
        if (style.overflowX !== "visible") {
          left = Math.max(left, box.left);
          right = Math.min(right, box.right);
        }
        if (style.overflowY !== "visible") {
          top = Math.max(top, box.top);
          bottom = Math.min(bottom, box.bottom);
        }
        if (right - left < 1 || bottom - top < 1) return true;
      }
      return false;
    });
  }, null, { timeout: 45000, polling: 150 });
}

export async function homeScrollCapture(page, options) {
  const { width, height } = page.viewportSize();
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  const parts = [];
  try {
    for (let top = 0; top < total;) {
      const y = await page.evaluate(start => {
        window.scrollTo({ top: Math.max(0, start - 100), behavior: "instant" });
        return window.scrollY;
      }, top);
      const offset = top - y;
      const rows = Math.min(total - top, height - offset);
      if (rows < 1 || offset < 0) throw new Error("Homepage scroll stalled");
      await settleHome(page);
      const png = await page.screenshot({ ...options, type: "png", fullPage: false });
      if (!await page.evaluate(([start, h]) => window.scrollY === start && document.documentElement.scrollHeight === h, [y, total]))
        throw new Error("Homepage layout changed during capture");
      const input = await sharp(png).extract({ left: 0, top: offset, width, height: rows }).png().toBuffer();
      parts.push({ input, top, left: 0 });
      top += rows;
    }
    return await sharp({ create: { width, height: total, channels: 3, background: "white" } })
      .composite(parts).png().toBuffer();
  } finally {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  }
}
