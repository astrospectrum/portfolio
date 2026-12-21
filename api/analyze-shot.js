import { readFile } from "node:fs/promises";
import { getCache } from "@vercel/functions";
import { createHash } from "node:crypto";
import saved from "../src/shot-cache.json" with { type: "json" };
import sharp from "sharp";
import exifr from "exifr";

const day = 86400;
const model = "gemini-3.1-flash-lite";
const prompt =
  "You are a master cinematographer and computational photography engineer analyzing work for the portfolio 'astrospectrum' ('between code and light'). Analyze the provided photograph and EXIF data. Be concise, insightful, and avoid generic clichés. Return strictly valid JSON matching the requested schema.";
const schema = {
  type: "object",
  additionalProperties: false,
  properties: {
    palette: {
      type: "array",
      minItems: 4,
      maxItems: 5,
      items: { type: "string", pattern: "^#[0-9a-fA-F]{6}$" },
    },
    lighting: { type: "string" },
    composition: { type: "string" },
    technicalNote: { type: "string" },
  },
  required: ["palette", "lighting", "composition", "technicalNote"],
};

const settings = {
  aperture: "FNumber",
  shutterSpeed: "ExposureTime",
  iso: "ISO",
  focalLength: "FocalLength",
};
function normalize(input) {
  const result = {};
  for (const [key, tag] of Object.entries(settings)) {
    const raw = input?.[key] ?? input?.[tag];
    if (!["string", "number"].includes(typeof raw)) continue;
    const value = String(raw)
      .trim()
      .replace(/^f\/?|^iso\s*|\s*(mm|s)$/gi, "");
    if (/^\d{1,7}(?:\.\d{1,9}|\/[1-9]\d{0,6})?$/.test(value))
      result[key] = value;
  }
  return result;
}
function valid(data) {
  return (
    data &&
    Object.keys(data).length === 4 &&
    Array.isArray(data.palette) &&
    [4, 5].includes(data.palette.length) &&
    data.palette.every(
      (c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c),
    ) &&
    schema.required
      .slice(1)
      .every(
        (k) =>
          typeof data[k] === "string" &&
          data[k].trim() &&
          data[k].length <= 800,
      )
  );
}
export function fingerprint(bytes, exifData) {
  return createHash("sha256")
    .update(bytes)
    .update(JSON.stringify(normalize(exifData)))
    .digest("hex");
}

export function cachedAnalysis(entry, hash) {
  return entry?.hash === hash && valid(entry.analysis)
    ? entry.analysis
    : undefined;
}

export async function analyze(bytes, supplied, timeout = 12000) {
  const image = sharp(bytes);
  const { exif } = await image.metadata();
  // Sharp may prefix the TIFF block with the six-byte EXIF identifier.
  const tiff =
    exif?.toString("ascii", 0, 6) === "Exif\0\0" ? exif.subarray(6) : exif;
  const embedded = tiff
    ? await exifr.parse(tiff, Object.values(settings)).catch(() => null)
    : null;
  const metadata = { ...normalize(supplied), ...normalize(embedded) };
  // Re-encoding strips GPS and all other identifying metadata.
  const jpeg = await image
    .rotate()
    .resize({
      width: 768,
      height: 768,
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: 84 })
    .toBuffer();
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/" +
      model +
      ":generateContent",
    {
      method: "POST",
      signal: AbortSignal.timeout(timeout),
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: prompt }] },
        contents: [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType: "image/jpeg",
                  data: jpeg.toString("base64"),
                },
              },
              {
                text:
                  "Return 4 or 5 distinct dominant #RRGGBB colors. Use plain language, at most 30 words per field. Give 1–2 short sentences each on lighting direction, contrast and mood, and on framing and geometry. In one technical sentence connect the supplied exposure settings to the result, or describe visible depth or motion if unavailable. If EXIF is empty, discuss visible depth or motion only. Never mention, infer or guess any missing camera setting. EXIF (shutter in seconds, focal length in mm): " +
                  JSON.stringify(metadata),
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          responseJsonSchema: schema,
          thinkingConfig: { thinkingLevel: "minimal" },
          maxOutputTokens: 450,
        },
      }),
    },
  );
  if (!response.ok) {
    console.warn("Shot analysis provider returned HTTP", response.status);
    throw new Error(response.status === 429 ? "busy" : "provider");
  }
  const body = await response.json();
  const result = JSON.parse(
    body.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "null",
  );
  if (!valid(result)) throw new Error("invalid analysis");
  return result;
}

// POST bodies aren't CDN cache keys. Share successful results via Vercel Runtime
// Cache, and coalesce concurrent requests within each server instance.
const cache = new Map();
const pending = new Map();
let windowEnd = 0,
  calls = 0;
async function lookup(key, bytes, metadata) {
  const shared = process.env.VERCEL ? getCache() : null;
  const hit = await shared?.get(key).catch(() => null);
  if (valid(hit)) return hit;
  if (Date.now() >= windowEnd) {
    windowEnd = Date.now() + 60000;
    calls = 0;
  }
  if (++calls > 12) throw new Error("busy");
  const result = await analyze(bytes, metadata);
  await shared?.set(key, result, { ttl: day }).catch(() => {});
  return result;
}
export default async function analyzeShot(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  const send = (status, value) => {
    res.statusCode = status;
    res.end(JSON.stringify(value));
  };
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(405, { error: "POST required" });
  }
  if (req.headers["content-type"]?.split(";")[0] !== "application/json")
    return send(415, { error: "JSON required" });
  if (Number(req.headers["content-length"]) > 4096)
    return send(413, { error: "Request too large" });
  let body = req.body;
  try {
    if (body === undefined) {
      body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 4096)
          return send(413, { error: "Request too large" });
      }
    }
    if (typeof body === "string") body = JSON.parse(body);
  } catch {
    return send(400, { error: "Invalid JSON" });
  }
  // Only read local portfolio files. Never fetch a client-provided URL.
  const match =
    typeof body?.imageUrl === "string" &&
    /^(?:https:\/\/(?:www\.)?astrospectrum\.art)?(\/lens\/[a-z0-9-]{1,80}\.webp)$/.exec(
      body.imageUrl,
    );
  if (!match) return send(400, { error: "Unknown photograph" });
  try {
    const metadata = normalize(body.exifData);
    const file = match[1];
    const bytes = await readFile(process.cwd() + "/public" + file);
    const hash = fingerprint(bytes, metadata);
    const savedResult = cachedAnalysis(saved[file], hash);
    if (savedResult) {
      res.setHeader("Cache-Control", "public, s-maxage=86400");
      return send(200, savedResult);
    }
    if (!process.env.GEMINI_API_KEY)
      return send(503, { error: "Shot analysis is not configured." });
    const key = "shot-v2:" + hash;
    const entry = cache.get(key);
    let result = entry?.value;
    if (!entry || entry.until <= Date.now()) {
      if (!pending.has(key))
        pending.set(
          key,
          lookup(key, bytes, metadata).finally(() => pending.delete(key)),
        );
      result = await pending.get(key);
      if (cache.size >= 64) cache.delete(cache.keys().next().value);
      cache.set(key, { value: result, until: Date.now() + day * 1000 });
    }
    res.setHeader("Cache-Control", "public, s-maxage=86400");
    send(200, result);
  } catch (error) {
    if (error.code === "ENOENT")
      return send(404, { error: "Unknown photograph" });
    if (error.message === "busy") {
      res.setHeader("Retry-After", "60");
      return send(429, { error: "Analysis is busy. Try again in a minute." });
    }
    send(502, { error: "Analysis unavailable. Please try again." });
  }
}
