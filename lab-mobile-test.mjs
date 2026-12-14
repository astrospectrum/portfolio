import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const site = process.env.SITE_URL || "http://localhost:5174";
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  await p.goto(site + "/lab#solar-atlas");
  await p.waitForSelector("#planet");
  assert.equal(await p.locator("h1").textContent(), "Solar Atlas");
  await p.selectOption("#planet", "6");
  await p.waitForTimeout(450);
  await p.screenshot({ path: "/tmp/saturn.png", scale: "css" });
  await p.tap("#index");
  await p.waitForTimeout(500);
  await p.screenshot({ path: "/tmp/mobileindex.png", scale: "css" });
  await p.locator("#choices button").first().tap();
  const cdp = await p.context().newCDPSession(p);
  const frame = () =>
    p.evaluate(() => document.querySelector("canvas").toDataURL().slice(-8000));
  await p.waitForTimeout(300);
  const before = await frame();
  for (const [type, x] of [
    ["touchStart", 140],
    ["touchMove", 230],
    ["touchEnd", 0],
  ])
    await cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: x
        ? [
            { x, y: 334 },
            { x: 300, y: 340 },
          ]
        : [],
    });
  await p.waitForTimeout(400);
  assert.notEqual(await frame(), before);
  await p.tap("#tune");
  await p.locator("input").first().press("End");
  assert.equal(await p.locator("output").first().textContent(), "100");
  await p.tap("#reset");
  assert.equal(await p.locator("output").first().textContent(), "50");
  const event = p.waitForEvent("download");
  await p.tap("#save");
  assert.equal((await event).suggestedFilename(), "event-horizon.png");
  await p.tap("#panel .dialog-top button");
  await p.tap("#focus");
  await p.tap("#restore");
  await p.tap("#sound");
  assert.equal(await p.getAttribute("#sound", "aria-pressed"), "true");
  await p.tap("#sound");
  await p.tap("#run");
  for (const [width, height] of [
    [320, 620],
    [844, 390],
    [768, 1024],
  ]) {
    await p.setViewportSize({ width, height });
    for (let i = 0; i < 8; i++) {
      await p.locator(".rail button").nth(i).tap({ timeout: 3000 });
      const bounds = await p.locator(".intro").boundingBox();
      assert(bounds.x + bounds.width <= width + 1);
      assert.equal(await p.locator(".rail button[aria-current]").count(), 1);
    }
    await p.screenshot({ path: "/tmp/small" + width + ".png", scale: "css" });
  }
  assert.deepEqual(errors, []);
  await p.addInitScript(
    () => (HTMLCanvasElement.prototype.getContext = () => null),
  );
  await p.reload();
  await p.waitForSelector("body.stills #stage");
  await p.click(".next");
  assert.equal(await p.locator("h1").innerText(), "Event Horizon");
  console.log("Mobile and fallback checks passed");
} finally {
  await b.close();
}
