import { tmpdir } from "node:os";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chrome",
  args: [
    "--enable-unsafe-swiftshader",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const page = await b.newPage({ viewport: { width: 1200, height: 780 } });
  const errors = [];
  page.on("pageerror", (e) => {
    console.log(e);
    errors.push(e);
  });
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type()))
      console.log(m.text().slice(0, 800));
  });
  await page.addInitScript(() => {
    const open = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = async (options) => {
      const media = await open(options);
      window.testTrack = media.getVideoTracks()[0];
      return media;
    };
  });
  await page.goto((process.env.SITE_URL || "http://127.0.0.1:5174") + "/lab");
  await page.waitForSelector("#opening", { state: "hidden" });
  await page.waitForTimeout(1600);
  console.log(await page.title(), await page.locator("#message").innerText());
  await page.screenshot({ path: tmpdir()+"/lab0.png" });
  assert.equal(await page.locator("#message").innerText(), "");
  await page.click("#run");
  for (let i = 1; i < 8; i++) {
    await page.locator(".rail button").nth(i).click();
    await page.waitForTimeout(1700);
    await page.screenshot({ path: tmpdir()+"/lab" + i + ".png" });
    console.log(i, await page.title());
  }
  await page.click("#camera");
  await page.waitForFunction(
    () => document.querySelector("#camera").textContent === "Stop camera",
    null,
    { timeout: 8000 },
  );
  await page.screenshot({ path: tmpdir()+"/labcamera.png" });
  console.log(await page.locator("#camera").textContent());
  await page.click("#index");
  await page.waitForTimeout(700);
  await page.screenshot({ path: tmpdir()+"/labindex.png" });
  await page.locator("#choices button").first().click();
  assert.equal(await page.evaluate(() => window.testTrack.readyState), "ended");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1400);
  await page.screenshot({ path: tmpdir()+"/labmobile.png" });
  await page.click("#tune");
  await page.waitForTimeout(500);
  await page.screenshot({ path: tmpdir()+"/labpanel.png" });
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
