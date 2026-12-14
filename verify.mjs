import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (error) => errors.push(error));
  await p.goto(process.env.SITE_URL || "http://127.0.0.1:5174/");
  await p.click("#opening [value=off]");
  await p.waitForSelector("#opening", { state: "hidden" });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(1600);
  await p.screenshot({ path: "/tmp/normal.png" });
  await p.click(".controls .next");
  await p.waitForTimeout(1200);
  assert.equal(await p.textContent("#count"), "02");
  await p.click("#sound");
  assert.equal(await p.getAttribute("#sound", "aria-pressed"), "true");
  await p.click("#sound");
  await p.click("#menu");
  await p.click('nav a[href="#light"]');
  await p.waitForTimeout(1200);
  await p.click(".study .next");
  await p.locator("input").press("End");
  assert.equal(await p.inputValue("input"), "100");
  assert.match(await p.textContent("#title"), /Solstice/);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.goto(p.url().split("#")[0] + "?reduced");
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [768, 1024],
    [1366, 768],
    [320, 620],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => document.fonts.ready);
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
    for (let i = 0; i < 3; i++) {
      await p.click(".controls .next");
      assert.equal(await p.textContent("#count"), "0" + (((i + 1) % 3) + 1));
    }
    console.log(width, "passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
