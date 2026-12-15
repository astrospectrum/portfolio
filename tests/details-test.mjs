import { chromium } from "playwright";
import assert from "node:assert/strict";
import { collection } from "../src/collection.ts";
import details from "../src/details.json" with { type: "json" };
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e));
  await page.goto((process.env.SITE_URL || "http://127.0.0.1:5174") + "/shelf");
  const titles = Object.values(collection)
    .flat()
    .map((x) => x[0]);
  for (const title of titles) {
    const d = details[title];
    assert(
      d.description &&
        d.year &&
        d.genres.length &&
        /^[\w-]{11}$/.test(d.trailer),
      title,
    );
  }
  await page.evaluate(async (titles) => {
    for (const name of titles) {
      const img = new Image();
      img.src =
        "/backdrops/" +
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") +
        ".webp";
      await img.decode();
    }
  }, titles);
  for (const [width, height, title] of [
    [1440, 900, "The Hunt"],
    [390, 844, "Inception"],
    [320, 640, "The Boy, the Mole"],
    [390, 844, "Death Note"],
    [1280, 720, "The Boy, the Mole"],
  ]) {
    await page.setViewportSize({ width, height });
    await page.fill("input", title);
    await page.locator("li").first().click();
    await page.waitForSelector(".scenery img");
    await page.waitForTimeout(1200);
    await page.screenshot({
      path: "/tmp/detail" + width + title.slice(0, 2) + ".png",
    });
    console.log(
      title,
      await page
        .locator("#viewer")
        .evaluate((v) => [v.scrollWidth, v.scrollHeight, v.clientHeight]),
    );
    if (title === "The Hunt") {
      assert.match(await page.textContent("#subtitle"), /2012/);
      assert.match(await page.textContent(".personal strong"), /^9 /);
      await page.click("#play");
      assert.match(
        await page.locator("iframe").getAttribute("src"),
        /BSVDnUgJVYY/,
      );
      await page.waitForTimeout(1800);
      await page.screenshot({ path: "/tmp/detailvideo.png" });
      await page.keyboard.press("Escape");
      await page.waitForSelector("iframe", { state: "detached" });
    }
    await page.click(".dismiss");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
