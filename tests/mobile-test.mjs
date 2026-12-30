import assert from "node:assert/strict";
import { chromium } from "playwright";
import { watching } from "../src/collection.ts";

const base = process.env.SITE_URL || "http://127.0.0.1:5174";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === new URL(base).origin
      ? route.continue()
      : route.abort(),
  );
  await page.goto(base, { waitUntil: "load" });
  await page.waitForSelector("#cinema");
  const resources = await page.evaluate(() =>
    performance.getEntriesByType("resource").map(({ name, transferSize }) => ({
      path: new URL(name).pathname,
      transferSize,
    })),
  );
  console.log("Mobile resource bytes", resources.reduce((sum, r) => sum + r.transferSize, 0));
  const gallery = resources.filter((r) => r.path.startsWith("/lens/"));
  assert.ok(gallery.length <= 1, JSON.stringify(gallery));
  await page.click("#menu");
  await Promise.all([page.waitForEvent("load"), page.click("[data-lite]")]);
  assert.equal(await page.getAttribute("[data-lite]", "aria-pressed"), "true");
  await page.click(".map-link");
  await page.click('#gallery-map');
  await page.waitForSelector(".map-images button");
  const photos = page.locator(".map-images button");
  assert.equal(await photos.count(), 25);
  for (const i of [0, 1, 2, 3, 4]) {
    await photos.nth(i).click();
    const title = await photos.nth(i).locator("img").getAttribute("alt");
    assert.ok((await page.textContent("#map-caption")).startsWith(title));
    await page.locator("#original img").evaluate((img) => img.decode());
  }
  await page.reload();
  assert.equal(await photos.nth(4).getAttribute("aria-pressed"), "true");
  await page.click('.next a[href="/photography#stories"]');
  await page.waitForSelector("#stories #tower");
  await page.goto(base+"/#about");
  await page.click('#about a[href="/shelf#watching"]');
  await page.waitForSelector("li[data-poster]");
  assert.equal(await page.locator("li[data-poster]").count(), watching.length);
  assert.deepEqual(errors, []);
  console.log("Mobile navigation passed");
} finally {
  await browser.close();
}
