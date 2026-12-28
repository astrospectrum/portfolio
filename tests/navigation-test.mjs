import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ reducedMotion: "no-preference" });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e));
  await page.goto((process.env.SITE_URL || "http://127.0.0.1:5174") + "/#home");
  await page.evaluate(() => document.fonts.ready);
  const targets = (selector) => page.locator(selector).evaluateAll(
    (links) => links.map((link) => link.getAttribute("href")),
  );
  assert.deepEqual(await targets(".menu-primary a"), ["#home", "/projects", "#light", "#about", "#contact"]);
  assert.deepEqual(await targets(".menu-explore a"), ["/art", "/lab", "/shelf", "/os"]);
  assert.deepEqual(await targets("#contact .extras a"), ["#about", "/guestbook", "/uses", "/credentials", "/credits"]);

  async function expectWidthTransition() {
    await page.waitForFunction(() => document.querySelector("header").dataset.resized === "yes");
    await page.locator("header").evaluate((node) => delete node.dataset.resized);
  }
  async function checkMenuOrigin() {
    const { offset, keyframe } = await page.evaluate(() => {
      const trigger = document.querySelector("#menu");
      const box = trigger.getBoundingClientRect();
      trigger.click();
      const animation = document
        .querySelector("#navigation")
        .getAnimations()[0];
      const keyframe = animation.effect.getKeyframes()[0].clipPath;
      const [, x, y] = keyframe.match(/at ([\d.]+)px ([\d.]+)px/);
      return {
        offset: Math.hypot(
          x - box.left - box.width / 2,
          y - box.top - box.height / 2,
        ),
        keyframe,
      };
    });
    assert(offset < 1, keyframe);
    await page.keyboard.press("Escape");
    await page.waitForSelector("#navigation", { state: "hidden" });
  }
  for (const width of [1220, 390, 320, 700]) {
    await page.setViewportSize({ width, height: 800 });
    await page.locator("header").evaluate(async (node) => {
      // Finish any viewport resize before tracking the scroll transition.
      await Promise.allSettled(node.getAnimations().map((animation) => animation.finished));
      node.ontransitionend = (event) => {
        if (event.target === node && event.propertyName === "width")
          node.dataset.resized = "yes";
      };
      delete node.dataset.resized;
    });
    await page.evaluate(() =>
      document.querySelector("#light").scrollIntoView({ behavior: "instant" }),
    );
    await expectWidthTransition();
    await page.screenshot({ path: join(tmpdir(), "nav" + width + ".png") });
    assert(await page.isVisible("header.compact #menu"));
    assert.equal(await page.getAttribute(".rail a", "href"), "#light");
    assert.equal(
      await page.getAttribute(".shortcuts [aria-current]", "href"),
      "#light",
    );
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
    if (width > 680) await page.click('.shortcuts [href="#about"]');
    else {
      await page.click("#menu");
      await page.click('nav [href="#about"]');
    }
    await page.waitForSelector('.shortcuts [href="#about"][aria-current]', {
      state: "attached",
    });
    await page.waitForTimeout(650);
    await checkMenuOrigin();
    await page.evaluate(() =>
      scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
    );
    await page.waitForSelector('nav [href="#contact"][aria-current]', {
      state: "attached",
    });
    await page.click("header .brand");
    await page.waitForFunction(() => window.scrollY === 0);
    await expectWidthTransition();
    assert(!(await page.isVisible("header.compact")));
    await checkMenuOrigin();
    console.log(width, "passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
