import assert from "node:assert/strict";
import { chromium } from "playwright";
import { catalog } from "../src/catalog.ts";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const requests = [];
  page.on("request", (req) => requests.push(new URL(req.url()).pathname));
  // Hold the response until the wall is usable, then deliver an edit mid-drag.
  const gate = Promise.withResolvers();
  await page.route("**/api/content?kind=shelf", async (route) => {
    await gate.promise;
    await route.fulfill({
      json: [
        {
          kind: "shelf",
          id: "sample",
          value: {
            title: "Sample",
            category: "Anime",
            status: "watching",
            favorite: false,
          },
        },
      ],
    });
  });
  await page.goto(
    (process.env.SITE_URL || "http://127.0.0.1:5174") + "/shelf",
    { waitUntil: "domcontentloaded" },
  );
  await page.waitForSelector("ol.previews-ready li.centered.loaded-cover", {
    timeout: 3000,
  });
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: x === undefined ? [] : [{ x, y: 405, id: 1 }],
    });
  const count = () => page.locator("ol li[data-poster]").count();
  const posters = () =>
    requests.filter((path) => path.includes("/posters/")).length;
  await page.waitForTimeout(700);
  const before = posters();
  await touch("touchStart", 350);
  await touch("touchMove", 285);
  gate.resolve();
  for (let x = 275; x >= 30; x -= 14) await touch("touchMove", x);
  assert.equal(await count(), catalog.length);
  const during = posters() - before;
  await touch("touchEnd");
  assert.equal(requests.includes("/api/shelf"), false);
  await page.waitForSelector('li[data-poster="Sample"]', {
    state: "attached",
    timeout: 6000,
  });
  await page.waitForSelector("li.centered.loaded-cover");
  assert.equal(await count(), catalog.length + 1);
  assert.deepEqual(errors, []);
  console.log({ during, after: posters() - before });
  assert(during <= 1, "Avoid sharpening every passing poster");
} finally {
  await browser.close();
}
