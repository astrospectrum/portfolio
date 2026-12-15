import assert from "node:assert/strict";
import { chromium } from "playwright";
import { tmpdir } from "node:os";
import { join } from "node:path";
const base = process.env.SITE_URL || "http://127.0.0.1:5174";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(6500);
  await p.route("**/*", (r) =>
    r.request().url().startsWith(base) ? r.continue() : r.abort(),
  );
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e);
  });
  for (const path of [
    "uses",
    "photography",
    "contact",
    "journal",
    "archive",
    "guestbook",
    "projects",
    "stats",
    "shelf/wuthering-waves",
    "missing-route",
  ]) {
    const r = await p.goto(base + "/" + path);
    console.log(path, r.status());
    assert.equal(r.status(), path === "missing-route" ? 404 : 200);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(130);
    await p.screenshot({
      path: join(tmpdir(), "page-" + path.split("/")[0] + ".jpg"),
    });
    for (const width of [320, 390, 1280]) {
      await p.setViewportSize({ width, height: 844 });
      assert.equal(
        await p.evaluate(() => document.body.scrollWidth),
        width,
        path,
      );
    }
    await p.setViewportSize({ width: 390, height: 844 });
    if (path === "photography") {
      await p.locator(".proof-tile").first().click();
      await p.keyboard.press("ArrowRight");
      assert.equal(await p.textContent("#print-name"), "In Bloom");
      await p.keyboard.press("Escape");
    }
    if (path === "projects") {
      for (const b of await p.locator(".preview-action").all()) {
        await b.click();
        await p
          .frameLocator("#demo iframe")
          .locator("main, #stage")
          .first()
          .waitFor({ state: "attached" });
        await p.click("#demo button");
      }
    }
    if (path === "guestbook") await p.waitForSelector("#sign button:enabled");
    if (path === "shelf/wuthering-waves") {
      assert.match(await p.title(), /Wuthering Waves/);
      assert.equal(await p.textContent("#caption"), "Wuthering Waves");
      assert.match(
        await p.getAttribute('meta[property="og:image"]', "content"),
        /wuthering-waves.jpg/,
      );
      await p.keyboard.press("Escape");
    }
  }
  await p.goto(base + "/");
  await p.keyboard.press("/");
  assert.equal(await p.inputValue("#site-search input"), "");
  await p.keyboard.type("admin");
  await p.keyboard.press("Enter");
  await p.waitForURL(base + "/admin");
  await p.goto(base + "/guestbook");
  await p.focus("#sign textarea");
  await p.keyboard.press("/");
  assert.equal(await p.inputValue("#sign textarea"), "/");
  assert.equal(await p.locator("#site-search[open]").count(), 0);
  await p.goto(base + "/uses");
  await p.keyboard.press("Control+k");
  await p.fill("#site-search input", "death note");
  await p.waitForSelector("#site-search section a");
  await p.keyboard.press("Enter");
  await p.waitForSelector("#viewer[open]");
  assert.equal(await p.textContent("#caption"), "Death Note");
  await p.selectOption("#my-rating", "9");
  await p.keyboard.press("Escape");
  await p.click(".stats-link");
  await p.waitForSelector("#taste h2");
  assert.match(await p.innerText("#taste"), /89% match/);
  await p.click("[data-search]");
  await p.click("#site-search footer button");
  await p.goto(base + "/uses");
  await p.click("[data-search]");
  assert.equal(await p.innerText("#site-search footer button"), "Sound on");
  assert.deepEqual(errors, []);
  console.log("New page checks passed");
} finally {
  await browser.close();
}
