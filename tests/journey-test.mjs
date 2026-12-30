import { chromium } from "playwright";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const base = process.env.SITE_URL || "http://127.0.0.1:5174";
try {
  for (const width of [390, 1100]) {
    const p = await browser.newPage({
      viewport: { width, height: 780 },
      isMobile: width === 390,
      hasTouch: width === 390,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.text().includes("static hero fallback")) errors.push(m.text());
    });
    p.setDefaultTimeout(9500);
    const go = async (path) => {
      await p.goto(base + path, { waitUntil: "domcontentloaded" });
    };
    const shot = async (name) => {
      await p.waitForTimeout(650);
      await p.screenshot({
        path: join(tmpdir(), "archive-" + name + width + ".jpg"),
      });
    };
    await p.addInitScript(() => localStorage.setItem("portfolio-sound", "off"));
    await p.route("https://api.open-meteo.com/**", (r) =>
      r.fulfill({
        json: {
          current: {
            temperature_2m: 12,
            weather_code: 61,
            wind_speed_10m: 9,
            cloud_cover: 72,
          },
        },
      }),
    );
    await p.route("**/api/content?kind=*", (r) => r.fulfill({ json: [] }));
    await go("/");
    await p.waitForSelector("#home[data-weather=Rain]");
    assert.equal(await p.locator("#home .controls select").count(), 0);
    await shot("sky");
    await go("/updates");
    await p.click("[data-passport]");
    await p.getByText("Start collecting").click();
    await p.keyboard.press("Escape");
    await go("/photography");
    await p.click(".photo-modes button");
    await shot("room");
    await p.keyboard.press("ArrowRight");
    await p.waitForFunction(
      () => document.querySelector(".museum h2").textContent === "In Bloom",
    );
    await p.getByText("View print", { exact: true }).click();
    await p.waitForSelector("#print[open]");
    await shot("print");
    await p.getByText("Wallpaper", { exact: true }).click();
    await p.waitForSelector(".cropper canvas");
    await p.keyboard.press("Escape");
    await p.keyboard.press("Escape");
    await p.waitForSelector("#print", { state: "hidden" });
    await p.keyboard.press("Escape");
    await p.getByRole("button", { name: "View options" }).click();
    await p.getByText("Film roll", { exact: true }).click();
    await p.getByText("Darkroom", { exact: true }).click();
    await p.locator(".proof-tile").first().click();
    await p.waitForSelector("#print[open]");
    await p.keyboard.press("Escape");
    await p.waitForSelector("#print", { state: "hidden" });
    assert.ok(
      await p.evaluate(
        () =>
          JSON.parse(localStorage.getItem("visitor-book")).photo.length >= 2,
      ),
    );
    await go("/uses");
    await p.click(".gamepad");
    assert.match(await p.innerText("#desk-note"), /8BitDo/);
    await go("/credits");
    await p.waitForSelector("body>button");
    await go("/shelf");
    await p.click(".discover-trigger");
    const button = (label) =>
      p
        .locator(".discovery")
        .getByRole("button", { name: label, exact: true })
        .click();
    await button("Cinematic recap");
    await p.waitForSelector(".vault-stage img");
    await button("← Discover");
    await button("Rating universe");
    await p.waitForSelector(".rating-universe button");
    await button("← Discover");
    await button("For you");
    await p.waitForSelector(".discovery-card");
    assert.deepEqual(errors, []);
    console.log("Journey passed", width);
    await p.close();
  }
} finally {
  await browser.close();
}
