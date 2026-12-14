import { chromium } from "playwright";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1100, height: 720 },
  });
  page.on("pageerror", console.error);
  page.on("console", (m) => {
    if (m.type() === "warning" || m.type() === "error") console.log(m.text());
  });
  await page.goto(process.env.SITE_URL || "http://localhost:5174/");
  await page.click("#opening [value=off]");
  await page.waitForSelector("#opening", { state: "hidden" });
  await page.waitForSelector("#cinema", { timeout: 6000 });
  await page.waitForTimeout(1500);
  for (const [i, selector, offset] of [
    [0, "#home", 0],
    [1, "#home", 0.51],
    [2, "#light", -0.47],
    [3, ".viewfinder", -0.11],
    [4, "#about", -0.48],
    [5, "#contact", 0],
    [6, "#home", 0],
    [7, ".viewfinder", -0.19],
  ]) {
    if (i === 6) await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(
      ([s, n]) =>
        window.scrollTo({
          top:
            document.querySelector(s).getBoundingClientRect().top +
            scrollY +
            innerHeight * n,
          behavior: "instant",
        }),
      [selector, offset],
    );
    await page.waitForTimeout(420);
    await page.screenshot({ path: "/tmp/motion" + i + ".png" });
  }
} finally {
  await browser.close();
}
