import {tmpdir} from "node:os";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const width of [1440, 390, 320]) {
    const p = await b.newPage({
      viewport: { width, height: width === 1440 ? 900 : 780 },
      hasTouch: width < 500,
      isMobile: width < 500,
      reducedMotion: width === 320 ? "reduce" : "no-preference",
    });
    const errors = [];
    p.on("pageerror", (err) => errors.push(err));
    await p.goto(
      (process.env.SITE_URL || "http://127.0.0.1:5174") + "/#about",
      { waitUntil: "domcontentloaded" },
    );
    await p.waitForTimeout(950);
    await p.screenshot({ path: tmpdir()+"/bio" + width + ".png" });
    assert.equal(
      await p
        .locator('#about [href="/credentials"]')
        .count(),
      1,
    );
    await p
      .locator(".worlds")
      .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    await p.waitForTimeout(600);
    const preview = p.locator(".world-screen .current");
    const rows = p.locator(".world-item button");
    assert.equal(await p.locator(".world-count").innerText(), "01 / 04");
    assert.equal(await p.locator(".world-screen a").count(), 4);
    assert.equal(await preview.getAttribute("href"), "/shelf");
    await p.screenshot({ path: tmpdir()+"/world-index" + width + ".png" });
    if (width === 1440) await rows.nth(1).hover();
    else {
      const box = await preview.boundingBox();
      const session = await p.context().newCDPSession(p);
      for (const [type, x] of [
        ["touchStart", 230],
        ["touchMove", 90],
        ["touchEnd", 0],
      ])
        await session.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: x ? [{ x, y: box.y + 60 }] : [],
        });
      await p.waitForSelector('.world-screen .current[href="/art"]', {
        timeout: 3000,
      });
      await rows.nth(3).tap();
      await p.waitForSelector('.world-screen .current[href="/os"]');
      assert.equal(await preview.getAttribute("href"), "/os");
      await rows.nth(1).tap();
      await p.waitForSelector('.world-screen .current[href="/art"]');
    }
    assert.equal(await preview.getAttribute("href"), "/art");
    await rows.nth(2).focus();
    assert.equal(await preview.getAttribute("href"), "/lab");
    const items = p.locator(".world-item a");
    assert.equal(await p.locator(".world-grid").count(), 0);
    if (width !== 320)
      await p.waitForFunction(
        () => document.querySelector(".world-lab canvas").width !== 300,
      );
    await rows.nth(3).focus();
    assert(await preview.locator(".desk").isVisible());
    assert.deepEqual(
      await items.evaluateAll((links) =>
        links.map((el) => el.getAttribute("href")),
      ),
      ["/shelf", "/art", "/lab", "/os"],
    );
    assert.equal(
      await p.locator("#worlds-title").innerText(),
      "Explore my world",
    );
    for (const link of await items.all()) {
      assert(await link.isVisible());
      await link.focus();
      assert(await link.evaluate((el) => el === document.activeElement));
    }
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
    if (width === 1440) await items.nth(1).click();
    else await items.nth(1).tap();
    await p.waitForURL("**/art", { waitUntil: "commit" });
    assert.deepEqual(errors, []);
    console.log(width, "passed");
    await p.close();
  }
} finally {
  await b.close();
}
