import { connection, database } from "../scripts/database.js";
import {
  authorization,
  googleAccount,
  isAllowed,
  random,
} from "../scripts/google.js";

export default async function admin(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Robots-Tag", "noindex");
  const cookies = [];
  function redirect(path) {
    res.writeHead(303, { Location: path, "Set-Cookie": cookies });
    res.end();
  }
  function json(status, data = {}) {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Set-Cookie": cookies,
    });
    res.end(JSON.stringify(data));
  }
  try {
    const local =
      !process.env.VERCEL &&
      /^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host);
    const origin = local
      ? "http://" + req.headers.host
      : new URL(process.env.ADMIN_ORIGIN || "https://www.astrospectrum.art")
          .origin;
    const callback = origin + "/api/admin";
    if (
      !local &&
      (!origin.startsWith("https://") ||
        new URL(origin).host !== req.headers.host)
    )
      return json(403);
    const params = new URL(req.url, origin).searchParams;
    const name = (key) => (local ? "" : "__Host-") + "portfolio-" + key;
    const get = (key) =>
      (req.headers.cookie || "")
        .split(/;\s*/)
        .find((part) => part.startsWith(name(key) + "="))
        ?.split("=")[1];
    function set(key, value, ttl) {
      cookies.push(
        name(key) +
          "=" +
          value +
          "; Max-Age=" +
          ttl +
          "; Path=/; HttpOnly; SameSite=Lax" +
          (local ? "" : "; Secure"),
      );
    }
    const token = get("session");
    const validToken = /^[A-Za-z0-9_-]{43}$/.test(token || "");
    const configured = !!(connection() && process.env.GOOGLE_CLIENT_SECRET);
    if (req.method === "GET") {
      if (params.has("code") || params.has("error")) {
        const [state, nonce, verifier] = (get("login") || "").split(".");
        set("login", "", 0);
        if (
          !configured ||
          !state ||
          !nonce ||
          !verifier ||
          state !== params.get("state") ||
          !params.get("code")
        )
          return redirect("/admin");
        try {
          const account = await googleAccount(
            callback,
            params.get("code"),
            nonce,
            verifier,
          );
          if (!isAllowed(account)) return redirect("/admin");
          const session = random();
          await database().start(session, account);
          set("session", session, 28800);
          return redirect("/admin");
        } catch {
          return redirect("/admin?retry=1");
        }
      }
      if (params.get("login") === "1") {
        if (!configured) return redirect("/admin");
        const state = random(),
          nonce = random(),
          verifier = random();
        set("login", [state, nonce, verifier].join("."), 600);
        return redirect(authorization(callback, state, nonce, verifier));
      }
      if (
        !configured ||
        !validToken ||
        !isAllowed(await database().account(token))
      )
        return json(401, { configured });
      const pending = await database().list("pending");
      const published = await database().list("public");
      return json(200, { pending, published });
    }
    if (req.method !== "POST") return json(405);
    if (
      req.headers.origin !== origin ||
      req.headers["x-portfolio-action"] !== "moderate"
    )
      return json(403);
    if (
      !configured ||
      !validToken ||
      !isAllowed(await database().account(token))
    )
      return json(401, { configured });
    const action = params.get("action");
    if (action === "logout") {
      await database().logout(token);
      set("session", "", 0);
      return json(200);
    }
    const id = params.get("id");
    if (
      !["approve", "reject", "remove"].includes(action) ||
      !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)
    )
      return json(400);
    return json((await database().moderate(action, id)) ? 200 : 404);
  } catch {
    return json(503);
  }
}
