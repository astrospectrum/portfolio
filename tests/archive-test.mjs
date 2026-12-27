import { chromium } from "playwright";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
const base = process.env.SITE_URL || "http://127.0.0.1:5174";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1000, height: 650 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.text().includes("static hero fallback")) errors.push(m.text());
  });
  p.setDefaultTimeout(9000);
  await p.route("**/api/guestbook", (r) =>
    r.fulfill({ json: [{ name: "Reader", message: "Nice work!" }] }),
  );
  const run = async (c) => {
    await p.fill("#prompt", c);
    await p.keyboard.press("Enter");
  };
  const shot = async (name) => {
    const path = join(tmpdir(), "archive-" + name + ".jpg");
    await p.screenshot({ path });
    console.log(path);
  };
  const open = async () => {
    await p.keyboard.type("sudo");
    await p.waitForSelector("#prompt");
  };
  const close = async () => {
    await p.keyboard.press("Escape");
    await p.waitForSelector("#secret-dialog", { state: "detached" });
  };
  await p.goto(base + "/");
  await p.keyboard.type("blackhole");
  await p.waitForSelector("[data-secret=blackhole]");
  await p.waitForTimeout(3500);
  await shot("hole");
  await p.waitForSelector("#secret-dialog", { state: "detached" });
  assert.equal(await p.locator("#cinema").count(), 1);
  await open();
  await run("/secrets");
  await p.waitForTimeout(500);
  await shot("desktop");
  assert.equal(await p.locator(".known").count(), 2);
  await p.locator(".record").first().click();
  await p.waitForSelector("[data-secret=blackhole]");
  await close();
  for (const name of ["rewind", "404", "eclipse", "rain", "polaroid"]) {
    await p.keyboard.type(name);
    await p.waitForSelector('[data-secret="' + name + '"]');
    await p.waitForTimeout(180);
    if (name === "polaroid") {
      await p.waitForTimeout(1600);
      const card = p.locator(".instant").last();
      const r = await card.boundingBox();
      await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
      await p.mouse.down();
      await p.mouse.move(r.x + 55, r.y + 45, { steps: 4 });
      await p.mouse.up();
      assert.notEqual((await card.boundingBox()).x, r.x);
    }
    await close();
  }
  await p.reload();
  await open();
  await run("/achievements");
  assert.equal(await p.locator(".known").count(), 7);
  await p.fill("#prompt", "/neof");
  await p.keyboard.press("Tab");
  assert.equal(await p.inputValue("#prompt"), "/neofetch");
  await run("/statss");
  await p
    .locator(".scrollback button")
    .filter({ hasText: "/stats" })
    .last()
    .click();
  await p.getByText(/1 published notes?/).waitFor();
  await run("/guestbook");
  await p.getByText("Nice work!", { exact: false }).waitFor();
  await run("/wallpaper");
  assert.ok((await p.locator(".wallpapers a[download]").count()) > 4);
  await run("/theme");
  await close();
  await open();
  await p.keyboard.press("ArrowUp");
  assert.equal(await p.inputValue("#prompt"), "/theme");
  await run("35mm");
  await p.waitForSelector("body.analog");
  await open();
  await run("/reset");
  assert.equal(await p.locator("body.analog").count(), 0);
  await close();
  await p.setViewportSize({ width: 360, height: 720 });
  await p.goto(base + "/uses");
  await open();
  await run("/reveal");
  await p.waitForTimeout(500);
  await shot("mobile");
  assert.equal(
    await p
      .locator(".shell")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
    true,
  );
  await p.locator(".record").first().click();
  await p.waitForSelector("[data-secret=blackhole]");
  await close();
  await p.evaluate(() =>
    localStorage.setItem(
      "day-discoveries",
      "blackhole,rewind,polaroid,rain,eclipse,404,cinema,midnight,goldenhour,35mm,gravity,orbit,b,ryuk,matrix,sardor,wuwa,light,sudo,nine",
    ),
  );
  await p.reload();
  await open();
  await run("/achievements");
  await p.getByText(/Play Afterglow/).click();
  await p.waitForSelector("[data-secret=afterglow]");
  await close();
  assert.deepEqual(errors, []);
  console.log("Archive, visuals, terminal, mobile and reward passed");
} finally {
  await b.close();
}
