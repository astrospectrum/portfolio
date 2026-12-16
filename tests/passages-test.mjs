import assert from "node:assert/strict";
import { chromium } from "playwright";
const base = process.env.SITE_URL || "http://127.0.0.1:5174";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
try {
  for (const width of [390, 1280]) {
    const mobile = width === 390;
    const page = await browser.newPage({
      viewport: { width, height: 800 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    page.setDefaultTimeout(7000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      localStorage.setItem("portfolio-sound", "off");
      window.painted = false;
      addEventListener("passage-ready", () => {
        const layer = document.getElementById("passage");
        window.painted = false;
        function sample() {
          if (!layer.isConnected) return;
          const elapsed = performance.now() - Number(layer.dataset.start);
          if (elapsed > 300 && layer.dataset.playing) {
            const pixel = layer
              .getContext("2d")
              .getImageData(layer.width / 2, layer.height / 2, 1, 1);
            if (pixel.data[3] > 100) {
              window.painted = true;
              return;
            }
          }
          requestAnimationFrame(sample);
        }
        sample();
      });
    });
    await page.goto(base + "/uses");
    async function visit(route) {
      await page.evaluate((route) => {
        const link = document.createElement("a");
        link.href = route;
        document.body.append(link);
        link.click();
      }, route);
      await page.waitForURL(base + route, { waitUntil: "commit" });
      await page.waitForLoadState("domcontentloaded");
    }
    async function check() {
      await page.waitForFunction(() => window.painted);
      await page.waitForSelector("#passage", { state: "detached" });
      assert.equal(
        await page.evaluate(() =>
          document.documentElement.classList.contains("arriving"),
        ),
        false,
      );
      console.log(width, new URL(page.url()).pathname, "passed");
    }
    for (const route of mobile
      ? [
          "/projects",
          "/lab",
          "/art",
          "/os",
          "/shelf",
          "/photography",
          "/map",
          "/stats",
          "/archive",
          "/now",
          "/credentials",
          "/contact",
          "/guestbook",
          "/journal",
          "/uses",
          "/",
        ]
      : ["/projects", "/shelf", "/"]) {
      await visit(route);
      await check();
    }
    await page.goBack();
    await page.waitForSelector("#passage", { state: "detached" });
    assert.equal(new URL(page.url()).pathname, mobile ? "/uses" : "/shelf");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await visit("/journal");
    assert.equal(await page.locator("#passage").count(), 0);
    await page.evaluate(() => localStorage.setItem("portfolio-lite", "on"));
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await visit("/projects");
    assert.equal(await page.locator("#passage").count(), 0);
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
