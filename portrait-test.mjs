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
    [320, 650],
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
    await p.goto("http://127.0.0.1:5174/");
    await p.click("#opening [value=off]");
    await p.waitForSelector("#opening", { state: "hidden" });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(500);
    await p.evaluate(() =>
      document.querySelector("#about").scrollIntoView({ behavior: "instant" }),
    );
    const canvas = p.locator(".portrait-frame canvas");
    if (width !== 320) {
      await canvas.waitFor({ state: "visible", timeout: 5000 });
      await p.waitForTimeout(820);
      await p.screenshot({ path: "/tmp/reveal" + width + ".png" });
      await canvas.waitFor({ state: "hidden" });
    }
    await p.screenshot({ path: "/tmp/about" + width + ".png" });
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
    await p.waitForTimeout(1800);
    console.log(width, await p.textContent("figcaption span"));
    assert.match(await p.textContent("figcaption span"), /02/);
    await p.click('[aria-label="Next portrait"]');
    await p.waitForTimeout(1800);
    assert.match(await p.textContent("figcaption span"), /03/);
    await p.screenshot({ path: "/tmp/lake" + width + ".png" });
    const toggle = p.locator(".portrait-color");
    await toggle.click();
    for (const n of [4, 5, 1]) {
      await p.click('[aria-label="Next portrait"]');
      await p.waitForFunction(
        (n) =>
          document.querySelector("figcaption span").textContent ===
          "Frame 0" + n + " / 05",
        n,
      );
      await canvas.waitFor({ state: "hidden" });
      const img = p.locator(".portrait-frame img:not([hidden])");
      assert.equal(
        await img.evaluate((el) => getComputedStyle(el).filter),
        "none",
      );
      if (n !== 1)
        await p
          .locator(".portraits")
          .screenshot({ path: "/tmp/photo" + n + "-" + width + ".png" });
    }
    await toggle.click();
    await p.waitForTimeout(750);
    assert.equal(await toggle.getAttribute("aria-pressed"), "false");
    assert.match(
      await p
        .locator(".portrait-frame img:not([hidden])")
        .evaluate((el) => getComputedStyle(el).filter),
      /grayscale/,
    );
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
