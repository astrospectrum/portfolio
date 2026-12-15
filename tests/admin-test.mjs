import { neon } from "@neondatabase/serverless";
import { PGlite } from "@electric-sql/pglite";
import admin from "../api/admin.js";
import {
  connection,
  createStore,
  database,
  databaseReason,
} from "../scripts/database.js";
import { verifiedAccount, isAllowed } from "../scripts/google.js";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
// No external services or production credentials are used in this test.
process.env.DATABASE_URL =
  " DATABASE_URL = 'postgresql://db.example.test/guestbook' ";
process.env.GOOGLE_CLIENT_SECRET = "test-only";
process.env.ADMIN_ORIGIN = "https://portfolio.example.test";
assert.equal(connection(), "postgresql://db.example.test/guestbook");
process.env.DATABASE_URL = "not-a-connection";
assert.throws(() => database(), { code: "invalid_url" });
const example =
  "postgresql://unit:dummy@ep-local-test-pooler.c-9.us-east-2.aws.neon.tech/guestbook?sslmode=require&channel_binding=require";
for (const input of [
  "psql '" + example + "'",
  "DATABASE_URL=psql '" + example + "'",
  example.replace("@", "`@").replace("?", "`?"),
  example,
]) {
  process.env.DATABASE_URL = input;
  assert.equal(connection(), example);
  assert.doesNotThrow(() => neon(connection()));
  assert.doesNotThrow(() => database());
}
assert.equal(databaseReason({ code: "42501" }), "42501");
assert.equal(databaseReason(new Error("sensitive details")), "unavailable");
async function signedOut(path) {
  const result = {};
  await admin(
    {
      method: "GET",
      headers: { host: "portfolio.example.test" },
      url: "/api/admin" + path,
    },
    {
      setHeader() {},
      writeHead(status, headers) {
        result.status = status;
        result.location = headers.Location;
      },
      end(body) {
        if (body) result.body = JSON.parse(body);
      },
    },
  );
  return result;
}
const status = await signedOut("?session=1");
assert.equal(status.status, 200);
assert.deepEqual(status.body, { authenticated: false, configured: true });
assert.equal((await signedOut("")).status, 401);
assert.equal(
  (await signedOut("?code=expired")).location,
  "/admin?retry=expired",
);

const db = new PGlite();
try {
  const store = createStore(
    async (text, args) => (await db.query(text, args)).rows,
  );
  const [one, two] = await Promise.all([
    store.submit("Alex", "One", "local"),
    store.submit("Alex", "Two", "local"),
  ]);
  assert.equal(Number(one) + Number(two), 1);
  assert.deepEqual(await store.list("public"), []);
  const [item] = await store.list("pending");
  assert.equal(await store.moderate("approve", item.id), true);
  assert.equal(await store.moderate("reject", item.id), false);
  assert.equal((await store.list("public"))[0].message, item.message);
  assert.equal(await store.moderate("remove", item.id), true);
  await store.submit("Reader", "Rejected", "another");
  assert.equal(
    await store.moderate("reject", (await store.list("pending"))[0].id),
    true,
  );
  assert.deepEqual(await store.list("pending"), []);
  assert.deepEqual(await store.list("public"), []);
  const account =
    "c74715bf61d41176dd07eea02fddb6fb42fac548565382f6d2438ee3a0f552f1";
  assert.ok(isAllowed(account));
  assert.ok(
    isAllowed(
      "16a3f85d8be445bd4a12eef93e660b255f8f527c4328eedb36875ccf765272bc",
    ),
  );
  assert.equal(
    verifiedAccount(
      {
        sub: "test",
        email: "someone@example.org",
        email_verified: true,
        nonce: "sample",
      },
      "sample",
    ),
    undefined,
  );
  const existing = createStore(async (text, args) => {
    assert.doesNotMatch(text, /CREATE TABLE/);
    return (await db.query(text, args)).rows;
  });
  assert.deepEqual(await existing.list("public"), []);
  const token = randomUUID();
  await store.start(token, account);
  assert.equal(await store.account(token), account);
  await store.logout(token);
  assert.equal(await store.account(token), undefined);
  console.log("PostgreSQL guestbook and moderation checks passed");
} finally {
  await db.close();
}
