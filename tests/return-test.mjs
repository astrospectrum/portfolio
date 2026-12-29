import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.SITE_URL || "http://127.0.0.1:5174";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() =>
    localStorage.setItem("portfolio-sound", "off"),
  );
  const go = (route) => page.goto(base + route);
  const roundTrip = async (dialog, parent) => {
    const link = page.url();
    await page.goBack();
    await page.waitForSelector(dialog, { state: "hidden" });
    assert.equal(page.url(), parent);
    await page.goForward();
    await page.waitForSelector(dialog + "[open]");
    assert.equal(page.url(), link);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !history.state?.viewer);
    assert.equal(page.url(), parent);
  };
  await go("/shelf");
  await page.tap(".wall-next");
  await page.waitForTimeout(550);
  const order = () =>
    page
      .locator("ol li")
      .evaluateAll((rows) => rows.map((r) => r.dataset.poster));
  const deck = await order();
  await page.tap(".wall-open");
  await page.tap('#viewer [aria-label="Next title"]');
  await roundTrip("#viewer", base + "/shelf");
  assert.deepEqual(await order(), deck);
  const centered = () => page.getAttribute("li.centered", "data-poster");
  await page.waitForFunction(
    () =>
      document.querySelector(".wall-open strong").textContent ===
      document.querySelector("#caption").textContent,
  );
  const title = await centered();
  await page.tap('.zoom-dock [aria-label="Zoom in"]');
  await page.waitForTimeout(600);
  const zoom = () => page.textContent(".zoom-dock button:nth-child(2)");
  const scale = await zoom();
  assert.notEqual(scale, "100%");
  await go("/photography");
  await page.locator(".series-nav button").nth(1).tap();
  const count = await page.locator(".proof-tile:visible").count();
  await page.locator(".proof-tile:visible").first().tap();
  await page.tap('[aria-label="Next photo"]');
  await roundTrip("#print", base + "/photography");
  await go("/shelf");
  assert.equal(await centered(), title);
  assert.equal(await zoom(), scale);
  assert.deepEqual(await order(), deck);
  await page.tap(".extras-menu summary");
  await page.tap("#swap-shelf");
  await page.fill('input[type="search"]', "Death Note");
  await page.tap("li .title");
  await roundTrip("#viewer", base + "/shelf");
  assert.equal(await page.inputValue('input[type="search"]'), "Death Note");
  await go("/photography");
  await page.waitForSelector(".proof-tile");
  assert.equal(await page.locator(".proof-tile:visible").count(), count);
  await go("/shelf#favorites");
  await page.fill('input[type="search"]', "Tenet");
  await page.tap("li .title");
  await roundTrip("#viewer", base + "/shelf#favorites");
  assert.equal(await page.inputValue('input[type="search"]'), "Tenet");
  await go("/shelf/tenet");
  await page.tap(".dismiss");
  await page.waitForURL(base + "/shelf");
  await go("/photography#2");
  await page.tap('[aria-label="Close photograph"]');
  await page.waitForURL(base + "/photography");
  await go("/#light");
  await page.tap(".expand-photo");
  await roundTrip(".full-photo", base + "/#light");
  await go("/lab");
  await page.tap(".next");
  await page.tap("#mode");
  const scene = await page.textContent("h1");
  await go("/projects");
  await page.locator(".titles a").nth(2).tap();
  await page.evaluate(() => window.scrollTo(0, 540));
  await go("/art");
  await page.evaluate(() => scrollTo(0, 1500));
  await page.waitForTimeout(200);
  await go("/lab");
  assert.equal(await page.textContent("h1"), scene);
  assert.equal(await page.getAttribute("#mode", "aria-pressed"), "true");
  await go("/projects");
  await page.waitForSelector('[data-project="lab"]');
  await page.waitForFunction(() => Math.abs(scrollY - 540) < 5);
  await go("/art");
  await page.waitForFunction(() => Math.abs(scrollY - 1500) < 5);
  assert.deepEqual(errors, []);
  console.log("Viewer history, direct links and tab restoration passed");
} finally {
  await browser.close();
}
