import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { chromium } from "playwright";
import { preview } from "vite";
import { createStore } from "../scripts/database.js";
import { random } from "../scripts/google.js";
import { tmpdir } from "node:os";
const db = new PGlite();
const original = globalThis.fetch;
const fakeURL = "postgresql://unit:unit@studio.example.test/db";
Object.assign(process.env, {
  DATABASE_URL: fakeURL,
  GOOGLE_CLIENT_SECRET: "test-only",
});
delete process.env.VERCEL;
const store = createStore(async (q, args) => (await db.query(q, args)).rows);
const session = random();
await store.start(
  session,
  "c74715bf61d41176dd07eea02fddb6fb42fac548565382f6d2438ee3a0f552f1",
);
globalThis.fetch = async (url, opts) => {
  const host = new URL(url).hostname;
  if (host === "127.0.0.1") return original(url, opts);
  if (!host.endsWith(".example.test"))
    throw Error("Unexpected external request");
  const { query, params } = JSON.parse(opts.body);
  try {
    const result = await db.query(query, params, { rowMode: "array" });
    return Response.json({
      rows: result.rows.map((row) =>
        row.map((v, i) =>
          result.fields[i].dataTypeID === 3802 ? JSON.stringify(v) : v,
        ),
      ),
      fields: result.fields.map(({ name, dataTypeID }) => ({
        name,
        dataTypeID,
      })),
      rowCount: result.affectedRows,
    });
  } catch (error) {
    console.log(error.code, error.message);
    return Response.json(
      { message: "query failed", code: error.code },
      { status: 400 },
    );
  }
};
const server = await preview({ preview: { host: "127.0.0.1", port: 4420 } });
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().startsWith(base))
      console.log(r.status(), r.url());
  });
  await page.route("**/*", (r) =>
    r.request().url().startsWith(base) ? r.continue() : r.abort(),
  );
  page.setDefaultTimeout(4200);
  const goto = (path) => page.goto(base + path);
  const click = (text) =>
    page.getByRole("button", { name: text, exact: true }).click();
  const field = (key, text) => page.fill('[name="' + key + '"]', text);
  const visible = (text) =>
    page.getByText(text, { exact: false }).first().waitFor();
  const publish = async () => {
    await click("Publish changes");
    await visible("Published.");
  };
  await goto("admin");
  await visible("Continue with Google");
  assert.equal(
    (await page.request.get(base + "api/admin?dashboard=1")).status(),
    401,
  );
  await goto("guestbook");
  await field("name", "Visitor");
  await field("message", "A little note");
  await page.click("#sign summary");
  await field("website", "https://example.org");
  await page.locator("#sign canvas").click();
  await page.click("#sign button[type=submit]");
  await visible("waiting for review");
  await page
    .context()
    .addCookies([
      { name: "portfolio-session", value: session, url: base, httpOnly: true },
    ]);
  await goto("admin");
  await visible("1 awaiting review");
  await visible("1 visit in 30 days");
  await page.screenshot({ path: tmpdir() + "/studio-mobile.png" });
  await click("1 awaiting review");
  await click("Approve");
  await click("Published 1");
  await click("Reply");
  await page.fill("#notes textarea", "Thank you");
  await click("Publish reply");
  await visible("Thank you");
  await click("Shelf");
  await click("Add title");
  await field("title", "Example title");
  await field("rating", "9.9");
  await field("rank", "2");
  await click("Publish changes");
  await visible("Only 10/10 titles");
  await field("rating", "10");
  await field("rank", "2");
  await field("year", "2024");
  await page.selectOption("[name=status]", "watching");
  await publish();
  await click("Now");
  await field("learning", "Testing studio");
  await publish();
  await click("Journal");
  await click("Write entry");
  await field("title", "Test post");
  await field("text", "An example");
  await publish();
  await click("Photography");
  await click("Upload photo");
  await field("title", "Test photo");
  await field("alt", "A lake");
  await field("series", "Water");
  await page.setInputFiles("[name=file]", "public/lens/still-water.webp");
  await publish();
  await goto("journal");
  await visible("An example");
  await goto("now");
  await visible("Testing studio");
  await visible("Example title");
  await goto("guestbook");
  await visible("Thank you");
  await click("Like this note");
  await visible("♥ 1");
  await goto("shelf?title=example-title");
  await page.waitForSelector("#viewer[open]");
  await page.keyboard.press("Escape");
  await page.click(".picks-jump");
  await visible("Light Yagami");
  await visible("Lelouch Lamperouge");
  await visible("Example title");
  const downloaded = page.waitForEvent("download");
  await click("Save share card ↓");
  assert.equal((await downloaded).suggestedFilename(), "shelf-2024.png");
  await goto("photography#3");
  await click("Compare towers");
  await page.waitForSelector("#grade:not([hidden])");
  await click("Compare towers");
  await click("Zoom +");
  await click("Fit");
  await click("Ambience off");
  await click("Ambience on");
  await page.keyboard.press("Escape");
  await click("View options");
  await click("Contact sheet");
  await page.locator(".proof-tile").filter({ hasText: "Test photo" }).click();
  await page.waitForSelector("#print[open]");
  await page.keyboard.press("Escape");
  await goto("admin");
  await visible("Most visited pages");
  assert.ok((await store.stats()).length > 1);
  await page.setViewportSize({ width: 1280, height: 800 });
  await click("Shelf");
  await page
    .locator(".studio-row")
    .filter({ hasText: "Death Note" })
    .first()
    .click();
  await field("review", "Test revision");
  await publish();
  await page
    .locator(".studio-row")
    .filter({ hasText: "Death Note" })
    .first()
    .click();
  page.once("dialog", (d) => d.accept());
  await click("Restore original");
  await visible("Change removed.");
  assert.equal((await store.content("shelf")).length, 1);
  await click("Sign out ↗");
  await visible("Continue with Google");
  assert.equal(await store.account(session), undefined);
  assert.deepEqual(errors, []);
  console.log("Studio publishing, moderation, photos, stats and logout passed");
} finally {
  await browser.close();
  await server.close();
  globalThis.fetch = original;
  await db.close();
}
