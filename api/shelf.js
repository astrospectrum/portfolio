import details from "../src/details.json" with { type: "json" };

const body = JSON.stringify(details);

/** Shared by Vite middleware and the Vercel Node.js function. */
export default function shelf(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    res.statusCode = 405;
    return res.end(JSON.stringify({ error: "Method not allowed" }));
  }
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300");
  res.end(req.method === "HEAD" ? undefined : body);
}
