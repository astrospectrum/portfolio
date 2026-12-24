import { chromium } from "playwright";
import assert from "node:assert/strict";
const base = (process.env.SITE_URL || "http://127.0.0.1:5174") + "/projects";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
try {
  for (const width of [390, 1280, 320]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 320 ? 568 : 844 },
      hasTouch: width < 600,
      isMobile: width < 600,
      reducedMotion: width === 320 ? "reduce" : "no-preference",
    });
    page.setDefaultTimeout(10000);
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    await page.goto(base);
    await page.evaluate(() => document.fonts.ready);
    assert.ok(
      await page.evaluate(
        () =>
          document.querySelector(".brand").getBoundingClientRect().right <=
          document.querySelector("header h1").getBoundingClientRect().left,
      ),
    );
    for (const [i, slug] of [
      "astrospectrum",
      "astro-meet",
      "lab",
      "shelf",
    ].entries()) {
      if (i) await page.locator(".titles a").nth(i).click();
      assert.equal(await page.getAttribute(".stage", "data-project"), slug);
      assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
      if (width === 390) {
        await page.click(".preview-action");
        await page.waitForSelector("#demo[open]");
        if (i === 0) {
          await page.click(".review-items button");
          await page.waitForSelector(".result-gallery img");
          assert.equal(
            await page.innerText(".result-gallery figcaption"),
            "Still Water",
          );
        } else if (i === 1) {
          await page.click(".join");
          await page.click(".peer");
          await page.click(".mic");
          assert.equal(await page.getAttribute(".mic", "aria-pressed"), "true");
          assert.equal(await page.locator(".pair div:visible").count(), 2);
          await page.click(".join");
          assert.ok(await page.isDisabled(".peer"));
        } else {
          await page
            .frameLocator("#demo iframe")
            .locator("main,#stage")
            .first()
            .waitFor({ state: "attached" });
        }
        await page.click(".demo-head button");
        await page.waitForSelector("#demo iframe", { state: "detached" });
      }
      await page.click(".cta a");
      await page.waitForFunction(
        () => document.querySelector("#study").getBoundingClientRect().top < 3,
      );
      if (!i) {
        await page.click(".review-demo");
        const actions = page.locator(".review-items button");
        await actions.nth(0).click();
        await actions.nth(1).click();
        await page.getByText("2 of 3 checked · 1 flagged").waitFor();
        assert.deepEqual(
          await page.locator(".review-items small").allTextContents(),
          ["No flags", "Simulated flag", "Unchecked"],
        );
        await page.keyboard.press("Escape");
      }
      const before = await page.locator(".nodes span").allTextContents();
      await page.click(".branch");
      const after = await page.locator(".nodes span").allTextContents();
      assert.notDeepEqual(before, after);
      await page.locator(".nodes button").last().click();
      assert.equal(await page.locator(".flow .lit").count(), 3);
      await page.click(".branch");
      assert.deepEqual(
        before,
        await page.locator(".nodes span").allTextContents(),
      );
      if (!i && width === 390) {
        await page.locator(".nodes button").first().click();
        await page.click(".run");
        await page.waitForSelector(
          ".nodes button:nth-child(2)[aria-pressed=true]",
        );
        await page.click(".run");
      }
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      console.log(width, slug, "passed");
    }
    await page.goBack();
    await page.waitForSelector('.stage[data-project="lab"]');
    await page.reload();
    await page.waitForSelector('.stage[data-project="lab"]');
    await page.click(".up-next");
    assert.equal(await page.getAttribute(".stage", "data-project"), "shelf");
    if (width === 390) {
      const session = await page.context().newCDPSession(page);
      for (const [type, x] of [
        ["touchStart", 300],
        ["touchMove", 155],
        ["touchEnd", 0],
      ])
        await session.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: x ? [{ x, y: 220 }] : [],
        });
      await page.waitForSelector('.stage[data-project="astrospectrum"]');
      assert.equal(await page.isVisible("#demo"), false);
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
