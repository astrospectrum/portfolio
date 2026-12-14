import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { once } from "node:events";
import details from "./src/details.json" with { type: "json" };

async function check(base) {
  for (const [path, title] of [
    ["/", "Between Code"],
    ["/lab","The Lab"],
    ["/shelf", "The Shelf"],
    ["/projects", "Projects"],
    ["/credentials", "Credentials"],
  ]) {
    const page = await fetch(base + path);
    assert.equal(page.status, 200);
    assert((await page.text()).includes(title));
  }
  const api = base + "/api/shelf";
  assert.deepEqual(await (await fetch(api)).json(), details);
  assert.equal((await fetch(api, { method: "HEAD" })).status, 200);
  assert.equal((await fetch(api, { method: "POST" })).status, 405);
}
if (process.env.SITE_URL) await check(process.env.SITE_URL);
else
  for (const [runner, script, port] of [
    ["npm", "dev", 5211],
    ["pnpm", "dev", 5212],
    ["npm", "preview", 5213],
  ]) {
    const args = [
      "run",
      script,
      ...(runner === "npm" ? ["--"] : []),
      "--host",
      "127.0.0.1",
      "--port",
      String(port),
      "--strictPort",
      ...(script === "dev" ? ["--bypass-lock"] : []),
    ];
    const server = spawn(runner, args, { detached: true, stdio: "inherit" });
    const base = "http://127.0.0.1:" + port;
    try {
      for (let i = 0; i < 80; i++) {
        if (server.exitCode !== null) throw Error("Server exited before check");
        if (await fetch(base).catch(() => null)) break;
        await sleep(150);
      }
      await check(base);
      console.log(runner, script, "passed");
    } finally {
      if (server.exitCode === null) {
        const exited = once(server, "exit");
        process.kill(-server.pid, "SIGTERM");
        await exited;
      }
    }
  }
