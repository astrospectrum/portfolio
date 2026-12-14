import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  await p.goto("http://127.0.0.1:5174/shelf");
  console.log(p.url(), await p.title());
  await p.waitForSelector("#filters button", { timeout: 4000 });
  for (const width of [1366, 390, 320]) {
    await p.setViewportSize({ width, height: 844 });
    await p.waitForTimeout(800);
    await p.screenshot({ path: "/tmp/shelf" + width + ".png" });
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
  }
  for (const [i, n] of [113, 40, 32, 34, 7].entries()) {
    await p.locator("#filters button").nth(i).click();
    assert.equal(await p.locator("li").count(), n);
  }
  await p.fill("input", "GTA 5");
  assert.equal(await p.locator("li").count(), 1);
  await p.fill("input", "nonsense");
  await p.click("#reset");
  await p.selectOption("select", "low");
  assert.match(await p.locator("li").first().textContent(), /Quintessential/);
  await p.fill("input", "K-On");
  assert.match(await p.locator("li").first().textContent(), /Season 1 only/);
  console.log("Checks passed");
} finally {
  await browser.close();
}
