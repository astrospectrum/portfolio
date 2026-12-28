import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { chromium } from "playwright";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const base = process.env.SITE_URL || "http://127.0.0.1:5174";
try {
  for (const [width, height, mode] of [
    [1380, 860, "full"],
    [390, 844, "full"],
    [320, 568, "reduce"],
    [390, 844, "lite"],
    [740, 375, "fallback"],
  ]) {
    const errors = [];
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 800,
      isMobile: width < 800,
      reducedMotion: mode === "reduce" ? "reduce" : "no-preference",
    });
    page.setDefaultTimeout(8000);
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript((mode) => {
      localStorage.setItem("portfolio-sound", "off");
      if (mode === "lite") localStorage.setItem("portfolio-lite", "on");
      if (mode === "fallback") {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          return type === "webgl2" ? null : original.call(this, type, ...args);
        };
      }
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: async (number) => (window.copied = number) },
      });
      const gradient = CanvasRenderingContext2D.prototype.createLinearGradient;
      window.trails = 0;
      CanvasRenderingContext2D.prototype.createLinearGradient = function (
        ...args
      ) {
        if (this.canvas.id === "starlight") window.trails++;
        return gradient.apply(this, args);
      };
    }, mode);
    await page.goto(base + "/#contact");
    await page.evaluate(() => document.fonts.ready);
    await page
      .locator("#contact")
      .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    if (mode === "full") await page.waitForSelector("#cinema");
    await page.waitForFunction(
      () => document.querySelector("#starlight").width !== 300,
    );
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
    const motion = mode === "full" || mode === "fallback";
    assert.equal(await page.isVisible("#wish"), motion);
    if (motion) {
      if (width < 800) await page.tap("#wish");
      else {
        await page.focus("#wish");
        await page.keyboard.press("Enter");
      }
      await page.waitForFunction(() => window.trails > 0);
      await page.waitForTimeout(1850);
      await page.screenshot({
        path: tmpdir() + "/night-mark-" + width + ".png",
      });
      const before = await page.evaluate(() => window.trails);
      if (width < 800) await page.touchscreen.tap(width * 0.8, 115);
      else await page.mouse.click(width * 0.65, 145);
      await page.waitForFunction((value) => window.trails > value, before);
    }
    await page.click("#copy-phone");
    assert.equal(await page.evaluate(() => window.copied), "+998990991112");
    await page.click("#menu");
    await page.click("#navigation [data-search]");
    await page.waitForSelector("#site-search[open]");
    await page.keyboard.press("Escape");
    await page.waitForSelector("#site-search", { state: "hidden" });
    await page.click("#navigation #close");
    await page.waitForSelector("#navigation", { state: "hidden" });
    await page.click("#contact .top");
    await page.waitForFunction(() => scrollY < 2);
    assert.deepEqual(errors, []);
    console.log(width, mode, "passed");
    await page.close();
  }
} finally {
  await browser.close();
}
