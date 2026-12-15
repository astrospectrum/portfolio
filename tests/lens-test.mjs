import { tmpdir } from "node:os";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
try {
  for (const width of [1280, 390, 320, 740]) {
    const mobile = width < 500;
    const p = await b.newPage({
      viewport: {
        width,
        height: width === 740 ? 360 : width === 320 ? 568 : 800,
      },
      reducedMotion: width === 320 ? "reduce" : "no-preference",
      hasTouch: mobile,
      isMobile: mobile,
    });
    p.setDefaultTimeout(10000);
    p.on("pageerror", (e) => {
      errors.push(e);
      console.log(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "warning") console.log(m.text().slice(0, 180));
    });
    await p.goto((process.env.SITE_URL || "http://127.0.0.1:5174") + "/#light");
    await p.evaluate(() => document.fonts.ready);
    await p.evaluate(() =>
      document.querySelector("#light").scrollIntoView({ behavior: "instant" }),
    );
    if (width !== 320)
      await p.waitForSelector(".negative canvas", { state: "visible" });
    await p.waitForTimeout(1100);
    await p.screenshot({ path: tmpdir()+"/lens-" + width + ".png" });
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
    assert.equal(await p.locator(".proofs button").first().getAttribute("aria-current"),"true");
    await p.click(".expand-photo");
    await p.waitForSelector(".full-photo[open]");
    await p.keyboard.press("Escape");
    await p.waitForSelector(".full-photo", { state: "hidden" });
    await p.click(".lens-controls .next");
    await p.waitForTimeout(1250);
    assert.equal(
      await p.locator(".proofs button").nth(1).getAttribute("aria-current"),
      "true",
    );
    await p.keyboard.press("ArrowLeft");
    await p.waitForSelector(".proofs button:first-child[aria-current]");
    if (width === 390) {
      const session = await p.context().newCDPSession(p);
      for (const [type, x] of [
        ["touchStart", 280],
        ["touchMove", 120],
        ["touchEnd", 0],
      ])
        await session.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: x ? [{ x, y: 440 }] : [],
        });
      await p.waitForSelector(".proofs button:nth-child(2)[aria-current]");
    }
    if (width !== 320) {
      await p.evaluate(() => {
        const t = document.querySelector(".lens-track");
        scrollTo({
          top:
            t.getBoundingClientRect().top +
            scrollY +
            t.offsetHeight -
            innerHeight,
          behavior: "instant",
        });
      });
      await p.waitForSelector(".proofs button:last-child[aria-current]");
    }
    await p.evaluate(() =>
      document
        .querySelector("#about")
        .scrollIntoView({ behavior: "instant", block: "center" }),
    );
    await p.waitForTimeout(500);
    await p.screenshot({ path: tmpdir()+"/about-after-gallery-" + width + ".png" });
    await p.close();
    console.log(width, "passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
