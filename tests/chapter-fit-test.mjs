import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    baseURL: process.env.SITE_URL || "http://127.0.0.1:4173",
  });
  await page.addInitScript(() =>
    localStorage.setItem("portfolio-sound", "off"),
  );
  await page.route("https://**", (route) => route.abort());
  await page.goto("/#about");
  await page.evaluate(() => document.fonts.ready);

  // The camera pins its viewfinder while the five exposures advance.
  const frames = [
    "#home",
    ".viewfinder",
    "#about",
    "#selected-work",
    "#explore",
    "#contact",
  ];
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [390, 844],
    [430, 932],
    [568, 320],
    [667, 375],
    [844, 390],
    [768, 1024],
    [1024, 768],
    [1280, 720],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    const sizes = await page.evaluate(async (selectors) => {
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      return selectors.map((selector) => {
        const frame = document.querySelector(selector);
        return [selector, frame.offsetHeight, frame.offsetWidth];
      });
    }, frames);
    for (const [selector, h, w] of sizes) {
      assert.equal(h, height, selector + " height at " + width + "×" + height);
      assert.equal(w, width, selector + " width at " + width + "×" + height);
    }
    console.log(width, height, "passed");
  }
} finally {
  await browser.close();
}
