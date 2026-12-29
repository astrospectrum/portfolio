// Run against vite preview so the generated photo sizes and title pages are present.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const baseURL = process.env.SITE_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    deviceScaleFactor: 2,
    hasTouch: true,
  });
  page.setDefaultTimeout(10000);
  const requests = [];
  const errors = [];
  page.on("pageerror", (error) => errors.push(error));
  page.on("request", (request) => requests.push(new URL(request.url())));
  await page.goto("/?intro");
  await page.waitForSelector("#opening[open]");
  assert(
    !requests.some(({ pathname }) =>
      /^\/(posters|lens|art)\/|^\/(mass|solar|sardor-tree)\.webp$/.test(
        pathname,
      ),
    ),
  );
  await page.tap("#opening [value=off]");
  await page.waitForSelector("#cinema");
  assert(!requests.some(({ pathname }) => /^\/assets\/(galleries|gsap)-/.test(pathname)));
  assert(!requests.some(({ pathname }) => pathname === "/solar.webp"));
  assert(requests.some(({ pathname }) => pathname === "/preview/home/solar.avif"));
  await page.evaluate(() =>
    document
      .querySelector(".portraits")
      .scrollIntoView({ behavior: "instant" }),
  );
  await page.waitForFunction(
    () => document.querySelector(".portrait-frame img").naturalWidth,
  );
  await page.evaluate(() =>
    document
      .querySelector(".world-screen")
      .scrollIntoView({ behavior: "instant" }),
  );
  await page.waitForFunction(
    () => document.querySelector(".world-screen img").naturalWidth,
  );

  const selected = await page.locator(".portrait-frame img:first-child, .filmwall img:first-child")
    .evaluateAll((images) => images.map((img) => new URL(img.currentSrc).pathname));
  assert.deepEqual(selected, ["/preview/960/sardor-tree.webp", "/preview/288/posters/inception.webp"]);

  // Test responsive selection independently of any full-size copy cached during the homepage tour.
  const fresh = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    deviceScaleFactor: 2,
    hasTouch: true,
  });
  fresh.on("pageerror", (e) => errors.push(e));
  await fresh.goto("/photography");
  const tile = fresh.locator(".proof-tile").first();
  const source = await tile.locator("img").evaluate(async (img) => {
    await img.decode();
    return new URL(img.currentSrc).pathname;
  });
  assert.equal(source, "/preview/960/lens/still-water.webp");
  await tile.tap();
  await fresh.locator("#print > img").evaluate(async (img) => {
    await img.decode();
    if (img.naturalWidth !== 1920)
      throw Error("Expected the original photograph");
  });

  await fresh.close();
  await page.route("https://bandcamp.com/**", (route) =>
    route.fulfill({ body: "Player" }),
  );
  // Check deferred grid posters independently of the randomized wall.
  await page.evaluate(()=>localStorage.setItem("shelf-layout-v2","grid"));
  await page.goto("/shelf/tenet");
  await page.waitForSelector("#viewer[open]");
  assert.equal(await page.textContent("#caption"), "Tenet");
  assert(await page.textContent(".synopsis"));
  assert(
    !requests.some(({ pathname }) => pathname === "/posters/fortnite.webp"),
  );
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    () => document.querySelector(".tile-art img")?.naturalWidth,
  );
  assert(!requests.some(({ hostname }) => hostname === "bandcamp.com"));
  await page.tap(".extras-menu summary");
  await Promise.all([
    page.waitForRequest("https://bandcamp.com/**"),
    page.tap(".soundtrack button"),
  ]);
  assert.deepEqual(errors, []);
  console.log("Mobile loading checks passed");
} finally {
  await browser.close();
}
