import { database, connection, digest } from "../scripts/database.js";
import { isAllowed } from "../scripts/google.js";
import { body } from "../scripts/content.js";
import { dateOK, valid } from "../scripts/diary.js";
export function mailReady() {
  const e = process.env;
  return !!(
    e.RESEND_API_KEY &&
    e.JOURNAL_FROM &&
    e.CRON_SECRET &&
    isAllowed(digest(e.JOURNAL_TO?.trim().toLowerCase() || ""))
  );
}
export default async function diary(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Robots-Tag", "noindex");
  const send = (code, value = {}) => {
    res.writeHead(code, { "Content-Type": "application/json" });
    res.end(JSON.stringify(value));
  };
  try {
    const host = req.headers.host;
    const local =
      !process.env.VERCEL && /^(localhost|127\.0\.0\.1):\d+$/.test(host);
    const origin = local
      ? "http://" + host
      : new URL(
          process.env.ADMIN_ORIGIN?.trim() || "https://www.astrospectrum.art",
        ).origin;
    if (!local && "https://" + host !== origin) return send(403);
    const cookie = (local ? "" : "__Host-") + "portfolio-session=";
    const token = req.headers.cookie
      ?.split(/;\s*/)
      .find((x) => x.startsWith(cookie))
      ?.slice(cookie.length);
    const configured = !!(
      connection() && process.env.GOOGLE_CLIENT_SECRET?.trim()
    );
    if (
      !configured ||
      !/^[\w-]{43}$/.test(token || "") ||
      !isAllowed(await database().account(token))
    )
      return send(401, { configured });
    if (req.method === "GET") {
      const p = new URL(req.url, origin).searchParams,
        from = p.get("from"),
        to = p.get("to");
      if (
        !dateOK(from) ||
        !dateOK(to) ||
        from > to ||
        Date.parse(to) - Date.parse(from) > 31 * 86400000
      )
        return send(400);
      return send(200, {
        rows: await database().diaryRead(from, to),
        mail: mailReady(),
      });
    }
    if (req.method !== "POST") return send(405);
    if (
      req.headers.origin !== origin ||
      req.headers["x-portfolio-action"] !== "diary"
    )
      return send(403);
    const { key, revision, data } = (await body(req, 96000)) || {};
    if (!Number.isInteger(revision) || revision < 0 || !valid(key, data))
      return send(400);
    const saved = await database().diarySave(key, revision, data);
    return saved ? send(200, { revision: saved }) : send(409);
  } catch {
    return send(503);
  }
}
