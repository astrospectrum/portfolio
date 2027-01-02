import { body, content } from "../scripts/content.js";
import { connection, database, databaseReason } from "../scripts/database.js";
import {
  authorization,
  googleAccount,
  isAllowed,
  random,
} from "../scripts/google.js";

// Only report known, non-sensitive categories. Provider and database errors
// may contain the entire request, including credentials.
function loginFailure(stage, error) {
  const code = error?.code;
  const known = [
    "invalid_client",
    "invalid_grant",
    "redirect_uri_mismatch",
    "ERR_JWKS_TIMEOUT",
    "ERR_JOSE_GENERIC",
    "ERR_JWT_CLAIM_VALIDATION_FAILED",
    "ERR_JWKS_NO_MATCHING_KEY",
    "ERR_JWT_EXPIRED",
    "ERR_JWS_SIGNATURE_VERIFICATION_FAILED",
    "ETIMEDOUT",
  ];
  const reason =
    stage === "database"
      ? databaseReason(error)
      : known.includes(code)
        ? code
        : error?.name === "TimeoutError"
          ? "timeout"
          : "unknown";
  console.error("Admin sign-in failed", { stage, reason });
  if (stage === "database")
    return reason === "invalid_url" ? "database-url" : "database";
  if (reason === "invalid_client" || reason === "redirect_uri_mismatch")
    return "configuration";
  if (reason.startsWith("ERR_J")) return "verification";
  return "google";
}

export default async function admin(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Robots-Tag", "noindex");
  const cookies = [];
  function redirect(path) {
    if (cookies.length) res.setHeader("Set-Cookie", cookies);
    res.writeHead(303, { Location: path });
    res.end();
  }
  function json(status, data = {}) {
    if (cookies.length) res.setHeader("Set-Cookie", cookies);
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  }
  try {
    const local =
      !process.env.VERCEL &&
      /^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host);
    const origin = local
      ? "http://" + req.headers.host
      : new URL(
          process.env.ADMIN_ORIGIN?.trim() || "https://www.astrospectrum.art",
        ).origin;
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
    const configured = !!(
      connection() && process.env.GOOGLE_CLIENT_SECRET?.trim()
    );
    const authenticated = async () =>
      configured && validToken && isAllowed(await database().account(token));
    if (req.method === "GET") {
      if (params.has("code") || params.has("error")) {
        const [state, nonce, verifier, destination] = (get("login") || "").split(".");
        set("login", "", 0);
        if (params.has("error")) return redirect("/admin");
        if (
          !configured ||
          !state ||
          !nonce ||
          !verifier ||
          state !== params.get("state") ||
          !params.get("code")
        )
          return redirect("/admin?retry=expired");
        let stage = "google";
        try {
          const account = await googleAccount(
            callback,
            params.get("code"),
            nonce,
            verifier,
          );
          if (!isAllowed(account)) return redirect("/admin");
          stage = "database";
          const session = random();
          await database().start(session, account);
          set("session", session, 28800);
        } catch (error) {
          return redirect("/admin?retry=" + loginFailure(stage, error));
        }
        return redirect(destination === "diary" ? "/diary" : "/admin#signed-in");
      }
      if (params.get("login") === "1") {
        if (!configured) return redirect("/admin");
        const state = random(),
          nonce = random(),
          verifier = random();
        set("login", [state, nonce, verifier].join(".") + (params.get("next")==="diary" ? ".diary" : ""), 600);
        return redirect(authorization(callback, state, nonce, verifier));
      }
      // Opening the sign-in page is a normal signed-out state. The queue
      // itself still requires a verified session, as does every action.
      if (params.get("session") === "1")
        return json(200, { configured, authenticated: await authenticated() });
      if (!(await authenticated())) return json(401, { configured });
      if (params.has("dashboard")) {
        const [entries, stats] = await Promise.all([
          database().content(),
          database().stats(),
        ]);
        return json(200, { entries, stats });
      }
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
    if (!(await authenticated())) return json(401, { configured });
    const action = params.get("action");
    if (action === "logout") {
      await database().logout(token);
      set("session", "", 0);
      return json(200);
    }
    if (action === "save") {
      const item = content(await body(req, 3000000));
      if (!item) return json(400);
      if (item.remove) await database().remove(item.kind, item.id);
      else {
        if (
          item.kind === "photos" &&
          !item.image &&
          !(await database().image(item.id))
        )
          return json(400);
        await database().save(item.kind, item.id, item.value, item.image);
      }
      return json(200);
    }
    const id = params.get("id");
    if (
      action === "reply" &&
      /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)
    ) {
      const data = await body(req);
      if (typeof data?.text !== "string" || data.text.length > 1000)
        return json(400);
      return json((await database().reply(id, data.text.trim())) ? 200 : 404);
    }
    if (
      !["approve", "reject", "remove"].includes(action) ||
      !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)
    )
      return json(400);
    return json((await database().moderate(action, id)) ? 200 : 404);
  } catch (error) {
    console.error("Admin request failed", { reason: databaseReason(error) });
    return json(503);
  }
}
