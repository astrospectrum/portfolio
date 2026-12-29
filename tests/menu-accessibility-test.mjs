import { chromium } from "playwright";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(5000);
  await page.addInitScript(() =>
    localStorage.setItem("portfolio-sound", "off"),
  );
  await page.goto(
    (process.env.SITE_URL || "http://127.0.0.1:5174") + "/#light",
  );
  await page.evaluate(() => document.fonts.ready);
  const dialog = page.getByRole("dialog", { name: "Navigation" });
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [740, 360],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height });
    await page.click("#menu");
    await dialog.waitFor();
    await page.waitForTimeout(450);
    assert.deepEqual(await dialog.locator("nav a").allTextContents(), [
      "Home",
      "Projects",
      "Photography",
      "About",
      "Contact",
      "Art",
      "Lab",
      "Shelf",
      "SardorOS",
    ]);
    await page.screenshot({ path: tmpdir() + "/menu-check-" + width + ".png" });
    assert(
      await dialog.evaluate(
        (el) =>
          el.scrollWidth <= el.clientWidth &&
          el.scrollHeight <= el.clientHeight,
      ),
      String(width),
    );
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert(
      await page
        .locator("#menu")
        .evaluate((el) => el === document.activeElement),
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const tree = async () => {
    const { nodes } = await client.send("Accessibility.getFullAXTree");
    return nodes.filter((n) => !n.ignored).map((n) => n.name?.value);
  };
  const client = await page.context().newCDPSession(page);
  await client.send("Accessibility.enable");
  for (const label of [
    "Contact sheet",
    "Captured print",
    "Photo info",
    "Full photograph",
    "Navigation",
  ])
    assert(!(await tree()).includes(label), label);
  await page.focus(".show-sheet");
  await page.keyboard.press("Enter");
  assert((await tree()).includes("Contact sheet"));
  assert(!(await tree()).includes("Show contact sheet"));
  await page.keyboard.press("Escape");
  assert(
    await page
      .locator(".show-sheet")
      .evaluate((el) => el === document.activeElement),
  );
  assert(!(await tree()).includes("Contact sheet"));
  await page.click(".expand-photo");
  assert((await tree()).includes("Photo info"));
  await page.click(".photo-info");
  assert((await tree()).some((n) => n?.includes("View on map")));
  await page.keyboard.press("Escape");
  await page.waitForSelector(".full-photo", { state: "hidden" });
  assert(!(await tree()).includes("Photo info"));
  await page.click(".expand-photo");
  assert(!(await tree()).some((n) => n?.includes("View on map")));
  console.log("Menu and gallery accessibility passed");
} finally {
  await browser.close();
}
