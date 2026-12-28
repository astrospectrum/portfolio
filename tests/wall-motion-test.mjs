import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.SITE_URL || "http://127.0.0.1:5174";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const mobile of [false, true]) {
    const width = mobile ? 390 : 1440,
      height = mobile ? 844 : 900;
    const p = await browser.newPage({
      viewport: { width, height },
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: "no-preference",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(base + "/shelf");
    await p.waitForSelector("ol.previews-ready li.centered");
    await p.waitForTimeout(850);
    const cdp = await p.context().newCDPSession(p);
    const touch = (type, ...points) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: points.map(([x, y], i) => ({ x, y, id: i + 1 })),
      });
    const center = (node) =>
      node.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return [rect.x + rect.width / 2, rect.y + rect.height / 2];
      });
    // Start on a neighboring cover and cross the overview/3D boundary.
    const minus = p.getByRole("button", { name: "Zoom out" });
    await minus.click();
    await minus.click();
    await p.waitForTimeout(750);
    const tile = p.locator("ol li").nth(1);
    const [x, y] = await center(tile);
    if (mobile) {
      await touch("touchStart", [x - 34, y], [x + 34, y]);
      for (let d = 40; d <= 70; d += 5)
        await touch("touchMove", [x - d - 12, y - 22], [x + d - 12, y - 22]);
      await touch("touchEnd");
    } else {
      await p.mouse.move(x, y);
      await p.mouse.wheel(0, -166);
      await p.mouse.wheel(0, -124);
    }
    await p.waitForTimeout(800);
    const [a, b] = await center(tile);
    const drift = Math.hypot(
      a - x + (mobile ? 12 : 0),
      b - y + (mobile ? 22 : 0),
    );
    console.log(mobile ? "pinch" : "wheel", { drift });
    assert(drift < 8);
    assert.equal(await p.locator("ol.atlas").count(), 0);
    assert.equal(await p.locator("dialog[open]").count(), 0);
    if (mobile) {
      // CDP touchEnd releases every contact. Deliver a single pointerup
      // to exercise the handoff while the first contact is still captured.
      await p.evaluate(() => {
        const list = document.querySelector("ol");
        list.addEventListener("pointerdown", (event) => {
          if (!event.isPrimary) list.dataset.second = event.pointerId;
        });
      });
      await touch("touchStart", [135, 400], [255, 400]);
      await touch("touchMove", [125, 400], [265, 400]);
      await p.locator("ol").evaluate((list) => {
        list.dispatchEvent(
          new PointerEvent("pointerup", {
            pointerId: Number(list.dataset.second),
            pointerType: "touch",
            bubbles: true,
          }),
        );
      });
      await p.waitForTimeout(100);
      const [before] = await center(tile);
      await touch("touchMove", [80, 400], [265, 400]);
      await p.waitForTimeout(150);
      await touch("touchEnd");
      const [after] = await center(tile);
      assert(before - after > 25);
      assert.equal(await p.locator("dialog[open]").count(), 0);
    }
    await p.click(".wall-home");
    await p.waitForTimeout(900);
    const first = p.locator("ol li").first();
    const cx = width / 2,
      cy = height * 0.49;
    // Timestamp the flick explicitly so a busy test runner cannot turn
    // the gap between the last move and release into a deliberate hold.
    const origin = Date.now() / 1000;
    for (let i = 0; i <= 7; i++) {
      const timestamp = origin + i * 0.016;
      const x = cx - Math.min(i, 6) * 9;
      if (mobile) {
        await cdp.send("Input.dispatchTouchEvent", {
          timestamp,
          type: i === 0 ? "touchStart" : i === 7 ? "touchEnd" : "touchMove",
          touchPoints: i === 7 ? [] : [{ x, y: cy, id: 1 }],
        });
      } else {
        await cdp.send("Input.dispatchMouseEvent", {
          timestamp,
          type:
            i === 0 ? "mousePressed" : i === 7 ? "mouseReleased" : "mouseMoved",
          x,
          y: cy,
          button: "left",
          buttons: i === 7 ? 0 : 1,
        });
      }
    }
    const [start] = await center(first);
    await p.waitForTimeout(160);
    const [mid] = await center(first);
    await p.waitForTimeout(160);
    const [end] = await center(first);
    console.log("glide", start - mid, mid - end);
    assert(start - mid > 2 && mid - end > 0 && start - mid > mid - end);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
