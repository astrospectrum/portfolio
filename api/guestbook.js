import { databaseReason } from "../scripts/database.js";
import { list, submit } from "../scripts/guest-store.js";
export default async function guestbook(req, res) {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  function reply(status, data) {
    res.statusCode = status;
    res.end(JSON.stringify(data));
  }
  try {
    if (req.method === "GET")
      return reply(
        200,
        (await list("public"))
          .slice(0, 100)
          .map(({ date, name, message }) => ({ date, name, message })),
      );
    if (req.method !== "POST") return reply(405, {});
    if (req.headers["content-type"]?.split(";")[0] !== "application/json")
      return reply(415, {});
    if (Number(req.headers["content-length"]) > 4096) return reply(413, {});
    let data;
    try {
      if (req.body !== undefined)
        data = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
      else {
        let body = "";
        req.setEncoding("utf8");
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 4096) return reply(413, {});
        }
        data = JSON.parse(body);
      }
    } catch {
      return reply(400, {});
    }
    if (typeof data?.name !== "string" || typeof data?.message !== "string")
      return reply(400, {});
    const name = data.name.trim(),
      message = data.message.trim();
    if (
      !name ||
      !message ||
      name.length > 50 ||
      message.length > 500 ||
      /[\r\n]/.test(name)
    )
      return reply(400, {});
    const address =
      (process.env.VERCEL
        ? req.headers["x-vercel-forwarded-for"]
        : req.socket?.remoteAddress) || "local";
    if (!(await submit(name, message, String(address)))) return reply(429, {});
    return reply(202, { pending: true });
  } catch (error) {
    console.error("Guestbook unavailable", { reason: databaseReason(error) });
    return reply(503, {});
  }
}
