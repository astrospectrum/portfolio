import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const fallback of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      baseURL: process.env.SITE_URL || "http://127.0.0.1:4173",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(12000);
    await page.addInitScript((fallback) => {
      localStorage.setItem("portfolio-sound", "off");
      window.positions = new Set();
      window.replies = 0;
      window.Worker = class extends Worker {
        constructor(...args) {
          if (fallback) throw new Error("Worker unavailable");
          super(...args);
          this.addEventListener("message", () => window.replies++);
        }
      };
      const gl = WebGL2RenderingContext.prototype;
      const upload = gl.bufferSubData;
      gl.bufferSubData = function (...args) {
        const data = args[2];
        if (this.canvas.id === "stage" && data.length === 15500 * 4)
          window.positions.add(data[0]);
        return upload.apply(this, args);
      };
    }, fallback);
    await page.goto("/lab#gravity-well");
    await page.waitForFunction(() => window.positions.size >= 3);
    assert.equal(await page.evaluate(() => window.replies > 0), !fallback);
    await page.goto("/photography#0");
    await page.tap(".shot-toggle");
    await page.locator(".shot-colors button").first().tap();
    await page.waitForSelector(".shot-overlay.isolating");
    assert.equal(await page.evaluate(() => window.replies > 0), !fallback);
    await page.keyboard.press("Escape");
    assert(await page.isVisible("#print[open]"));
    await page.close();
    assert.deepEqual(errors, []);
    console.log(
      fallback ? "Local fallbacks passed" : "Worker rendering passed",
    );
  }
} finally {
  await browser.close();
}
