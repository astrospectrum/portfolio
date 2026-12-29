import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.SITE_URL || "http://127.0.0.1:5174";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const cold = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
  });
  await cold.addInitScript(() => {
    window.shifts = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        if (!entry.hadRecentInput) window.shifts += entry.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  await cold.goto(base);
  await cold.waitForSelector("#opening", { state: "hidden", timeout: 15000 });
  const shifts = await cold.evaluate(() => window.shifts);
  console.log("Intro layout shifts", shifts);
  assert.ok(shifts < 0.1);
  await cold.close();
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem("portfolio-sound", "off");
    window.uploads = 0;
    const ctx = WebGL2RenderingContext.prototype;
    const tex = ctx.texImage2D;
    ctx.texImage2D = function (...args) {
      if (this.canvas.id === "cinema") window.uploads++;
      return tex.apply(this, args);
    };
  });
  let release;
  const delayed = new Promise((resolve) => {
    release = resolve;
  });
  await page.route(/\/solar\.(avif|webp)$/, async (route) => {
    await delayed;
    await route.continue();
  });
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#cinema");
  release();
  await page.waitForFunction(() => window.uploads >= 3);
  await page.tap(".controls .next");
  await page.waitForFunction(
    () => document.querySelector("#count").textContent === "02",
  );
  const metrics = await page.evaluate(async () => {
    const deltas = [];
    let previous = performance.now();
    const start = previous;
    const before = window.uploads;
    while (previous - start < 8000) {
      const now = await new Promise(requestAnimationFrame);
      if (now > previous) deltas.push(now - previous);
      previous = now;
    }
    deltas.sort((a, b) => a - b);
    return {
      frames: deltas.length,
      medianMs: deltas[Math.floor(deltas.length / 2)],
      p95Ms: deltas[Math.floor(deltas.length * 0.95)],
      extraUploads: window.uploads - before,
    };
  });
  console.log("Simulated mobile, 8s", metrics);
  assert.equal(metrics.extraUploads, 0);
  assert.ok(metrics.frames > 1);
  await page.evaluate(() => {
    window.oldCanvas = document.querySelector("#cinema");
    window.lose = window.oldCanvas
      .getContext("webgl2")
      .getExtension("WEBGL_lose_context");
    window.lose.loseContext();
  });
  await page.waitForSelector("#cinema", { state: "detached" });
  await page.evaluate(() => window.lose.restoreContext());
  await page.waitForFunction(
    () =>
      document.querySelector("#cinema") &&
      document.querySelector("#cinema") !== window.oldCanvas,
  );
  assert.equal(await page.locator("#cinema").count(), 1);
  assert.deepEqual(errors, []);
  console.log("Progressive textures and context recovery passed");
} finally {
  await browser.close();
}
