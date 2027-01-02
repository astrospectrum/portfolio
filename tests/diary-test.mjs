import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { database, createStore } from "../scripts/database.js";
import { random } from "../scripts/google.js";
import { today, defaults, empty, missing } from "../scripts/diary.js";
import diary from "../api/diary.js";
import remind from "../api/diary-reminder.js";
import { tmpdir } from "node:os";
import { join } from "node:path";
const origin = "https://example.test";
Object.assign(process.env, {
  ADMIN_ORIGIN: origin,
  DATABASE_URL: "postgres://test:test@example.test/test",
  GOOGLE_CLIENT_SECRET: "test",
  CRON_SECRET: "secret",
  RESEND_API_KEY: "fake",
  JOURNAL_FROM: "test@example.test",
  JOURNAL_TO: "other@example.test",
});
const pg = new PGlite();
const db = database();
Object.assign(
  db,
  createStore(async (q, params) => (await pg.query(q, params)).rows),
);
const token = random();
const account =
  "c74715bf61d41176dd07eea02fddb6fb42fac548565382f6d2438ee3a0f552f1";
assert.equal(await db.checkDiary(), true);
await db.start(token, account);
const headers = {
  origin,
  host: "example.test",
  cookie: "__Host-portfolio-session=" + token,
  "content-type": "application/json",
  "x-portfolio-action": "diary",
};
async function call(url, body, h = {}, handler = diary) {
  const out = {};
  await handler(
    { url, body, method: body ? "POST" : "GET", headers: { ...headers, ...h } },
    {
      setHeader() {},
      writeHead(status) {
        out.status = status;
      },
      end(s) {
        out.body = s || "";
      },
    },
  );
  return out;
}
const key = today(),
  url = "/api/diary?from=" + key + "&to=" + key,
  update = { key, revision: 0, data: empty() };
assert.equal((await call(url, null, { cookie: "" })).status, 401);
assert.equal(
  (await call(url, update, { origin: "https://bad.test" })).status,
  403,
);
assert.equal((await call(url, { ...update, data: {} })).status, 400);
assert.equal((await call(url, update)).status, 200);
assert.equal((await call(url, update)).status, 409);
assert.equal((await call(url, null, {}, remind)).status, 403);
const cron = () => call(url, null, { authorization: "Bearer secret" }, remind);
assert.equal((await cron()).status, 503);
if (process.env.DIARY_TEST_RECIPIENT) {
  process.env.JOURNAL_TO = process.env.DIARY_TEST_RECIPIENT;
  const original = globalThis.fetch;
  const deliveries = [];
  globalThis.fetch = async (url, opts) => {
    deliveries.push(JSON.parse(opts.body));
    return { ok: true };
  };
  try {
    assert.equal((await cron()).status, 204);
    assert.match(deliveries[0].text, /Reflection/);
    await db.diarySave("settings", 0, { ...defaults, email: false });
    assert.equal((await cron()).status, 204);
    assert.equal(deliveries.length, 1);
  } finally {
    globalThis.fetch = original;
  }
}
assert.deepEqual(
  missing(key, {
    ...empty(),
    screen: 0,
    sleep: 480,
    note: "done",
    done: ["Gym"],
  }),
  [],
);
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  const base = process.env.SITE_URL || "http://127.0.0.1:5182";
  await p.goto(base + "/diary");
  await p.locator(".gate").waitFor();
  await p.route("**/api/diary?*", (route) => reply(route));
  await p.route("**/api/diary", (route) => reply(route));
  async function reply(route) {
    const req = route.request();
    const result = await call(req.url(), req.postData(), {
      "x-portfolio-action": req.headers()["x-portfolio-action"],
    });
    await route.fulfill({ ...result, contentType: "application/json" });
  }
  await p.reload();
  const click = (a) =>
    p
      .locator('[data-act="' + a + '"]')
      .first()
      .click();
  const fill = (n, v) => p.locator('[name="' + n + '"]').fill(v);
  const submit = async () => {
    await p.locator("footer .primary").click();
    await p.locator("dialog").waitFor({ state: "hidden" });
  };
  const fits = async () =>
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  await click("new:Activity");
  await fill("title", "Internship");
  await fill("start", "14:30");
  await fill("end", "19:00");
  await submit();
  assert.match(await p.innerText("main"), /4h 30m/);
  await click("metrics");
  await fill("apps", "Instagram 2h 15m\nYouTube 1:05\nPhotos 35m");
  await fill("sleep", "7:17");
  await submit();
  assert.match(await p.innerText("main"), /3h 55m/);
  await click("new:Dream");
  await fill("title", "River");
  await fill("text", "<img src=x> lost train");
  await submit();
  await click("page:Dreams");
  await p.fill("#search", "train");
  assert.equal(await p.locator(".result").count(), 1);
  assert.equal(await p.locator(".result img").count(), 0);
  await p.locator(".result").click();
  await fill("title", "Blue river");
  await submit();
  await click("page:Day");
  await click("habit:0");
  await p.waitForSelector("[aria-pressed=true]");
  await click("reflect");
  await fill("note", "A private reflection");
  await submit();
  await p.reload();
  await p.waitForSelector(".event");
  await fits();
  assert.match(await p.innerText("main"), /Blue river/);
  await p.screenshot({
    path: join(tmpdir(), "daybook-phone.png"),
    fullPage: true,
  });
  await p.setViewportSize({ width: 1366, height: 950 });
  await p.evaluate(() => window.scrollTo(0,0));
  await p.screenshot({ path: join(tmpdir(), "daybook-pc.png") });
  await click("page:Trends");
  await fits();
  await click("page:Day");
  await click("next");
  await click("batch");
  await click("routine");
  await submit();
  assert.match(await p.innerText("main"), /11h 0m/);
  await click("new:Plan");
  await fill("title", "Practice");
  await submit();
  await click("check:3");
  await p.waitForSelector(".completed");
  await click("settings");
  await submit();
  assert.deepEqual(errors, []);
  console.log(
    "Journal UI, permissions, validation, concurrent edits and database persistence passed",
  );
} finally {
  await browser.close();
  await pg.close();
}
