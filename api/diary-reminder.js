import { database } from "../scripts/database.js";
import { today, missing, defaults } from "../scripts/diary.js";
import { mailReady } from "./diary.js";
export default async function remind(req, res) {
  res.setHeader("Cache-Control", "no-store");
  function end(code) {
    res.writeHead(code);
    res.end();
  }
  const e = process.env;
  if (
    req.method !== "GET" ||
    !e.CRON_SECRET ||
    req.headers.authorization !== "Bearer " + e.CRON_SECRET
  )
    return end(403);
  if (!mailReady()) return end(503);
  try {
    const day = today(),
      rows = await database().diaryRead(day, day);
    const prefs = rows.find((x) => x.key === "settings")?.data ?? defaults;
    const gaps = missing(day, rows.find((x) => x.key === day)?.data, prefs);
    if (!prefs.email || !gaps.length) return end(204);
    const origin = new URL(
      e.ADMIN_ORIGIN?.trim() || "https://www.astrospectrum.art",
    ).origin;
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + e.RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": "diary-" + day,
      },
      body: JSON.stringify({
        from: e.JOURNAL_FROM,
        to: [e.JOURNAL_TO.trim()],
        subject: "A moment for your journal · " + day,
        text:
          "Still open today: " +
          gaps.join(", ") +
          ". Log what happened, or move a plan to another day.\n\n" +
          origin +
          "/diary",
      }),
      signal: AbortSignal.timeout(8000),
    });
    return end(response.ok ? 204 : 502);
  } catch {
    return end(503);
  }
}
