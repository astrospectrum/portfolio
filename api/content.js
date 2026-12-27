import { connection, database, databaseReason } from "../scripts/database.js";
const pages = new Set([
  "/",
  "/projects",
  "/photography",
  "/map",
  "/art",
  "/shelf",
  "/lab",
  "/guestbook",
  "/uses",
  "/os",
  "/contact",
  "/credentials",
]);
export default async function handler(req, res) {
  const params = new URL(req.url, "http://localhost").searchParams;
  const kind = params.get("kind"),
    image = params.get("image");
  res.setHeader("Cache-Control", "no-store");
  function send(code, value = []) {
    res.statusCode = code;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(value));
  }
  try {
    if (!connection()) return send(process.env.VERCEL ? 503 : 200);
    if (req.method === "POST") {
      const page = params.get("view");
      if (
        !pages.has(page) ||
        req.headers["x-page-view"] !== "1" ||
        req.headers["sec-fetch-site"] === "cross-site"
      )
        return send(400);
      await database().visit(page, req.headers["x-new-visit"] === "1");
      return send(200);
    }
    if (req.method !== "GET") return send(405);
    if (image && /^[a-z0-9-]{1,120}$/.test(image)) {
      const data = await database().image(image);
      if (!data) return send(404);
      res.setHeader("Content-Type", "image/webp");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "public,max-age=3600");
      return res.end(Buffer.from(data.split(",")[1], "base64"));
    }
    if (!["shelf", "now", "photos", "journal"].includes(kind)) return send(400);
    return send(200, await database().content(kind));
  } catch (error) {
    console.error("Content unavailable", databaseReason(error));
    return send(503);
  }
}
