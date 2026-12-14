import { PGlite } from "@electric-sql/pglite";
import { createStore } from "./scripts/database.js";
import { verifiedAccount, isAllowed } from "./scripts/google.js";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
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
  const token = randomUUID();
  await store.start(token, account);
  assert.equal(await store.account(token), account);
  await store.logout(token);
  assert.equal(await store.account(token), undefined);
  console.log("PostgreSQL guestbook and moderation checks passed");
} finally {
  await db.close();
}
