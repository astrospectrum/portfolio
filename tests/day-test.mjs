import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const base = process.env.SITE_URL || "http://127.0.0.1:5174";
try {
  for (const width of [1440, 390, 320]) {
    const p = await b.newPage({
      viewport: { width, height: width === 1440 ? 900 : 780 },
      isMobile: width < 500,
      hasTouch: width < 500,
      reducedMotion: width === 320 ? "reduce" : "no-preference",
    });
    p.setDefaultTimeout(7000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("**/api/guestbook?sky=1", (r) =>
      r.fulfill({
        json: Array.from({ length: 12 }, (_, i) => ({
          id: "aa23-" + i,
          name: "Reader " + i,
          message: "Test " + i + " <script>",
          date: "2026-05-01",
        })),
      }),
    );
    await p.route("**/api/content?kind=now", (r) =>
      r.fulfill({ json: [{ value: { work: "Learning English." } }] }),
    );
    await p.route("https://api.github.com/**", (r) =>
      r.fulfill({ json: [{ created_at: new Date().toISOString() }] }),
    );
    await p.goto(base + "/#home");
    await p.selectOption(".light-dial select", "night");
    await p.waitForSelector("body[data-light=night]");
    await p.mouse.move(width * 0.73, 440);
    await p.mouse.down();
    await p.mouse.move(width * 0.18, 443, { steps: 5 });
    await p.mouse.up();
    assert.equal(await p.textContent("#count"), "02");
    await p.keyboard.type("goldenhour");
    assert.equal(await p.getAttribute("body", "data-light"), "gold");
    await p.keyboard.type("orbit");
    await p.waitForSelector(".solar-model");
    await p.keyboard.press("Escape");
    const visit = async (id) => {
      await p
        .locator(id)
        .evaluate((n) => n.scrollIntoView({ behavior: "instant" }));
      await p.waitForTimeout(450);
    };
    await visit("#light");
    await p.mouse.move(170, 350);
    await p.click(".develop");
    await p.waitForSelector(".darkroom[open]");
    await p.locator(".film-roll button").nth(2).click();
    assert.equal(await p.textContent(".darkroom h2"), "Long Shadows");
    await p.click(".film-full");
    await p.waitForSelector(".darkroom.clean");
    await p.keyboard.press("Escape");
    await p.keyboard.press("Escape");
    await visit("#about");
    await p.waitForSelector('#about a[href="/uses"]');
    await p.click("#commits");
    await p.waitForSelector(".activity button");
    await p.keyboard.press("Escape");
    await visit("#contact");
    await p.click(".guest-sky .nova");
    await p.waitForSelector(".observatory[open]");
    assert.match(
      await p.textContent(".observatory blockquote"),
      /Test 0 <script>/,
    );
    await p.keyboard.press("ArrowLeft");
    assert.match(await p.textContent(".observatory blockquote"), /Test 11/);
    await p.click(".sky-top button:nth-child(2)");
    await p.click(".sky-legend div button");
    assert.match(await p.textContent(".star-names"), /°/);
    await p.keyboard.press("Escape");
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    assert.deepEqual(errors, []);
    console.log(width, "day checks passed");
    await p.close();
  }
} finally {
  await b.close();
}
