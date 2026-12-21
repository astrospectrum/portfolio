import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";
import sharp from "sharp";
import handler from "../api/analyze-shot.js";
import { photos } from "../src/photos.ts";
import saved from "../src/shot-cache.json" with { type: "json" };

const sample = {
  palette: ["#abcdef", "#193900", "#343739", "#FFEEDD", "#AE336B"],
  lighting:
    "A break in the clouds sends light from the upper left down onto the water.",
  composition:
    "The reflection draws the eye toward the dip between the mountains.",
  technicalNote:
    "Soft distant ridges separate the mountains from the sharply defined shoreline.",
};
const invoke = (imageUrl, exifData = {}) =>
  new Promise((resolve, reject) => {
    const headers = {};
    handler(
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: { imageUrl, exifData },
      },
      {
        setHeader(k, v) {
          headers[k] = v;
        },
        end(body) {
          resolve({ status: this.statusCode, headers, data: JSON.parse(body) });
        },
      },
    ).catch(reject);
  });
const originalFetch = global.fetch;
const key = process.env.GEMINI_API_KEY;
process.env.GEMINI_API_KEY = "test";
let requests = 0;
global.fetch = async (url, options) => {
  requests++;
  const parts = JSON.parse(options.body).contents[0].parts;
  const img = await sharp(
    Buffer.from(parts[0].inlineData.data, "base64"),
  ).metadata();
  assert(img.width <= 1024 && img.height <= 1024 && !img.exif);
  assert.match(parts[1].text, /1\/125/);
  assert(!parts[1].text.includes("GPS"));
  const text = JSON.stringify(requests === 1 ? {} : sample);
  return Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
};
try {
  for (const invalid of [
    "https://example.com/lens/bloom.webp",
    "/lens/../.env",
    "/lens/%2e%2e/secret.webp",
  ])
    assert.equal((await invoke(invalid)).status, 400);
  delete process.env.GEMINI_API_KEY;
  for (const { src } of photos) {
    const response = await invoke(src);
    assert.equal(response.status, 200);
    assert.deepEqual(response.data, saved[src].analysis);
  }
  assert.equal(requests, 0);
  process.env.GEMINI_API_KEY = "test";
  const analyze = () =>
    invoke("/lens/bloom.webp", { shutterSpeed: "1/125", GPS: "private" });
  assert.equal((await analyze()).status, 502);
  const [a, b] = await Promise.all([analyze(), analyze()]);
  assert.deepEqual(a.data, sample);
  assert.deepEqual(a, b);
  assert.deepEqual(await analyze(), a);
  assert.match(a.headers["Cache-Control"], /s-maxage=86400/);
  assert.equal(requests, 2);
} finally {
  global.fetch = originalFetch;
  if (key === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = key;
}

const server = await preview({ preview: { host: "127.0.0.1", port: 5199 } });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [1280, 800],
    [740, 360],
    [568, 320],
  ]) {
    const page = await browser.newPage({
      baseURL: server.resolvedUrls.local[0],
      viewport: { width, height },
      isMobile: width < 800,
      hasTouch: true,
      permissions: ["clipboard-read", "clipboard-write"],
      reducedMotion: width === 320 ? "reduce" : "no-preference",
    });
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    let calls = 0;
    await page.route("**/api/analyze-shot", (route) => {
      calls++;
      return route.abort();
    });
    await page.goto("/photography#0");
    const toggle = page.locator(".shot-toggle");
    const swatch = page.locator(".shot-colors button").first();
    const trace = page.locator(".shot-geometry button");
    const layer = page.locator(".shot-overlay");
    async function checkAlignment() {
      await page.waitForFunction(() => {
        const img = document.querySelector("dialog[open] > img");
        const layer = document.querySelector(".shot-overlay");
        if (!img?.naturalWidth || !layer) return false;
        const style = getComputedStyle(img);
        const bounds = img.getBoundingClientRect();
        const box = layer.getBoundingClientRect();
        const x = parseFloat(style.paddingLeft),
          y = parseFloat(style.paddingTop);
        const w = bounds.width - x - parseFloat(style.paddingRight);
        const h = bounds.height - y - parseFloat(style.paddingBottom);
        const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
        return (
          Math.abs(box.x + box.width / 2 - bounds.x - x - w / 2) < 2 &&
          Math.abs(box.y + box.height / 2 - bounds.y - y - h / 2) < 2 &&
          Math.abs(box.width - img.naturalWidth * scale) < 2 &&
          Math.abs(box.height - img.naturalHeight * scale) < 2
        );
      });
    }
    const fit = async () => {
      await swatch.waitFor();
      assert(
        await page
          .locator("#shot-analysis")
          .evaluate(
            (p) =>
              p.scrollWidth <= p.clientWidth + 1 &&
              p.querySelector(".shot-body").clientHeight > 40 &&
              p.getBoundingClientRect().bottom <= innerHeight + 1,
          ),
      );
    };
    for (const [index, photo] of photos.entries()) {
      if (index) await page.keyboard.press("ArrowRight");
      assert(!(await page.isVisible("#shot-analysis")));
      const text = await toggle.evaluate((button) => {
        button.click();
        if (!document.querySelector(".shot-scan").hidden)
          throw Error("Unexpected loading state");
        return document.querySelector(".shot-result").textContent;
      });
      assert(text.includes(saved[photo.src].analysis.lighting));
      await fit();
      assert.equal(await trace.getAttribute("aria-pressed"), "false");
      await trace.tap();
      assert.equal(await trace.getAttribute("aria-pressed"), "true");
      assert((await layer.locator("path").count()) >= 3);
      if (width === 390 && index === 0) {
        await page.waitForTimeout(1250);
        await page.screenshot({ path: "/tmp/geometry.png" });
        await page.setViewportSize({ width: 844, height: 390 });
        await page.waitForTimeout(450);
        await checkAlignment();
        await page.setViewportSize({ width, height });
      }
      await checkAlignment();
      await trace.tap();
      assert.equal(await trace.getAttribute("aria-pressed"), "false");
    }
    assert.equal(calls, 0);
    await swatch.tap();
    await page.waitForSelector(".shot-overlay.isolating");
    assert(
      await layer.locator("canvas").evaluate((c) => {
        const data = c
          .getContext("2d")
          .getImageData(0, 0, c.width, c.height).data;
        return (
          data.some((x, i) => i % 4 === 3 && x === 0) &&
          data.some((x, i) => i % 4 === 3 && x === 255)
        );
      }),
    );
    if (width === 390) {
      await page.waitForTimeout(450);
      await page.screenshot({ path: "/tmp/isolation.png" });
    }
    await page.waitForFunction(() =>
      document.querySelector(".shot-copy").textContent.includes("Copied"),
    );
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      saved[photos.at(-1).src].analysis.palette[0],
    );
    await swatch.tap();
    await page.waitForSelector(".shot-overlay.isolating", {
      state: "detached",
    });
    if (width === 1280) {
      await swatch.hover();
      await page.waitForSelector(".shot-overlay.isolating");
      await page.mouse.move(0, 0);
      await page.waitForSelector(".shot-overlay.isolating", {
        state: "detached",
      });
      await page.keyboard.press("Tab");
      await page.waitForSelector(".shot-overlay.isolating");
    }
    await page.keyboard.press("Escape");
    assert(await page.isVisible("#print[open]"));
    await page.reload();
    await toggle.click();
    await fit();
    assert.equal(calls, 0);
    await page.goto("/#light");
    await page.click(".expand-photo");
    await toggle.click();
    await fit();
    await trace.tap();
    await page.waitForTimeout(1150);
    await checkAlignment();
    await page.screenshot({ path: "/tmp/shot-home-" + width + ".png" });
    await page.keyboard.press("Escape");
    assert(await page.isVisible(".full-photo[open]"));
    await page.keyboard.press("Escape");
    await page.waitForSelector(".full-photo", { state: "hidden" });
    assert.equal(calls, 0);
    assert.deepEqual(errors, []);
    console.log(width, "passed");
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
