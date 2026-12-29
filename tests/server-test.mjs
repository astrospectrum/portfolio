import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { once } from "node:events";
import details from "../src/details.json" with { type: "json" };

async function check(base) {
  for (const [from, to] of Object.entries({
    "/about": "/#about",
    "/sardoros": "/os",
    "/archive": "/projects",
    "/time-machine": "/projects",
    "/observatory": "/lab#solar-atlas",
    "/playground": "/lab?particles=1",
    "/now": "/#about",
    "/stats": "/shelf#stats",
    "/journal": "/photography#stories",
  })) {
    const response = await fetch(base + from, {redirect: "manual"});
    assert.equal(response.status, 308, from);
    assert.equal(response.headers.get("location"), to, from);
  }
  for (const [path, title] of [
    ["/", "Between Code"],
    ["/lab", "The Lab"],
    ["/art", "Five Ways of Seeing"],
    ["/os", "SardorOS"],
    ["/shelf", "The Shelf"],
    ["/now", "Between Code"],
    ["/photography", "Photography"],
    ["/guestbook", "Guestbook"],
    ["/journal", "Photo stories"],
    ["/stats", "Shelf stats"],
    ["/archive", "Projects"],
    ["/uses", "Uses"],
    ["/contact", "Contact card"],
    ["/shelf/wuthering-waves", "Wuthering Waves"],
    ["/map", "Photo map"],
    ["/projects", "Projects"],
    ["/credentials", "Credentials"],
  ]) {
    const page = await fetch(base + path);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert(html.includes(title));
    const preview = html.match(/property="og:image" content="([^"]+)"/)?.[1];
    assert(preview, "Missing social preview on " + path);
    const image = await fetch(base + new URL(preview).pathname);
    assert.equal(image.status, 200);
    assert.match(image.headers.get("content-type"), /^image\//);
    if (path === "/") {
      const resume = html.match(/href="([^"]+\.pdf)" download/)?.[1];
      assert(resume, "Missing résumé download");
      const pdf = await fetch(base + resume);
      assert.equal(pdf.status, 200);
      assert.equal(
        Buffer.from(await pdf.arrayBuffer()).toString("ascii", 0, 5),
        "%PDF-",
      );
    }
  }
  for (const path of ["/not-found", "/shelf/not-a-title"]) {
    const missing = await fetch(base + path, {
      headers: { Accept: "text/html" },
    });
    assert.equal(missing.status, 404);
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
