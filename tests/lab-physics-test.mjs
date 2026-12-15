import assert from "node:assert/strict";
import { chromium } from "playwright";
import { fluid, orbits } from "../src/lab/physics.ts";

for (let i = 0; i < 8; i++) {
  const at = (t) => orbits(t).slice(i * 4, i * 4 + 4);
  const area = (t) => {
    const [x, y, a, e] = at(t),
      [X, Y] = at(t + 0.01);
    assert(
      Math.abs(((x + a * e) / a) ** 2 + (y * y) / (a * a * (1 - e * e)) - 1) <
        0.00001,
    );
    return x * Y - y * X;
  };
  assert(Math.abs(area(1) / area(4) - 1) < 0.002);
}
for (const aspect of [0.46, 1.7]) {
  const sim = fluid(aspect);
  const push = (t, down = false) =>
    sim.step(1 / 60, t, [0.5, 0.5], [0.04, 0.02], down, 0.4, 0);
  const energy = (p) =>
    p.reduce((n, b, i) => n + (i % 4 < 2 ? (b - 128) ** 2 : 0), 0);
  assert.equal(energy(push(0)), 0);
  const start = energy(push(0.016, true));
  assert(start > 0);
  assert(energy(push(0.032)) > 0);
  for (let i = 0; i < 160; i++) push(i / 60);
  assert(energy(push(3)) < start * 0.2);
}
console.log("Orbit and fluid checks passed");
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (/GL_INVALID|GL_ERROR|WebGL: INVALID/.test(m.text()))
      errors.push(m.text());
  });
  p.setDefaultTimeout(8500);
  await p.goto(
    (process.env.SITE_URL || "http://127.0.0.1:5174") + "/lab#event-horizon",
  );
  const frame = () =>
    p.evaluate(() => document.querySelector("#stage").toDataURL().slice(-9000));
  for (let i = 0; i < 6; i++) {
    await p.locator(".rail button").nth(i).tap();
    await p.tap("#mode");
    assert.equal(await p.getAttribute("#mode", "aria-pressed"), "true");
    await p.tap("#tune");
    await p.tap("#step");
    await p.waitForTimeout(260);
    assert.equal(await p.getAttribute("#run", "aria-label"), "Play");
    await p.tap("#panel .dialog-top button");
    await p.screenshot({ path: "/tmp/alt" + i + ".png" });
  }
  await p.tap("#tune");
  await p.tap('[data-rate="0.5"]');
  assert.equal(await p.getAttribute("#run", "aria-label"), "Pause");
  await p.tap("#panel .dialog-top button");
  await p.mouse.move(150, 350);
  await p.mouse.down();
  await p.mouse.move(255, 390, { steps: 8 });
  await p.mouse.up();
  const initial = await frame();
  await p.waitForTimeout(600);
  assert.notEqual(initial, await frame());
  await p.tap("#run");
  await p.locator(".rail button").nth(6).tap();
  const [x, y] = orbits(0).slice(16);
  const tilt = 0.58;
  await p.touchscreen.tap(
    195 + 273 * (x * Math.cos(0.16) + y * tilt * Math.sin(0.16)),
    844 * 0.405 - 273 * (-x * Math.sin(0.16) + y * tilt * Math.cos(0.16)),
  );
  assert.equal(await p.inputValue("#planet"), "5");
  await p.touchscreen.tap(192, 350);
  assert.equal(await p.inputValue("#planet"), "0");
  assert.deepEqual(errors, []);
  console.log("Modes, time controls, motion and planet picking passed");
} finally {
  await b.close();
}
