import { chromium } from "playwright";
import assert from "node:assert/strict";
import { photos, featured } from "../src/photos.ts";
import { tmpdir } from "node:os";
const b = await chromium.launch({ channel: "chrome" });
const base = process.env.SITE_URL || "http://127.0.0.1:5174";
try {
  for (const width of [390, 1280, 320]) {
    const p = await b.newPage({
      viewport: { width, height: width === 320 ? 568 : 844 },
      isMobile: width < 500,
      hasTouch: width < 500,
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(5500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    const shot = async (name) => {
      await p.waitForTimeout(320);
      await p.screenshot({
        path: tmpdir() + "/refine-" + name + width + ".png",
      });
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
    };
    await p.goto(base + "/photography");
    await p.evaluate(() => document.fonts.ready);
    await shot("roll");
    assert.equal(await p.locator(".proof-tile").count(), photos.length);
    for (const series of new Set(photos.map((p) => p.series))) {
      await p.click('.series-nav button[value="' + series + '"]');
      const subset = photos.filter((p) => p.series === series);
      assert.equal(
        await p.locator(".proof-tile:visible").count(),
        subset.length,
      );
      if (series === "Night Shift") await shot("nightset");
      await p.click(".proof-tile:visible");
      assert.equal(await p.textContent("#print-name"), subset[0].title);
      assert.equal(
        await p.isVisible(".print-caption a"),
        series === "Yusufxona",
      );
      await p.keyboard.press("ArrowLeft");
      assert.equal(await p.textContent("#print-name"), subset.at(-1).title);
      await p.keyboard.press("Escape");
      await p.waitForSelector("#print", { state: "hidden" });
    }
    await p.goto(base + "/#light");
    await p.locator("#light").scrollIntoViewIfNeeded();
    for (const [i, item] of featured.entries()) {
      await p.locator(".proofs button").nth(i).click();
      assert.equal(await p.textContent(".lens-caption h3"), item.title);
      if (i === 1 || i === 4) await shot("featured" + i);
      await p.click(".expand-photo");
      await p.click(".photo-info");
      assert.equal(
        await p.getAttribute("#photo-data a", "href"),
        (item.series === "Yusufxona" ? "/map#" : "/photography#") +
          photos.indexOf(item),
      );
      await p.keyboard.press("Escape");
    }
    assert.deepEqual(errors, []);
    console.log(width, "passed");
    await p.close();
  }
} finally {
  await b.close();
}
