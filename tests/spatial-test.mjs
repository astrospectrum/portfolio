import { chromium } from "playwright";
import { join } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  }),
  base = process.env.SITE_URL || "http://127.0.0.1:4632";
try {
  for (const width of [1280, 390]) {
    const p = await b.newPage({
      viewport: { width, height: 810 },
      isMobile: width === 390,
      hasTouch: width === 390,
    });
    p.setDefaultTimeout(8500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.text().includes("static hero fallback")) errors.push(m.text());
    });
    await p.addInitScript(() => {
      localStorage.setItem("portfolio-sound", "off");
      localStorage.setItem("day-lighting", "day");
      localStorage.setItem("sky-choice", "Clear");
    });
    await p.route("**/api/content?kind=*", (r) => r.fulfill({ json: [] }));
    await p.route("**/api/guestbook*", (r) =>
      r.fulfill({
        json: Array.from({ length: 11 }, (_, i) => ({
          name: "Reader " + i,
          id: "aaa-" + i,
          message: "hello " + i,
          date: "2026-05-06",
          reply: "Thanks!",
        })),
      }),
    );
    const go = (path) => p.goto(base + path, { waitUntil: "domcontentloaded" });
    const shot = async (name) => {
      await p.waitForTimeout(450);
      await p.screenshot({
        path: join(tmpdir(), "archive-" + name + width + ".jpg"),
      });
    };
    const click = (s) => p.locator(s).first().click();
    const press = (label) =>
      p.getByRole("button", { name: label, exact: true }).first().click();
    await go("/");
    await p.waitForSelector("#cinema");
    if (width > 900) await p.waitForSelector("body.ridge-type");
    await click("#menu");
    if (width > 900) {await p.hover(".menu-primary a[href='/projects']"); await p.waitForSelector(".portal-preview iframe.visible");}
    await shot("menu");
    await p.keyboard.press("Escape");
    await p.waitForSelector("#navigation", { state: "hidden" });
    assert.equal(await p.locator("#about + #explore").count(), 1);
    await p.evaluate(() =>
      document
        .getElementById("explore")
        .scrollIntoView({ behavior: "instant" }),
    );
    await shot("explore");
    await go("/photography/rooms");
    await shot("rooms");
    await click(".rooms button");
    await press("Next room");
    await p.waitForSelector(".museum[data-wing='1']");
    await p.keyboard.press("Escape");
    await go("/photography#table=");
    await p.waitForSelector(".table-print");
    await shot("table");
    await click(".table-print");
    await press("Loupe");
    await p.waitForSelector(".story-picture i");
    await press("Next story →");
    await p.keyboard.press("Escape");
    await p.keyboard.press("Escape");
    await go("/observatory");
    await press("Telescope ×3");
    await press("Full sky");
    await shot("scope");
    await go("/time-machine");
    assert.equal(new URL(p.url()).pathname,"/projects");
    await go("/playground");
    await press("Gravity");
    await p.waitForSelector("#installation canvas");
    await go("/behind");
    await p.frameLocator("#installation iframe").locator("#cinema").waitFor();
    await press("UV grid");
    await shot("behind");
    await go("/guestbook");
    await p.fill(".star-tools input", "reader 4");
    await press("Find");
    assert.match(await p.innerText(".visitor-sky article"), /hello 4/);
    await go("/shelf");
    await click(".discover-trigger");
    await press("Top nine");
    for (let i = 0; i < 9; i++)
      await p.locator(".discovery-card").nth(i).click();
    const download = p.waitForEvent("download");
    await press("Download top nine ↓");
    await download;
    await press("← Discover");
    await press("Collections");
    await p.waitForSelector(".discovery-card");
    await press("← Discover");
    await press("Screening rooms");
    await press("Cinema");
    await p.waitForSelector("body[data-room=Cinema]");
    assert.deepEqual(errors, []);
    console.log("Spatial checks passed", width);
    await p.close();
  }
} finally {
  await b.close();
}
