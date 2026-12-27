import assert from "node:assert/strict";
import { mkdtempSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { once } from "node:events";
delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
delete process.env.VERCEL;
process.env.PORTFOLIO_NOTES_DIR = mkdtempSync(join(tmpdir(), "test-notes-"));
const { default: api } = await import("../api/guestbook.js");
const { list, moderate } = await import("../scripts/guest-store.js");
const server = createServer(api);
server.listen(0, "127.0.0.1");
await once(server, "listening");
try {
  const url = "http://127.0.0.1:" + server.address().port;
  const send = (message) =>
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Reader", message }),
    });
  assert.equal((await send("  ")).status, 400);
  assert.equal((await send("Test note")).status, 202);
  assert.equal((await send("Repeated")).status, 429);
  assert.deepEqual(await (await fetch(url)).json(), []);
  const sky = async () => (await fetch(url + "?sky=1")).json();
  assert.deepEqual(await sky(), []);
  const [{ id }] = await list("pending");
  await moderate("approve", id);
  assert.equal((await (await fetch(url)).json())[0].message, "Test note");
  const [star] = await sky();
  assert.equal(star.id, id);
  assert.equal(star.message, "Test note");
  assert.equal(star.profile, undefined);
  await moderate("remove", id);
  assert.deepEqual(await sky(), []);
  assert.deepEqual(await (await fetch(url)).json(), []);
  console.log("Guestbook passed");
} finally {
  server.close();
  rmdirSync(process.env.PORTFOLIO_NOTES_DIR);
}
