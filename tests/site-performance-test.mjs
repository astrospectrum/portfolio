import { chromium } from "playwright";
import assert from "node:assert/strict";
import { photos } from "../src/photos.ts";
const base = process.env.SITE_URL || "http://127.0.0.1:5174";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const gate = Promise.withResolvers();
  await page.route("**/api/content?kind=photos", async (route) => {
    await gate.promise;
    await route.fulfill({
      json: [
        {
          id: "added",
          updated: "version",
          value: {
            title: "New print",
            series: "New series",
            note: "Test",
            alt: "Sample",
          },
        },
      ],
    });
  });
  await page.goto(base + "/photography", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".proof-tile");
  assert.equal(await page.locator(".proof-tile").count(), photos.length);
  await page.locator(".proof-tile").first().tap();
  gate.resolve();
  await page.waitForSelector('.series-nav button[value="New series"]', {
    state: "attached",
  });
  assert.equal(await page.textContent("#print-name"), photos[0].title);
  await page.keyboard.press("Escape");
  await page.waitForSelector("#print", { state: "hidden" });
  assert.equal(await page.locator(".proof-tile").count(), photos.length + 1);
  console.log("Local gallery usable before sync, late upload appended");
  await page.goto(base + "/shelf");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.waitForSelector("ol.previews-ready li.centered");
  const cached = await page.evaluate(async () =>
    (await caches.keys()).filter((k) => k.startsWith("portfolio-shelf-")),
  );
  console.log("Offline cache", cached);
  assert(cached.length);
  await ctx.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("ol.previews-ready li.centered");
  await page.fill('input[type="search"]', "Re:Zero");
  await page.waitForSelector("li.centered.loaded-cover");
  await page.tap(".wall-open");
  await page.waitForSelector("#viewer[open] .synopsis:not(:empty)");
  assert.equal(await page.textContent("#caption"), "Re:Zero");
  console.log("Offline wall, search and details passed");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
