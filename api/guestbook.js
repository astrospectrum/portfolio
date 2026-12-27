import { body, link } from "../scripts/content.js";
import { database } from "../scripts/database.js";
import { databaseReason } from "../scripts/database.js";
import { list, submit, usesLocalFiles } from "../scripts/guest-store.js";
export default async function guestbook(req, res) {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  function reply(status, data) {
    res.statusCode = status;
    res.end(JSON.stringify(data));
  }
  try {
    if (usesLocalFiles()) res.setHeader("X-Guestbook-Storage", "local");
    if (
      req.method === "GET" &&
      new URL(req.url || "/", "http://localhost").searchParams.get("sky") ===
        "1"
    )
      return reply(
        200,
        (await list("public")).map(({ id, name, message, date, reply }) => ({
          id,
          name,
          message,
          date,
          reply,
        })),
      );
    if (req.method === "GET")
      return reply(
        200,
        (await list("public"))
          .slice(0, 100)
          .map(({ id, date, name, message, profile, reply, hearts }) => ({
            id,
            date,
            name,
            message,
            profile,
            reply,
            hearts,
          })),
      );
    if (req.method !== "POST") return reply(405, {});
    const data = await body(req, 16000);
    const address = String(
      (process.env.VERCEL
        ? req.headers["x-vercel-forwarded-for"]
        : req.socket?.remoteAddress) || "local",
    );
    if (
      data?.heart &&
      req.headers["x-reaction"] === "heart" &&
      /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(data.heart)
    ) {
      if (usesLocalFiles()) return reply(503, {});
      const hearts = await database().heart(data.heart, address);
      return reply(hearts ? 200 : 429, { hearts });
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
    const website = link(data.website),
      avatar = link(data.avatar),
      ink = data.ink ?? [];
    if (
      website === undefined ||
      avatar === undefined ||
      !Array.isArray(ink) ||
      ink.length > 800 ||
      !ink.every(
        (pt) =>
          pt === null ||
          (Array.isArray(pt) &&
            pt.length === 2 &&
            pt.every((n) => Number.isInteger(n) && n >= 0 && n <= 640)),
      )
    )
      return reply(400, {});
    if (!(await submit(name, message, address, { website, avatar, ink })))
      return reply(429, {});
    return reply(202, { pending: true });
  } catch (error) {
    console.error("Guestbook unavailable", { reason: databaseReason(error) });
    return reply(503, {});
  }
}
