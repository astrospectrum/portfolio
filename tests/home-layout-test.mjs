import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [width, height, chapter] of [
    [1350, 940, "about"],
    [390, 844, "about"],
    [1350, 940, "explore"],
  ]) {
    const page = await browser.newPage({
      baseURL: process.env.SITE_URL || "http://127.0.0.1:4173",
      viewport: { width, height },
      isMobile: width < 500,
      deviceScaleFactor: width < 500 ? 2 : 1,
    });
    await page.addInitScript(() => {
      localStorage.setItem("portfolio-sound", "off");
      window.shifts = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          if (!entry.hadRecentInput) window.shifts += entry.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    // Force a paint before the entry module runs.
    await page.route(
      /\/(assets\/home-[^.]+\.js|src\/main\.ts)/,
      async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 500));
        await route.continue();
      },
    );
    await page.goto("/#" + chapter);
    for (const restored of [false, true]) {
      if (restored) {
        await page.evaluate(() => history.replaceState(null, "", "/"));
        await page.reload();
      }
      await page.waitForSelector("header.compact.nav-ready", { timeout: 6000 });
      await page.waitForTimeout(900);
      const { top, shifts, originals } = await page.evaluate(
        (id) => ({
          top: document.getElementById(id).getBoundingClientRect().top,
          shifts: window.shifts,
          originals: performance
            .getEntriesByType("resource")
            .filter((r) =>
              /^\/lens\/(bloom|long-shadows|blue-hour|silhouette)\.webp$/.test(
                new URL(r.name).pathname,
              ),
            )
            .map((r) => r.name),
        }),
        chapter,
      );
      console.log(width, chapter, restored ? "reload" : "direct", {
        top,
        shifts,
        originals,
      });
      assert(Math.abs(top) < 2);
      assert(shifts < 0.01);
      assert.deepEqual(originals, []);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
