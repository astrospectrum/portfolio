import assert from "node:assert/strict";
import { chromium } from "playwright";

const baseURL = process.env.SITE_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ baseURL, reducedMotion: "reduce" });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const cursor = (selector) =>
    page
      .locator(selector)
      .first()
      .evaluate((el) => getComputedStyle(el).cursor);
  const toggle = page.getByRole("button", { name: "Custom cursor" });
  await page.goto("/");
  assert.doesNotMatch(await cursor("body"), /cursor\.svg/);
  await page.click("#menu");
  assert.equal(await toggle.getAttribute("aria-pressed"), "false");
  await toggle.press("Space");
  assert.equal(await toggle.getAttribute("aria-pressed"), "true");
  assert.match(await cursor("#navigation"), /cursor\.svg/);
  assert.match(await cursor("#close"), /cursor-focus\.svg/);
  await page.keyboard.press("Escape");
  await page.goto("/photography");
  assert.match(await cursor("body"), /cursor\.svg/);
  assert.match(await cursor(".proof-tile"), /cursor-focus\.svg/);
  assert.equal(await page.locator("#light-cursor").count(), 0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.waitForSelector("html.cursor-motion");
  const mode = async (name) =>
    page.waitForSelector('#light-cursor.visible[data-mode="' + name + '"]', {
      state: "attached",
    });
  await page.mouse.move(30, 165);
  await mode("idle");
  await page.hover(".proof-tile img");
  await mode("view");
  await page.waitForTimeout(600);
  await page.screenshot({ path: "/tmp/cursor-gallery.png" });
  await page.mouse.down();
  assert(await page.locator("#light-cursor[data-pressed]").count());
  await page.mouse.up();
  await page.waitForSelector("#print[open]");
  await page.hover("#print button");
  await mode("control");
  await page.keyboard.press("Escape");
  await page.click("[data-search]");
  await page.hover("#site-search input");
  assert.equal(await page.locator("#light-cursor.visible").count(), 0);
  assert.equal(await cursor("#site-search input"), "text");
  await page.goto("/lab");
  await page.hover("#stage", { position: { x: 450, y: 345 } });
  await mode("drag");
  await page.mouse.down();
  await mode("hold");
  await page.mouse.up();
  await mode("drag");
  await page.goto("/?intro");
  await page.click("#opening [value=off]");
  await page.waitForSelector("#opening", { state: "hidden" });
  await page.click("#menu");
  await page.waitForTimeout(650);
  const project = page.locator("#navigation nav a").first();
  const rest = await project.boundingBox();
  const centerY = rest.y + rest.height / 2;
  await page.mouse.move(rest.x + rest.width + 18, centerY);
  await page.waitForFunction(
    () =>
      parseFloat(document.querySelector("#navigation nav a").style.translate) >
      2,
  );
  await page.waitForTimeout(350);
  const pulled = await project.boundingBox();
  assert(pulled.x - rest.x > 2 && pulled.x - rest.x <= 8);
  await page.mouse.move(rest.x + rest.width + 105, centerY);
  await page.waitForFunction(
    () => !document.querySelector("#navigation nav a").style.translate,
  );
  assert(Math.abs((await project.boundingBox()).x - rest.x) < 0.1);
  const close = page.locator("#close");
  const original = await close.boundingBox();
  await page.mouse.move(original.x - 14, original.y + original.height / 2);
  await page.waitForFunction(
    () => parseFloat(document.querySelector("#close").style.translate) < -2,
  );
  await page.mouse.move(original.x + 4, original.y + original.height / 2);
  await page.mouse.down();
  const pressed = await close.boundingBox();
  await page.waitForTimeout(180);
  assert.deepEqual(await close.boundingBox(), pressed);
  await page.mouse.up();
  await page.waitForSelector("#navigation", { state: "hidden" });
  await page.click("#menu");
  await page.hover("#navigation nav a");
  await mode("link");
  await page.waitForTimeout(550);
  await page.screenshot({ path: "/tmp/cursor-menu.png" });
  await toggle.click();
  assert.equal(await page.locator("#light-cursor").count(), 0);
  assert.equal(await toggle.evaluate((el) => el.style.translate), "");
  assert.deepEqual(errors, []);
  assert.equal(await toggle.getAttribute("aria-pressed"), "false");
  assert.doesNotMatch(await cursor("#close"), /cursor-focus/);
  await page.reload();
  assert.doesNotMatch(await cursor("body"), /cursor\.svg/);
  const mobile = await browser.newPage({
    baseURL,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 320, height: 568 },
    reducedMotion: "reduce",
  });
  await mobile.goto("/");
  await mobile.tap("#menu");
  await mobile.tap("[data-cursor]");
  assert.equal(
    await mobile.getAttribute("[data-cursor]", "aria-pressed"),
    "true",
  );
  assert.doesNotMatch(
    await mobile.locator("body").evaluate((el) => getComputedStyle(el).cursor),
    /cursor\.svg/,
  );
  assert.equal(await mobile.locator("#light-cursor").count(), 0);
  console.log("Cursor checks passed");
} finally {
  await browser.close();
}
