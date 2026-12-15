import { tmpdir } from "node:os";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    const p = await b.newPage({
      viewport: { width, height },
      isMobile: width < 900,
      hasTouch: width < 900,
    });
    p.setDefaultTimeout(4000);
    const errors = [];
    p.on("pageerror", (e) => {
      console.log(e);
      errors.push(e);
    });
    p.on("response", (r) => {
      if (r.status() > 399) errors.push([r.status(), r.url()]);
    });
    await p.goto((process.env.SITE_URL || "http://localhost:5174") + "/os", {
      waitUntil: "networkidle",
    });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(1100);
    const shot = (name) =>
      p.screenshot({ path: tmpdir() + "/os" + width + name + ".png" });
    await shot("");
    const dock = (id) => p.locator('#dock [data-open="' + id + '"]');
    if (width === 1440) {
      const drag = async (selector, dx, dy) => {
        const rect = await p.locator(selector).boundingBox();
        await p.mouse.move(rect.x + 20, rect.y + 20);
        await p.mouse.down();
        await p.mouse.move(rect.x + 20 + dx, rect.y + 20 + dy, { steps: 5 });
        await p.mouse.up();
        await p.waitForTimeout(400);
        return (await p.locator(selector).boundingBox()).x - rect.x;
      };
      assert((await drag("#icons [data-open=files]", 205, 0)) > 140);
      assert.equal(await p.locator(".window").count(), 0);
      await p.click("[data-menu=view]");
      await p.click("[data-action=arrange]");
      await dock("terminal").click();
      await p.waitForTimeout(480);
      assert((await drag(".title", 100, 50)) > 95);
      await p.click("[data-action=maximize]");
      assert(await p.isVisible(".window.max"));
      await p.click("[data-action=maximize]");
      await p.click("[data-action=minimize]");
      await p.waitForSelector(".terminal", { state: "hidden" });
    }
    if (width === 390) await dock("terminal").tap();
    else await dock("terminal").click();
    await p.waitForTimeout(500);
    const cmd = async (line) => {
      await p.fill("#cmd", line);
      await p.press("#cmd", "Enter");
    };
    await cmd("ls -a");
    await cmd("aurora");
    assert.equal(await p.locator("body.aurora").count(), 1);
    await cmd("aurora");
    await cmd("cat .signal");
    await shot("term");
    assert.match(await p.innerText(".terminal"), /ribbon/);
    await cmd("open photos 2");
    await p.waitForTimeout(500);
    await shot("photo");
    await p.click(".apply");
    await p.click("[data-menu=system]");
    await p.click("[data-action=desktop]");
    await dock("music").click();
    await p.click("[aria-label=Play]");
    await p.waitForTimeout(500);
    await shot("music");
    assert(await p.isVisible("#playing"));
    await p.click(".front [data-action=close]");
    await p.waitForTimeout(350);
    assert(!(await p.isVisible("#playing")));
    if (width === 390 || width === 1440) {
      const launch = async (id) => {
        await p.click("#bar [data-menu=apps]");
        await p.click('#popup [data-open="' + id + '"]');
      };
      await launch("notes");
      await p.fill("textarea", "Take the road to Chimgan.");
      await launch("trash");
      await p.click(".restore");
      await p.waitForSelector('.music h2:text("Rooftop Demo")');
      await p.click("[data-menu=system]");
      await p.click("[data-action=desktop]");
      await p.locator(".clock").click({ clickCount: 3 });
      assert.equal(
        await p.evaluate(() => localStorage.getItem("sardor-os:secrets")),
        "0,1,2",
      );
      await p.reload({ waitUntil: "networkidle" });
      await launch("notes");
      assert.equal(await p.inputValue("textarea"), "Take the road to Chimgan.");
      assert.match(
        await p.locator(".sky img").evaluate((i) => i.currentSrc),
        /bloom/,
      );
      await launch("shelf");
      await p.fill(".shelf input", "death note");
      assert.equal(await p.locator(".covers a").count(), 1);
      await launch("settings");
      await p.click('[data-wall="0"]');
      await p.waitForFunction(() =>
        document.querySelector(".sky img").currentSrc.includes("/os/dusk"),
      );
    }
    assert.deepEqual(errors, []);
    console.log("passed", width);
    await p.close();
  }
} finally {
  await b.close();
}
