import assert from "node:assert/strict";
import { chromium } from "playwright";

const baseURL = process.env.SITE_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const width of [390, 1280, 320]) {
    const mobile = width < 600;
    const page = await browser.newPage({
      baseURL,
      viewport: { width, height: width === 320 ? 568 : 844 },
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: width === 320 ? "reduce" : "no-preference",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(10000);
    await page.addInitScript(() => {
      localStorage.setItem("portfolio-sound", "off");
      addEventListener("pagereveal", ({ viewTransition }) => {
        if (!viewTransition) {
          window.coverTransition = false;
          return;
        }
        viewTransition.ready.then(
          () => {
            window.coverTransition =
              document.documentElement.classList.contains("world-arrival");
          },
          () => {
            window.coverTransition = false;
          },
        );
      });
    });
    await page.goto("/#about");
    await page.waitForSelector("header.compact .work-shortcut");
    await page.locator(".portrait-strip button").nth(2).click();
    await page.waitForSelector(
      '.portrait-strip button:nth-child(3)[aria-current="true"]',
    );
    assert.equal(
      await page.locator(".portraits figcaption span").textContent(),
      "Portrait 3 of 5",
    );
    await page.keyboard.press("ArrowLeft");
    await page.waitForSelector(
      '.portrait-strip button:nth-child(2)[aria-current="true"]',
    );
    const covers = page.locator(".project-print");
    await covers.first().scrollIntoViewIfNeeded();
    await page.waitForFunction(
      () => document.querySelector(".print-application").naturalWidth,
    );
    const [first, second] = await covers.evaluateAll((nodes) =>
      nodes.map((n) => n.getBoundingClientRect().top),
    );
    assert.equal(second > first, mobile);
    const meetURL = "https://astro-meet.vercel.app/";
    await page.waitForFunction(() =>
      [...document.querySelectorAll(".meet-print img")].every(
        (img) => img.naturalWidth > 0,
      ),
    );
    assert.equal(
      await page.locator("#selected-work p a").last().getAttribute("href"),
      meetURL,
    );
    const selected = width === 1280 ? "astrospectrum" : "astro-meet";
    await page
      .locator('.project-print[href="/projects#' + selected + '"]')
      .click();
    await page.waitForSelector('.stage[data-project="' + selected + '"]');
    if (await page.evaluate(() => "onpagereveal" in window)) {
      await page.waitForFunction(() => window.coverTransition !== undefined);
      assert.equal(
        await page.evaluate(() => window.coverTransition),
        width !== 320,
      );
    }
    if (selected === "astro-meet") {
      const live = page.locator(".live-project");
      assert(await live.isVisible());
      assert.equal(await live.getAttribute("href"), meetURL);
      assert.equal(await page.locator(".visit").getAttribute("href"), meetURL);
    }
    await page.click(".review-demo");
    await page.waitForSelector(
      selected === "astro-meet" ? ".sim .join" : ".review-items button",
    );
    await page.keyboard.press("Escape");
    await page.goto("/photography");
    const toggle = page.getByRole("button", { name: "View options" });
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    assert(
      (await page.locator(".proof-tile").first().boundingBox()).y <
        page.viewportSize().height,
    );
    await toggle.click();
    await page.click(".sheet-switch");
    await page.waitForSelector(".proofs-grid.film-sheet");
    await page.click(".roll-switch");
    await page.waitForSelector(".proofs-grid.roll:not(.film-sheet)");
    await page.keyboard.press("Escape");
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    assert(await toggle.evaluate((n) => n === document.activeElement));
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    assert.deepEqual(errors, []);
    console.log(width, "editorial navigation and controls passed");
    await page.close();
  }
} finally {
  await browser.close();
}
