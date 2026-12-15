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
      (process.env.SITE_URL || "http://localhost:5174") + "/#about",
      { waitUntil: "networkidle" },
    );
    await p.waitForTimeout(950);
    await p.screenshot({ path: "/tmp/bio" + width + ".png" });
    assert.equal(
      await p
        .locator('#about [href="/now"],#about [href="/credentials"]')
        .count(),
      0,
    );
    await p.evaluate(() =>
      window.scrollTo(
        0,
        scrollY +
          document.querySelector(".worlds").getBoundingClientRect().top -
          90,
      ),
    );
    await p.waitForTimeout(600);
    const items = p.locator(".world-item button");
    assert.equal(await p.locator("#worlds-title").innerText(), "Explore my world");
    assert.equal(await p.locator("#worlds-title").locator("*").count(), 0);
    assert.equal(await p.getAttribute(".world-screen .current", "href"), "/shelf");
    assert.equal(await items.first().getAttribute("aria-pressed"), "true");
    assert.equal(await p.locator(".world-item a").first().getAttribute("href"), "/shelf");
    if (width === 1440) await items.nth(1).hover();
    else {
      const rect = await p.locator(".world-screen").boundingBox();
      const session = await p.context().newCDPSession(p);
      for (const [type, x] of [
        ["touchStart", 230],
        ["touchMove", 90],
        ["touchEnd", 0],
      ])
        await session.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: x ? [{ x, y: rect.y + 70 }] : [],
        });
    }
    await p.waitForSelector('.world-screen a.current[href="/art"]', {
      timeout: 3500,
    });
    await p.waitForTimeout(800);
    await p.screenshot({ path: "/tmp/explore" + width + ".png" });
    await items.nth(2).focus();
    assert.equal(
      await p.getAttribute(".world-screen .current", "href"),
      "/lab",
    );
    if (width === 1440) await items.nth(3).hover();
    else await items.nth(3).tap();
    assert.equal(await p.getAttribute(".world-screen .current", "href"), "/os");
    if (width === 1440) await items.first().hover();
    else await items.first().tap();
    await p.waitForTimeout(790);
    await p.screenshot({ path: "/tmp/shelfPreview" + width + ".png" });
    assert.equal(
      await p.getAttribute(".world-screen .current", "href"),
      "/shelf",
    );
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
    if (width === 1440) await items.nth(1).click();
    else await p.locator(".world-item a").nth(1).tap();
    await p.waitForURL("**/art", { waitUntil: "commit" });
    assert.deepEqual(errors, []);
    console.log(width, "passed");
    await p.close();
  }
} finally {
  await b.close();
}
