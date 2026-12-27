import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
const base = process.env.SITE_URL || "http://127.0.0.1:5174";
try {
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(6500);
  await p.goto(base + "/?intro");
  await p.waitForSelector(".light-dial", { state: "attached" });
  await p.keyboard.type("midnight");
  assert.equal(await p.locator("#opening[open]").count(), 0);
  assert.equal(await p.getAttribute("body", "data-light"), "night");
  await p.keyboard.press("/");
  await p.keyboard.type("goldenhour");
  await p.keyboard.press("Enter");
  assert.equal(await p.getAttribute("body", "data-light"), "gold");
  await p.click("#menu");
  await p.keyboard.type("orbit");
  await p.waitForSelector(".solar-model");
  await p.keyboard.press("Escape");
  await p.keyboard.type("cinema");
  await p.waitForSelector(".exit-film");
  await p.click(".exit-film");
  await p.keyboard.press("b");
  await p.waitForSelector(".making[open]");
  await p.keyboard.press("Escape");
  await p.keyboard.type("gravity");
  assert.match(await p.textContent(".day-feedback"), /Gravity/);
  await p.keyboard.type("35mm");
  await p.waitForSelector("body.analog");
  await p.keyboard.type("35mm");
  assert.equal(await p.locator("body.analog").count(), 0);
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  phone.setDefaultTimeout(6500);
  phone.on("pageerror", (e) => errors.push(e.message));
  await phone.goto(base + "/");
  await phone.tap("#menu");
  await phone.tap("#navigation [data-search]");
  await phone.fill("#site-search input", "35mm");
  await phone.tap(".run-secret");
  await phone.waitForSelector("body.analog");
  await phone.keyboard.type("gravity");
  assert.match(await phone.textContent(".day-feedback"), /Reduced motion/);
  await phone.goto(base + "/guestbook");
  await phone.focus("textarea");
  await phone.keyboard.type("orbit midnight matrix");
  assert.equal(await phone.locator("dialog[open]").count(), 0);
  assert.deepEqual(errors, []);
  console.log("Desktop, intro, menu, search and touch commands passed");
} finally {
  await browser.close();
}
