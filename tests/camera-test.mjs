import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { chromium } from "playwright";
import sharp from "sharp";

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [740, 360],
    [320, 568],
  ]) {
    const reduced = width === 320;
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 800,
      isMobile: width < 800,
      reducedMotion: reduced ? "reduce" : "no-preference",
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e));
    await page.addInitScript(() => {
      window.shots = 0;
      window.takes = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (Math.abs(this.buffer.duration - 0.66) < 0.001) {
          window.shots++;
          window.takes.push([args[1], args[2], this.playbackRate.value]);
        }
        return start.apply(this, args);
      };
    });
    await page.goto(
      (process.env.SITE_URL || "http://127.0.0.1:5174") + "/#light",
    );
    await page
      .locator("#light")
      .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    await page.waitForSelector(".proofs button:first-child[aria-current]");
    if (!reduced) await page.waitForSelector(".negative canvas");
    await page.waitForTimeout(750);
    const screenshot = (name) =>
      page.screenshot({ path: tmpdir() + "/" + name + "-" + width + ".png" });
    const enabled = (selector) => page.getAttribute(selector, "aria-pressed");
    assert.equal(await enabled(".shutter-sound"), "false");
    if (!(await page.isVisible(".shutter-sound")))
      await page.click(".settings-toggle");
    await page.click(".shutter-sound");
    assert.equal(await enabled(".shutter-sound"), "true");
    assert.equal(await enabled("#sound"), "false");
    if (width === 1280) {
      await page.click("#sound");
      await page.click("#sound");
      assert.equal(await enabled(".shutter-sound"), "true");
    }
    if (width < 800) await page.touchscreen.tap(width * 0.33, height * 0.52);
    else await page.mouse.click(width * 0.33, height * 0.52);
    await page.waitForSelector(".focus-box.locked");
    assert.ok(
      Math.abs(
        (await page
          .locator(".focus-box")
          .evaluate((el) => parseFloat(el.style.left))) - 33,
      ) < 1,
    );
    if (!(await page.isVisible(".toggle-guides")))
      await page.click(".settings-toggle");
    await page.click(".toggle-guides");
    assert.equal(await page.isVisible(".finder-guides"), false);
    if (!(await page.isVisible(".toggle-guides")))
      await page.click(".settings-toggle");
    await page.click(".toggle-guides");
    if (reduced) await page.click(".lens-controls .next");
    else
      await page.evaluate(() =>
        scrollBy({ top: innerHeight * 0.68, behavior: "instant" }),
      );
    await page.waitForSelector(".proofs button:nth-child(2)[aria-current]");
    await page.waitForFunction(() => window.shots === 1);
    await page.waitForTimeout(750);
    if (width === 1280) {
      await page.focus(".viewfinder");
      await page.keyboard.press("Space");
    } else await page.tap(".capture");
    await page.waitForSelector(".print-actions a[href]");
    assert.equal(await page.evaluate(() => window.shots), 2);
    assert.deepEqual(await page.evaluate(() => window.takes), [
      [0, 0.22, 1],
      [0.22, 0.22, 1],
    ]);
    await page.waitForTimeout(800);
    await screenshot("print");
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.click(".print-actions a"),
    ]);
    assert.equal(download.suggestedFilename(), "Sardor-In-Bloom.jpg");
    const meta = await sharp(await download.path()).metadata();
    assert.equal(meta.format, "jpeg");
    assert.ok(meta.width > 1440 && meta.height > 1920);
    await page.click(".print-actions button");
    if (!(await page.isVisible(".shutter-sound")))
      await page.click(".settings-toggle");
    await page.click(".shutter-sound");
    await page.click("#sound");
    assert.equal(await enabled(".shutter-sound"), "false");
    await page.click(".lens-controls .next");
    await page.waitForSelector(".proofs button:nth-child(3)[aria-current]");
    await page.waitForTimeout(600);
    assert.equal(await page.evaluate(() => window.shots), 2);
    await page.click(".show-sheet");
    await page.waitForTimeout(850);
    await screenshot("sheet");
    await page.click(".sheet-frames button:nth-child(4)");
    await page.waitForSelector(".proofs button:nth-child(4)[aria-current]");
    await page.waitForTimeout(1000);
    await screenshot("tower");
    assert.equal(await page.evaluate(() => window.shots), 2);
    await page.click(".show-sheet");
    await page.keyboard.press("Escape");
    await page.waitForSelector(
      ".camera-ui:not([inert]) .proofs button:nth-child(4)[aria-current]",
    );
    assert.deepEqual(errors, []);
    console.log(width, "camera passed");
    await page.close();
  }
} finally {
  await browser.close();
}
