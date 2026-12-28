import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(5500);
    await p.goto((process.env.SITE_URL || "http://127.0.0.1:5174") + "/shelf");
    await p.waitForSelector("li.centered");
    await p.waitForTimeout(850);
    const zoom = p.locator(".zoom-dock button:nth-child(2)");
    if (mobile) {
      const cdp = await p.context().newCDPSession(p);
      async function pinch(type, d) {
        await cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: d
            ? [
                { id: 1, x: 195 - d, y: 400 },
                { id: 2, x: 195 + d, y: 400 },
              ]
            : [],
        });
      }
      await pinch("touchStart", 135);
      for (const distance of [90, 50, 25, 12, 55, 120, 60, 15, 8])
        await pinch("touchMove", distance);
      await pinch("touchEnd", 0);
      assert.equal(await zoom.textContent(), "All");
      await p.waitForSelector("ol.atlas.previews-ready");
      assert.equal(await p.locator("dialog[open]").count(), 0);
      await p.click(".wall-home");
    } else {
      await p.mouse.move(720, 440);
      await p.waitForSelector("li.living");
      await p.keyboard.down("Space");
      await p.waitForSelector(".atlas");
      await p.keyboard.up("Space");
      await p.waitForTimeout(850);
      assert.equal(await zoom.textContent(), "100%");
      await p.keyboard.press("n");
      await p.waitForSelector("body.noir");
      await p.keyboard.press("n");
    }
    await zoom.click();
    await p.waitForTimeout(1250);
    await p.waitForSelector("ol.atlas.previews-ready");
    const covers = await p.locator("ol li.thumbnail").evaluateAll((tiles) =>
      tiles.map((tile) => {
        const style = getComputedStyle(tile);
        return [style.backgroundImage, style.backgroundPosition, style.willChange];
      }),
    );
    assert(covers.length > 0);
    assert(covers.every(([url, , hint]) => url.includes("wall-preview.webp") && hint === "auto"));
    assert.equal(new Set(covers.map(([, position]) => position)).size, covers.length);
    assert.equal(
      await p.locator("ol li:visible").count(),
      await p.locator("ol li").count(),
    );
    const next = p.locator("ol li").nth(1),
      title = await next.getAttribute("data-poster");
    await next.click();
    await p.waitForTimeout(1050);
    assert.equal(
      await p.locator("li.centered").getAttribute("data-poster"),
      title,
    );
    await p.click(".wall-open");
    await p.waitForSelector("#viewer[open]");
    const [file] = await Promise.all([
      p.waitForEvent("download"),
      p.getByText("Save card", { exact: true }).click(),
    ]);
    assert.match(file.suggestedFilename(), /\.png$/);
    await p.click(".dismiss");
    await p.waitForTimeout(550);
    const d = p.locator(".discovery");
    const choose = (text) =>
      d.getByRole("button", { name: text, exact: true }).click();
    const back = () => choose("← Discover");
    await p.click(".discover-trigger");
    for (const section of [
      "Constellation ↗",
      "Double feature",
      "Sardor’s Cut",
      "Hall of Fame",
      "Favorite characters",
      "Taste DNA",
      "Unpopular opinions",
      "Pick a mood",
      "Guess my rating",
      "Blind pick",
      "How to explore",
    ]) {
      await choose(section);
      if (section === "Hall of Fame")
        assert.match(await d.innerText(), /Death Note/);
      if (section === "Blind pick") await choose("Reveal poster");
      if (section === "Guess my rating") await choose("Check score");
      if (section === "Constellation ↗" && (await d.locator(".star").count()))
        await d.locator(".star").first().click();
      assert.ok(
        await d.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        section,
      );
      await back();
    }
    await choose("Roulette");
    await d.locator(".winner h3").waitFor();
    await back();
    await choose("Compare");
    await choose("Compare on the wall");
    if (mobile) {
      await p.tap("li.centered");
      await p.tap("ol li:nth-child(3)");
    } else {
      await p.mouse.move(720, 440);
      await p.mouse.down();
      await p.mouse.move(1000, 440, { steps: 10 });
      await p.mouse.up();
    }
    await d.locator(".pair").waitFor();
    assert.equal(await d.locator(".pair img").count(), 2);
    assert.deepEqual(errors, []);
    console.log("Discovery passed", mobile ? "touch" : "mouse");
    await p.close();
  }
} finally {
  await browser.close();
}
