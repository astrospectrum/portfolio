import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    hasTouch: true,
    viewport: { width: 1200, height: 760 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  p.on("console", (m) => {
    if (["warning", "error"].includes(m.type()))
      console.log(m.text().slice(0, 360));
  });
  p.setDefaultTimeout(9000);
  const url = (process.env.SITE_URL || "http://127.0.0.1:5174") + "/art";
  // A slower GPU can request the fallback during the previous crossfade.
  // Intercept before scrolling so the still stays pending until we pause.
  let release, requestedStill;
  const blocked = new Promise((resolve) => (release = resolve));
  const requested = new Promise((resolve) => (requestedStill = resolve));
  await p.route("**/art/mist.webp", async (route) => {
    requestedStill();
    await blocked;
    await route.continue();
  });
  await p.goto(url);
  await p.waitForSelector("#wall canvas:visible");
  assert.equal(await p.locator("main section").count(), 5);
  const shot = async (name) => {
    await p.waitForTimeout(400);
    await p.screenshot({ path: "/tmp/gallery" + name + ".png" });
  };
  await shot("desktop");
  await p.mouse.wheel(0, 440);
  await p.waitForFunction(() => scrollY > 0);
  await p.evaluate(() => scrollTo(0, innerHeight * 1.12));
  await shot("transition");
  await p.click("nav button:nth-child(2)");
  await p.waitForSelector("nav button:nth-child(2)[aria-current]");
  await p.click("#about");
  await p.keyboard.press("Escape");
  await p.keyboard.press("ArrowDown");
  await p.waitForSelector("nav button:nth-child(3)[aria-current]");
  await p.waitForTimeout(800);
  await p.setViewportSize({ width: 390, height: 844 });
  for (const [i, id] of ["night", "pass", "lake", "city", "mist"].entries()) {
    await p.evaluate(
      (id) =>
        document.getElementById(id).scrollIntoView({ behavior: "instant" }),
      id,
    );
    await p.waitForSelector(
      "nav button:nth-child(" + (i + 1) + ")[aria-current]",
    );
    await shot(i);
    const painted = await p.screenshot();
    await p.waitForTimeout(350);
    assert(!painted.equals(await p.screenshot()), "No motion in " + id);
  }
  await p.tap("#next");
  await p.waitForFunction(
    () => document.querySelector("#next").dataset.end === "true",
  );
  await shot("arrival");
  await p.tap("#motion");
  await Promise.race([
    requested,
    new Promise((_, reject) =>
      setTimeout(
        () => reject(Error("Missing final still request")),
        9000,
      ).unref(),
    ),
  ]);
  assert(await p.isVisible("#wall canvas"));
  release();
  await p.waitForSelector("#wall img:visible");
  await p.tap("#motion");
  await p.waitForSelector("#wall canvas:visible");
  await p.tap("#expand");
  await p.waitForSelector("#print[open]");
  await p.keyboard.press("Escape");
  await p.tap("#motion");
  await p.waitForSelector("#wall canvas", { state: "hidden" });
  await p.tap("#motion");
  await p.waitForSelector("#wall canvas");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.setViewportSize({ width: 320, height: 568 });
  await p.goto(url + "#night");
  await p.waitForSelector("#wall canvas", { state: "hidden" });
  await shot("small");
  const session = await p.context().newCDPSession(p);
  for (const [type, y] of [
    ["touchStart", 450],
    ["touchMove", 200],
    ["touchEnd", 0],
  ])
    await session.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: y ? [{ x: 150, y }] : [],
    });
  await p.waitForFunction(() => scrollY > 0);
  assert.deepEqual(errors, []);
  console.log("Art passed");
} finally {
  await browser.close();
}
