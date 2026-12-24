import { chromium } from "playwright";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
const base = process.env.SITE_URL || "http://127.0.0.1:5174";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const width of [390, 1280, 320]) {
    const errors = [];
    const p = await b.newPage({
      viewport: { width, height: width === 320 ? 568 : 844 },
      isMobile: width < 800,
      hasTouch: width < 800,
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (/shader error|failed to compile/i.test(m.text()))
        errors.push(m.text());
    });
    await p.addInitScript(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text) => {
            window.copied = text;
          },
        },
      }),
    );
    const go = async (path) => {
      await p.goto(base + path);
      await p.evaluate(() => document.fonts.ready);
    };
    const shot = async (name) => {
      await p.screenshot({
        path: tmpdir() + "/refine-" + name + width + ".png",
        scale: "css",
      });
      assert.equal(
        await p.evaluate(() => document.body.scrollWidth),
        width,
        name,
      );
    };
    await go("/photography#0");
    await p.click("#compare");
    await p.keyboard.press("ArrowRight");
    assert.equal(await p.inputValue("#grade input"), "51");
    assert.equal(await p.textContent("#print-name"), "Still Water");
    await shot("compare");
    await p.click("#print .shot-toggle");
    assert.equal(await p.isVisible("#grade"), false);
    await p.waitForSelector("#shot-analysis");
    await p.click("#compare");
    assert.equal(await p.isVisible("#shot-analysis"), false);
    await p.click('[aria-label="Next photo"]');
    assert.equal(await p.isVisible("#grade"), false);
    await p.click("#compare");
    await shot("portrait");
    await go("/stats");
    await p.selectOption("#seed", "Death Note");
    await p.locator("#picks").scrollIntoViewIfNeeded();
    await shot("picks");
    assert.notEqual(
      await p.getAttribute("#prediction a", "href"),
      "/shelf/death-note",
    );
    await p.evaluate(() =>
      localStorage.setItem(
        "shelf-personal-v1",
        JSON.stringify([["Death Note", { rating: 9 }]]),
      ),
    );
    await p.reload();
    await p.waitForSelector("#prediction strong");
    assert.match(await p.innerText("#prediction"), /Estimated 9.0/);
    await go("/#contact");
    await p.click("#copy-email");
    assert.equal(
      await p.evaluate(() => window.copied),
      await p.innerText(".contact-mail a"),
    );
    await shot("contact");
    await go("/#light");
    await shot("light");
    await p.click(".skip-lens");
    await p.waitForURL("**/#about");
    await shot("about");
    console.log(width, "gallery, taste, contact, about passed");
    if (width === 390) {
      await go("/lab#solar-atlas");
      await p.selectOption("#planet", "6");
      await p.click("#tune");
      const first = p.locator("input[type=range]").first();
      await first.fill("73");
      await p.click("#share-lab");
      const link = await p.evaluate(() => window.copied);
      assert(link.startsWith(base + "/lab?tune="));
      await p.goto(link);
      await p.waitForSelector("#planet");
      assert.equal(await p.inputValue("#planet"), "6");
      await p.click("#tune");
      assert.equal(await first.inputValue(), "73");
      await go("/os");
      await p.click("#dock [data-open=settings]");
      await p.check("[data-pref=quiet]");
      await p.reload();
      await p.waitForSelector("#dock [data-open=settings]");
      assert.equal(await p.isVisible("#icons"), false);
      console.log("Lab and desktop preferences passed");
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await b.close();
}
