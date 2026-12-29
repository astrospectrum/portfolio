import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const axe = readFileSync(
  createRequire(import.meta.url).resolve("axe-core/axe.min.js"),
  "utf8",
);
const base = process.env.SITE_URL || "http://127.0.0.1:5174";
const routes = [
  "/",
  "/shelf",
  "/lab",
  "/art",
  "/projects",
  "/os",
  "/photography",
  "/map",
  "/guestbook",
  "/now",
  "/credentials",
  "/journal",
  "/archive",
  "/uses",
  "/contact",
  "/stats",
  "/404.html",
  "/admin",
  "/shelf/tenet",
];
const states = [
  ["/", "#menu"],
  ["/", "#menu", "#navigation [data-search]"],
  ["/", ".expand-photo", ".photo-info"],
  ["/", ".show-sheet"],
  ["/lab", "#index"],
  ["/lab", "#tune"],
  ["/art", "#about"],
  ["/art", "#expand"],
  ["/projects", ".preview-action"],
  ["/shelf", ".extras-menu summary", "#swap-shelf", ".views [value=list]"],
  ["/shelf", ".extras-menu summary", "#swap-shelf", "li .title"],
  ["/os", "[data-menu=apps]"],
  ["/os", "#dock [data-open=terminal]"],
  ["/os", "#dock [data-open=settings]"],
  ["/os", "#dock [data-open=music]"],
  ["/os", "#dock [data-open=games]"],
  ["/photography", ".proofs-grid button"],
  ["/projects", ".review-demo"],
  ["/shelf", ".collections summary", ".lists [value=masterpiece]"],
  ["/shelf", ".extras-menu summary", ".stats-link"],
  ["/?intro"],
];
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
let problems = 0;
try {
  for (const width of process.env.WIDTH
    ? [+process.env.WIDTH]
    : [320, 390, 1280]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 320 ? 568 : 800 },
      isMobile: width < 600,
      hasTouch: width < 600,
      reducedMotion: width === 390 ? "no-preference" : "reduce",
    });
    page.on("pageerror", (error) => {
      problems++;
      console.error(page.url(), error);
    });
    await page.addInitScript(() => {
      if (window !== window.top) return;
      sessionStorage.clear();
      localStorage.removeItem("shelf-layout-v2");
      localStorage.setItem("portfolio-sound", "off");
    });
    await page.route("**/*", (r) =>
      new URL(r.request().url()).origin === new URL(base).origin
        ? r.continue()
        : r.abort(),
    );
    page.setDefaultTimeout(6000);
    for (const [path, ...actions] of process.argv.length > 2
      ? process.argv.slice(2).map((p) => [p])
      : [...routes.map((p) => [p]), ...states]) {
      const response = await page.goto(base + path);
      if (
        !response?.ok() &&
        !(path === "/404.html" && response?.status() === 404)
      )
        throw new Error(`Could not load ${path} (${response?.status()})`);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(width === 390 ? 1100 : 250);
      for (const action of actions) await page.locator(action).first().click();
      // Measure the settled dialog after its staggered entrance. Leave
      // ambient animations and scroll-driven timelines enabled.
      if (actions.length) await page.waitForTimeout(width === 390 ? 1200 : 400);
      await page.evaluate(axe);
      const issues = await page.evaluate(async () => {
        const result = await window.axe.run(
          document.querySelector("#site-search:modal") ||
            document.querySelector("dialog:modal") ||
            document,
          {
            runOnly: {
              type: "tag",
              values: [
                "wcag2a",
                "wcag2aa",
                "wcag21a",
                "wcag21aa",
                "wcag22aa",
                "best-practice",
              ],
            },
            resultTypes: ["violations"],
          },
        );
        const errors = result.violations.map((v) => [
          v.id,
          v.nodes.length,
          ...v.nodes
            .slice(0, 4)
            .map((n) => [n.target.join(" "), n.failureSummary.slice(0, 210)]),
        ]);
        if (document.documentElement.scrollWidth > innerWidth + 1)
          errors.push(["overflow", document.documentElement.scrollWidth]);
        return errors;
      });
      console.log(
        width,
        [path, ...actions].join(":").replaceAll(" ", "_"),
        JSON.stringify(issues),
      );
      problems += issues.length;
    }
    await page.close();
  }
} finally {
  await browser.close();
}
if (problems) process.exitCode = 1;
