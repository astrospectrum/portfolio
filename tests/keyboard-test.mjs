import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const base = process.env.SITE_URL || "http://127.0.0.1:5174";
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(6000);
  await page.addInitScript(() =>
    localStorage.setItem("portfolio-sound", "off"),
  );
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const focused = (selector) =>
    page.locator(selector).evaluate((el) => el === document.activeElement);
  await page.goto(base + "/projects");
  await page.keyboard.press("Tab");
  assert(await focused(".skip-content"));
  await page.keyboard.press("Enter");
  assert(await focused("main"));
  await page.keyboard.press("Control+k");
  await page.fill("#site-search input", "inception");
  await page.waitForFunction(() =>
    document
      .querySelector("#site-search [role=status]")
      ?.textContent.includes("result"),
  );
  await page.keyboard.press("Escape");
  await page.goto(base + "/os");
  const apps = "[data-menu=apps]";
  await page.locator(apps).press("Enter");
  assert.equal(await page.getAttribute(apps, "aria-expanded"), "true");
  await page.keyboard.press("Escape");
  assert(await focused(apps));
  assert.equal(await page.getAttribute(apps, "aria-expanded"), "false");
  await page.goto(base + "/lab");
  const title = await page.textContent("h1");
  await page.keyboard.press("Tab");
  assert(await focused("#stage"));
  const point = page.locator(".stage-point");
  await point.waitFor();
  const before = await point.boundingBox();
  await page.keyboard.down("Enter");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Enter");
  assert((await point.boundingBox()).x > before.x);
  assert.equal(await page.textContent("h1"), title);
  await page.keyboard.press("Tab");
  assert(!(await focused("#stage")));
  await page.keyboard.press("ArrowRight");
  assert.notEqual(await page.textContent("h1"), title);
  assert.deepEqual(errors, []);
  console.log("Keyboard navigation passed");
} finally {
  await browser.close();
}
