import { chromium } from "playwright";
import assert from "node:assert/strict";
import { collection } from "../src/collection.ts";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 850 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  const url = (process.env.SITE_URL || "http://127.0.0.1:5174") + "/shelf";
  await p.goto(url);
  await p.click('.views [value="list"]');
  await p.waitForSelector('ol[data-view="list"]');
  await p.waitForSelector("li");
  const names = await p
    .locator("li")
    .evaluateAll((rows) => rows.map((r) => r.dataset.poster));
  assert.equal(names.length, Object.values(collection).flat().length);
  await p.evaluate(async () => {
    for (const r of document.querySelectorAll("li")) {
      const img = new Image();
      img.src =
        "/posters/" +
        r.dataset.poster
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") +
        ".webp";
      await img.decode();
    }
  });
  await p.evaluate(() => window.scrollTo({ top: 550, behavior: "instant" }));
  await p.waitForTimeout(800);
  const poster = p.locator(".floating-art");
  async function checkFollow(x, y) {
    await p.mouse.move(x, y, { steps: 8 });
    await p.waitForTimeout(600);
    const box = await poster.boundingBox();
    const center = box.x + box.width / 2;
    const expected =
      x + 33 + (await poster.evaluate((el) => el.offsetWidth)) / 2;
    assert(
      Math.abs(center - expected) < 3,
      "Poster stopped at " + center + ", expected " + expected,
    );
    assert(
      Math.abs(box.y + box.height / 2 - y) < 3,
      "Poster stopped tracking vertically",
    );
  }
  await checkFollow(200, 335);
  await checkFollow(610, 335);
  await checkFollow(790, 520);
  // Leave and return while the follower is still easing toward its target.
  await p.mouse.move(370, 380);
  await p.mouse.move(1, 380);
  await p.mouse.move(210, 335);
  await checkFollow(680, 510);
  await p.screenshot({ path: "/tmp/hover.jpg" });
  await p.mouse.move(1210, 770);
  await p.waitForTimeout(600);
  const box = await p.locator(".floating-art").boundingBox();
  assert(box.x + box.width < 1280 && box.y + box.height < 850);
  await p.locator(".title").first().focus();
  await p.keyboard.press("Enter");
  await p.waitForSelector("#viewer img");
  await p.keyboard.press("ArrowRight");
  assert.equal(await p.textContent("#caption"), names[1]);
  await p.keyboard.press("Escape");
  assert.equal(await p.locator("dialog[open]").count(), 0);
  const m = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await m.goto(url);
  await m.locator(".refine summary").tap();
  await m.getByRole("button", { name: /Games/ }).tap();
  const nextGame = await m.locator("li").nth(1).getAttribute("data-poster");
  await m.locator(".title").first().tap();
  await m.waitForSelector("#viewer img");
  await m.waitForTimeout(650);
  await m.screenshot({ path: "/tmp/tap.jpg" });
  const session = await m.context().newCDPSession(m);
  for (const [type, x] of [
    ["touchStart", 290],
    ["touchMove", 95],
    ["touchEnd", 0],
  ])
    await session.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: x ? [{ x, y: 350 }] : [],
    });
  assert.equal(await m.textContent("#caption"), nextGame);
  await m.locator(".dismiss").tap();
  assert.equal(await m.locator("dialog[open]").count(), 0);
  assert.deepEqual(errors, []);
  console.log("Poster checks passed");
} finally {
  await browser.close();
}
