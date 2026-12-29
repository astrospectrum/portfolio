import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const base = process.env.SITE_URL || "http://127.0.0.1:5174";
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(base + "/shelf");
    await p.waitForSelector("li.centered");
    await p.waitForTimeout(700);
    const title = () => p.locator("li.centered").getAttribute("data-poster");
    const sequence = () =>
      p
        .locator("ol li[data-poster]")
        .evaluateAll((rows) => rows.map((row) => row.dataset.poster));
    const coverWidth = () =>
      p
        .locator("li.centered")
        .evaluate((el) => el.getBoundingClientRect().width);
    const restingWidth = await coverWidth();
    const checkFocus = async () => {
      const ratio = (await coverWidth()) / restingWidth;
      assert(ratio > 1.04 && ratio < 1.09, "focus ratio: " + ratio);
      const shade = await p.evaluate(() => {
        const color = (selector) =>
          getComputedStyle(document.querySelector(selector)).backgroundColor;
        return [
          color("li.centered .title"),
          color("li:not([hidden]):not(.centered) .title"),
        ];
      });
      assert.notEqual(shade[0], shade[1]);
    };
    const first = await sequence();
    assert(!first.some((name) => name.startsWith("Black Mirror:")));
    if (!mobile) {
      const neighbor = await p.evaluate(
        () =>
          document.elementFromPoint(1000, 440)?.closest("li")?.dataset.poster,
      );
      assert(neighbor && neighbor !== first[0]);
      await p.mouse.move(1000, 440);
      await p.waitForTimeout(750);
      assert.equal(await title(), first[0]);
      assert.equal(await coverWidth(), restingWidth);
      await p.mouse.move(1002, 440);
      await p.waitForTimeout(950);
      assert.equal(await title(), neighbor);
      await checkFocus();
      assert.equal(await p.isVisible("#viewer"), false);
      await p.click(".wall-home");
      await p.waitForTimeout(700);
    }
    await p.click("#shelf-theme");
    assert.equal(await p.getAttribute("body", "data-theme"), "light");
    assert.deepEqual(await sequence(), first);
    await p.click(".extras-menu summary");
    await p.click("#swap-shelf");
    await p.waitForSelector('ol[data-view="grid"]');
    assert.equal(await p.inputValue(".fields select"), "high");
    await p.click("#shelf-theme");
    await p.reload();
    await p.waitForSelector(".tile-art");
    assert.equal(await p.getAttribute("body", "data-theme"), "dark");
    await p.click(".extras-menu summary");
    await p.click("#swap-shelf");
    await p.waitForSelector("li.centered");
    assert.equal(await p.getAttribute("body", "data-theme"), "light");
    await p.click("#shelf-theme");
    await p.waitForTimeout(700);
    const second = await sequence();
    assert.notDeepEqual(second, first);
    assert.deepEqual([...second].sort(), [...first].sort());
    const initial = second[0];
    await p.click(".wall-home");
    await p.waitForTimeout(800);
    if (!mobile) {
      await p.mouse.move(720, 440);
      await p.mouse.wheel(0, 100);
      await p.waitForTimeout(750);
      assert.equal(await title(), initial);
      assert.notEqual(
        await p.textContent(".zoom-dock button:nth-child(2)"),
        "100%",
      );
      await p.keyboard.press("0");
      await p.locator(".wall-map").hover();
      await p.waitForTimeout(400);
      await p.locator(".wall-map").click();
      await p.waitForTimeout(750);
      assert.equal(await title(), initial);
      await p.locator(".wall-map").press("End");
      await p.waitForTimeout(750);
      assert.equal(await title(), second.at(-1));
      await p.locator(".wall-map").press("Home");
      await p.waitForTimeout(750);
    }
    const cdp = await p.context().newCDPSession(p);
    async function drag(x, y) {
      const a = mobile ? 195 : 720,
        b = mobile ? 410 : 440;
      if (mobile) {
        const touch = (type, x, y) =>
          cdp.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: type === "touchEnd" ? [] : [{ x, y }],
          });
        await touch("touchStart", a, b);
        for (let i = 1; i <= 12; i++)
          await touch("touchMove", a + (x * i) / 12, b + (y * i) / 12);
        await p.waitForTimeout(105);
        await touch("touchEnd");
      } else {
        await p.mouse.move(a, b);
        await p.mouse.down();
        await p.mouse.move(a + x, b + y, { steps: 16 });
        await p.waitForTimeout(105);
        await p.mouse.up();
      }
      await p.waitForTimeout(1900);
      assert.equal(await p.locator("dialog[open]").count(), 0);
      const error = await p.locator("li.centered").evaluate((el) => {
        const r = el.getBoundingClientRect();
        return Math.hypot(
          r.x + r.width / 2 - innerWidth / 2,
          r.y + r.height / 2 - innerHeight * 0.49,
        );
      });
      assert(error < 1, "center drift: " + error);
      await checkFocus();
    }
    await drag(mobile ? -155 : -355, 0);
    const next = await title();
    assert.notEqual(next, initial);
    await drag(0, -290);
    assert.notEqual(await title(), next);
    const current = await title();
    if (mobile) await p.touchscreen.tap(195, 410);
    else await p.mouse.click(720, 440);
    await p.waitForSelector("#viewer[open]");
    assert.equal(await p.textContent("#caption"), current);
    await p.keyboard.press("Escape");
    await p.waitForTimeout(550);
    await p.click(".wall-home");
    await p.waitForTimeout(800);
    assert.equal(await title(), initial);
    await p.keyboard.press("ArrowRight");
    await p.waitForTimeout(650);
    assert.notEqual(await title(), initial);
    await p.fill("input[type=search]", "Wuthering");
    await p.waitForSelector("li.centered");
    assert.equal(await title(), "Wuthering Waves");
    await p.click(".wall-open");
    await p.waitForSelector("#viewer[open]");
    await p.keyboard.press("Escape");
    await p.click(".picks-jump");
    await p.waitForSelector(".highlights[open]");
    await p.keyboard.press("Escape");
    await p.click(".views [value=grid]");
    await p.waitForSelector(".tile-art");
    await p.click(".views [value=wall]");
    await p.waitForSelector("li.centered");
    assert.deepEqual(errors, []);
    console.log(mobile ? "Touch passed" : "Mouse passed");
    await p.close();
  }
} finally {
  await browser.close();
}
