import assert from "node:assert/strict";
import { chromium } from "playwright";
import { catalog } from "../src/catalog.ts";

const base = process.env.SITE_URL || "http://127.0.0.1:5174";
const origin = "https://www.astrospectrum.art";
const cases = {
  "/projects": ["Sightengine", "Astro Meet", "The Lab", "The Shelf"],
  "/lab": ["Gravity Well", "Solar Atlas", "ASCII Mirror"],
  "/os": ["SardorOS", "Terminal", "Tape Deck"],
  "/art": ["Electric Dusk", "The Crossing"],
  "/photography": ["Still Water", "Long Shadows", "Night Shift"],
  "/shelf": ["Death Note", "Tenet", "Watchlist"],
  "/shelf/tenet": ["Tenet", "9.9/10"],
  "/credentials": ["Yonsei University"],
};
const sitemap = await fetch(base + "/sitemap.xml");
assert.equal(sitemap.status, 200);
assert.match(sitemap.headers.get("content-type"), /xml/);
const urls = new Set(
  Array.from(
    (await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g),
    (m) => m[1],
  ),
);
assert(
  (await (await fetch(base + "/robots.txt")).text()).includes(
    "Sitemap: " + origin + "/sitemap.xml",
  ),
);
for (const path of Object.keys(cases)) assert(urls.has(origin + path), path);
for (const { id } of catalog) assert(urls.has(origin + "/shelf/" + id), id);
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
    isMobile: true,
  });
  for (const [route, expected] of Object.entries(cases)) {
    const response = await page.goto(base + route);
    assert.equal(response.status(), 200);
    assert.equal(
      await page.locator("link[rel=canonical]").getAttribute("href"),
      origin + route,
    );
    const body = await page.innerText("body");
    for (const text of expected)
      assert(
        body.includes(text),
        route + " missing " + text + " in " + body.slice(0, 100),
      );
    if (route === "/shelf")
      assert.equal(
        await page.locator("#reading-view li a").count(),
        catalog.length,
      );
    if (route.startsWith("/shelf/")) assert(!body.includes("Death Note"));
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      route + " overflow",
    );
    console.log(route, body.length, "readable characters");
  }
  for (const path of ["/about", "/now", "/sardoros"]) {
    const res = await page.goto(base + path);
    assert.equal(res?.status() ?? 200, 200);
    assert.equal(page.url(), base + (path === "/sardoros" ? "/os" : "/#about"));
    assert(
      (await page.innerText("body")).includes(
        path === "/sardoros" ? "SardorOS" : "Unicon Soft",
      ),
    );
  }
} finally {
  await browser.close();
}
