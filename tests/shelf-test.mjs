import { catalog } from "../src/catalog.ts";
import { collection, watchlist, watching } from "../src/collection.ts";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  await p.goto((process.env.SITE_URL || "http://127.0.0.1:5174") + "/shelf");
  console.log(p.url(), await p.title());
  await p.waitForSelector("#filters button", {
    state: "attached",
    timeout: 4000,
  });
  for (const width of [1366, 390, 320]) {
    await p.setViewportSize({ width, height: 844 });
    await p.waitForTimeout(800);

    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
  }
  const sizes = [
    catalog.length,
    ...Object.values(collection).map((entries) => entries.length),
  ];
  for (const [i, n] of sizes.entries()) {
    await p.click(".refine summary");
    await p.locator("#filters button").nth(i).click();
    assert.equal(await p.locator("li").count(), n);
  }
  await p.fill("input", "WuWa");
  await p.click("li .title");
  assert.equal(await p.textContent("#caption"), "Wuthering Waves");
  await p.keyboard.press("Escape");
  await p.fill("input", "GTA 5");
  assert.equal(await p.locator("li").count(), 1);
  await p.fill("input", "nonsense");
  await p.click("#reset");
  await p.click(".refine summary");
  await p.selectOption(".fields select", "low");
  assert.equal(
    await p.locator("li").first().getAttribute("data-poster"),
    catalog
      .filter((item) => item.rating !== undefined)
      .sort((a, b) => a.rating - b.rating)[0].title,
  );
  await p.fill("input", "K-On");
  assert.match(await p.locator("li").first().textContent(), /Season 1 only/);
  await p.click(".collections summary");
  await p.click(".lists [value=favorites]");
  assert.equal(
    await p.locator("li").count(),
    catalog.filter((t) => t.rating >= 9.7).length,
  );
  await p.click(".collections summary");
  await p.click(".lists [value=masterpiece]");
  assert.equal(await p.locator("li").count(), 1);
  assert.equal(await p.locator("li").getAttribute("data-poster"), "Death Note");
  await p.click(".extras-menu summary");
  await p.click("#pick");
  assert.match(await p.textContent("#caption"), /Death Note/);
  await p.keyboard.press("Escape");
  await p.click(".collections summary");
  await p.click(".lists [value=watching]");
  assert.deepEqual(
    await p
      .locator("li")
      .evaluateAll((rows) => rows.map((row) => row.dataset.poster)),
    catalog.filter((t) => watching.includes(t.title)).map((t) => t.title),
  );
  await p.click(".collections summary");
  await p.click(".lists [value=watchlist]");
  assert.equal(await p.locator("li").count(), watchlist.length);
  await p.click(".refine summary");
  await p.click("#filters [value=Anime]");
  const eligible = await p
    .locator("li")
    .evaluateAll((rows) => rows.map((row) => row.dataset.poster));
  await p.click(".extras-menu summary");
  await p.click("#pick");
  const first = await p.textContent("#caption");
  assert.match(await p.textContent("#subtitle"), /Anime/);
  await p.click("#reroll");
  assert.notEqual(await p.textContent("#caption"), first);
  assert.ok(eligible.includes(first));
  assert.ok(eligible.includes(await p.textContent("#caption")));
  const pick = await p.textContent("#caption");
  await p.click("[data-progress][value=watching]");
  await p.click("#favorite");
  await p.click(".tracker summary");
  await p.fill("textarea", "Watch this weekend");
  await p.keyboard.press("ArrowLeft");
  assert.equal(await p.textContent("#caption"), pick);
  await p.keyboard.press("Escape");
  await p.waitForURL("**/shelf#watchlist");
  await p.reload();
  await p.click(".collections summary");
  await p.click(".lists [value=mine]");
  await p.click("#private-lists [value=watching]");
  assert.equal(await p.locator("li").count(), 1);
  await p.click("li .title");
  assert.equal(await p.textContent("#caption"), pick);
  assert.equal(await p.inputValue("textarea"), "Watch this weekend");
  assert.equal(await p.getAttribute("#favorite", "aria-pressed"), "true");
  await p.click("[data-progress][value=watchlist]");
  await p.keyboard.press("Escape");
  await p.waitForSelector("#empty-list");
  await p.click("#private-lists [value=watchlist]");
  assert.equal(await p.locator("li").count(), 1);
  console.log("Checks passed");
} finally {
  await browser.close();
}
