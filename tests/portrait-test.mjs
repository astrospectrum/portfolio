import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 600,
      hasTouch: width < 600,
      reducedMotion: width === 320 ? "reduce" : "no-preference",
    });
    const errors = [];
    p.on("pageerror", (err) => errors.push(err));
    p.on("console", (msg) => {
      if (["warning", "error"].includes(msg.type())) console.log(msg.text());
    });
    await p.goto(process.env.SITE_URL || "http://127.0.0.1:5174/");
    await p.waitForSelector("#opening", { state: "hidden" });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(500);
    await p.evaluate(() =>
      document.querySelector("#about").scrollIntoView({ behavior: "instant" }),
    );
    const img = p.locator(".portrait-frame img:not([hidden])");
    async function checkPhoto(n) {
      await p.waitForFunction(
        (n) =>
          document.querySelector("figcaption span").textContent ===
          "Portrait " + n + " of 5",
        n,
      );
      await img.evaluate((el) => el.decode());
      assert.equal(await p.locator(".portrait-frame canvas").count(), 0);
      assert.equal(
        await img.evaluate((el) => getComputedStyle(el).filter),
        "none",
      );
      assert.deepEqual(
        await img.evaluate((el) => {
          const style = getComputedStyle(el);
          return [style.objectFit, style.objectPosition];
        }),
        ["contain", "50% 50%"],
      );
      assert(await img.isVisible());
    }
    await checkPhoto(1);
    if (width < 600) {
      const box = await p.locator(".portrait-frame").boundingBox();
      const session = await p.context().newCDPSession(p);
      for (const [type, x] of [
        ["touchStart", 270],
        ["touchMove", 80],
        ["touchEnd", 0],
      ])
        await session.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: x ? [{ x, y: box.y + 80 }] : [],
        });
    } else await p.click('[aria-label="Next portrait"]');
    await checkPhoto(2);
    for (const n of [3, 4, 5, 1]) {
      await p.click('[aria-label="Next portrait"]');
      await checkPhoto(n);
    }
    await p.click('[aria-label="Previous portrait"]');
    await checkPhoto(5);
    await p.keyboard.press("ArrowRight");
    await checkPhoto(1);
    assert.equal(await p.locator(".portrait-color").count(), 0);
    console.log(width, "passed");
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
