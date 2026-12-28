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
    await p.route("**/api/content?kind=now", (r) =>
      r.fulfill({ json: [{ value: { work: "Learning English." } }] }),
    );
    await p.addInitScript(() => {
      localStorage.setItem("day-lighting", "day");
      localStorage.setItem("sky-choice", "Clear");
    });
    await p.clock.setFixedTime(new Date("2026-06-01T19:00:00Z"));
    await p.route("https://api.open-meteo.com/**", (route) =>
      route.fulfill({json: {current: {weather_code: 71, wind_speed_10m: 10, cloud_cover: 85}}}),
    );
    await p.goto(base + "/#home");
    assert.equal(await p.locator("#home .controls select").count(), 0);
    await p.waitForSelector("#home[data-weather=Snow]");
    await p.waitForSelector("body[data-light=night]");
    await p.mouse.move(width * 0.73, 440);
    await p.mouse.down();
    await p.mouse.move(width * 0.18, 443, { steps: 5 });
    await p.mouse.up();
    assert.equal(await p.textContent("#count"), "02");
    await p.keyboard.type("goldenhour");
    assert.equal(await p.getAttribute("body", "data-light"), "gold");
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
    await p.waitForSelector(".today span:text-is('Learning English.')");
    assert.equal(await p.locator("#commits, .activity, .weather-credit").count(), 0);
    assert.equal(await p.locator('a[href="https://github.com/astrospectrum"]').count(), 1);
    assert(await p.isVisible('#contact a[href="https://github.com/astrospectrum"]'));
    await visit("#contact");
    assert.equal(await p.locator(".observatory, .guest-sky, .sky-tools").count(), 0);
    assert.equal(await p.getAttribute('#contact a[href="/guestbook"]', "href"), "/guestbook");
    assert(await p.isVisible("#starlight"));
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
