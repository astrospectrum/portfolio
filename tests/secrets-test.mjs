import { chromium } from "playwright";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const base = process.env.SITE_URL || "http://127.0.0.1:5174";
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(9000);
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e);
  });
  await p.route("**/*", (r) =>
    r.request().url().startsWith(base) ? r.continue() : r.abort(),
  );
  await p.goto(base + "/guestbook");
  await p.focus("textarea");
  await p.keyboard.type("matrix wuwa sardor sudo ryuk");
  assert.equal(await p.locator("#secret-dialog").count(), 0);
  await p.goto(base + "/");
  for (const name of ["ryuk", "matrix", "wuwa", "sardor", "sudo"]) {
    await p.keyboard.type(name);
    await p.waitForSelector('[data-secret="' + name + '"][open]');
    if (name === "ryuk") {
      await p.waitForFunction(
        () =>
          document.querySelector('[data-secret="ryuk"] canvas')?.width ===
          innerWidth,
      );
      const loaded = await p.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .some((e) => e.name.includes("ryuk") && e.name.endsWith(".png")),
      );
      assert.ok(loaded);
    }
    if (name === "sudo") {
      const run = async (c) => {
        await p.fill("#prompt", c);
        await p.keyboard.press("Enter");
      };
      await run("/help");
      assert.match(await p.innerText(".scrollback"), /secrets/);
      await run("/secrets");
      assert.equal(await p.locator(".archive .record").count(), 20);
      await run("/reveal");
      const guide = await p.locator(".scrollback > :last-child").textContent();
      for (const key of [
        "cinema",
        "midnight",
        "goldenhour",
        "35mm",
        "gravity",
        "orbit",
        "B",
      ])
        assert.ok(guide.includes(key + " "), key);
      await run("whoami");
      assert.match(await p.innerText(".scrollback"), /Tashkent/);
      await p.keyboard.press("ArrowUp");
      assert.equal(await p.inputValue("#prompt"), "whoami");
      await run("pick");
      await p.waitForSelector(".scrollback a");
      await run("clear");
      assert.equal(await p.innerText(".scrollback"), "");
      await run("exit");
    } else await p.keyboard.press("Escape");
    await p.waitForSelector("#secret-dialog", { state: "detached" });
  }
  const konami = async () => {
    for (const k of [
      "ArrowUp",
      "ArrowUp",
      "ArrowDown",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "ArrowLeft",
      "ArrowRight",
      "b",
      "a",
    ])
      await p.keyboard.press(k);
  };
  await p.keyboard.press("/");
  await p.fill("#site-search input", "/sudo");
  await p.keyboard.press("Enter");
  await p.waitForSelector("#prompt");
  await p.keyboard.press("Escape");
  await p.goto(base + "/lab");
  assert.equal(await p.locator("#choices button").count(), 8);
  await konami();
  await p.waitForSelector(".unlocked #stage");
  assert.equal(await p.innerText("h1"), "Silk Current");
  assert.equal(await p.locator("#choices button").count(), 9);
  assert.ok(!(await p.locator("body.stills").count()));
  await p.click("#mode");
  assert.equal(await p.getAttribute("#mode", "aria-pressed"), "true");
  await p.click("#tune");
  assert.equal(await p.locator("#params input").count(), 3);
  await p.keyboard.press("Escape");
  await p.reload();
  await p.waitForSelector(".unlocked #stage");
  for (const width of [320, 390, 768, 1280]) {
    await p.setViewportSize({ width, height: width === 320 ? 568 : 810 });
    await p.waitForTimeout(450);
    await p.screenshot({ path: join(tmpdir(), "silk-" + width + ".jpg") });
    const r = await p.locator(".rail button").last().boundingBox();
    const f = await p.locator("#focus").boundingBox();
    assert(r.x >= 0 && r.x + r.width <= width);
    if (f) assert(r.x + r.width <= f.x + 1, "rail overlap at " + width);
  }
  await p.keyboard.press("1");
  await p.keyboard.press("9");
  assert.equal(await p.innerText("h1"), "Silk Current");
  await p.goto(base + "/uses");
  await konami();
  await p.waitForURL("**/lab#silk-current");
  assert.deepEqual(errors, []);
  console.log("Six secret interactions passed");
} finally {
  await b.close();
}
