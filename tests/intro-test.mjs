import { tmpdir } from "node:os";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const site = process.env.SITE_URL || "http://127.0.0.1:5174";
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(7500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  await p.addInitScript(() => {
    window.AudioContext = class extends AudioContext {
      constructor() {
        super();
        window.testAudio = this;
      }
    };
  });
  await p.goto(site + "/#about");
  assert(!(await p.isVisible("#opening")));
  await p.goto(site);
  await p.waitForSelector("#opening[open]");
  await p.waitForSelector("#opening", { state: "hidden" });
  assert(await p.evaluate(() => !window.testAudio));
  await p.reload();
  assert(!(await p.isVisible("#opening")));
  await p.click("#menu");
  await p.click("#navigation [data-search]");
  await p.waitForSelector("#site-search[open]");
  await p.keyboard.press("Escape");
  await p.waitForSelector("#site-search", { state: "hidden" });
  await p.waitForSelector("#navigation[open]");
  await p.click(".replay");
  await p.evaluate(() => document.fonts.ready);
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [740, 360],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(180);
    await p.screenshot({ path: tmpdir()+"/intro-" + width + ".png" });
    for (const button of await p.locator("#opening button").all()) {
      const r = await button.boundingBox();
      assert(
        r && r.x >= 0 && r.x + r.width <= width && r.y + r.height <= height,
      );
    }
  }
  await p.click("#opening [value=off]");
  await p.waitForSelector("#opening", { state: "hidden" });
  assert(await p.evaluate(() => !window.testAudio));
  await p.goto(site + "/lab");
  assert(!(await p.isVisible("#opening")));
  assert(await p.evaluate(() => !window.testAudio));
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(site + "/lab?intro");
  await p.screenshot({ path: tmpdir()+"/intro-lab.png" });
  await p.click("#opening [value=on]");
  await p.waitForSelector("#opening", { state: "hidden" });
  await p.waitForFunction(() => window.testAudio?.state === "running");
  await p.goto(site);
  assert(!(await p.isVisible("#opening")));
  assert.equal(await p.getAttribute("#sound", "aria-pressed"), "true");
  await p.click("#sound");
  await p.waitForFunction(
    () => localStorage.getItem("portfolio-sound") === "off",
  );
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.goto(site + "/?intro");
  await p.keyboard.press("Escape");
  await p.waitForSelector("#opening", { state: "hidden" });
  await p.evaluate(() => localStorage.clear());
  await p.goto(site);
  assert(!(await p.isVisible("#opening")));
  await p.goto(site + "/lab#solar-atlas");
  assert(!(await p.isVisible("#opening")));
  // Hold back the application module to simulate a tap on a slow connection.
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  await p.route(
    /\/(src\/main\.ts|assets\/home-[^/]+\.js)(\?.*)?$/,
    async (route) => {
      await gate;
      await route.continue();
    },
  );
  await p.goto(site + "/?intro", { waitUntil: "commit" });
  await p.waitForSelector("#opening [value=on]");
  assert.equal(await p.textContent(".film-status span"), "Loading");
  await p.click("#opening [value=on]");
  release();
  await p.waitForLoadState();
  await p.waitForFunction(() => window.testAudio?.state === "running");
  assert.equal(await p.getAttribute("#sound", "aria-pressed"), "true");
  assert.deepEqual(errors, []);
  console.log("Intro checks passed");
} finally {
  await browser.close();
}
