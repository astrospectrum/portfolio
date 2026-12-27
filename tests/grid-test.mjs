import { catalog } from "../src/catalog.ts";
import { tmpdir } from "node:os";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  await p.goto((process.env.SITE_URL ?? "http://127.0.0.1:5174") + "/shelf");
  async function toggle(view) {
    await p.click(".views [value=" + view + "]");
    await p.waitForSelector("ol[data-view=" + view + "]");
    await p.waitForTimeout(1000);
  }
  await p.waitForSelector("ol[data-view=wall] .centered");
  await toggle("grid");
  assert.equal(await p.locator("ol").getAttribute("data-view"), "grid");
  assert.equal(await p.locator(".tile-art img").count(), catalog.length);
  for (const width of [1366, 1024, 390, 320]) {
    await p.setViewportSize({ width, height: 844 });
    await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
    await p.screenshot({ path: tmpdir() + "/grid" + width + ".png" });
  }
  await p.reload();
  await p.waitForSelector("ol[data-view=grid]");
  await p.evaluate(() => window.scrollTo({ top: 3300, behavior: "instant" }));
  await p.waitForTimeout(400);
  const anchor = () =>
    p.evaluate(
      () =>
        Array.from(document.querySelectorAll("li")).find(
          (r) =>
            r.getBoundingClientRect().bottom >
            document.querySelector(".tools").getBoundingClientRect().bottom + 8,
        )?.dataset.poster,
    );
  console.log(await anchor());
  await toggle("list");
  console.log(await anchor());
  await p.click(".refine summary");
  await p.locator("#filters button").last().click();
  console.log("games first", await p.locator("li").first().boundingBox());
  await p.fill("input", "GTA");
  await toggle("grid");
  assert.equal(await p.locator("li").count(), 1);
  await p.locator(".tile-art").click();
  assert.equal(await p.textContent("#caption"), "Grand Theft Auto V");
  await p.keyboard.press("Escape");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
