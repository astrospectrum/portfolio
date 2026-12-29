import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { catalog } from "../src/catalog.ts";
import { favorites, watching, watchlist } from "../src/collection.ts";
import details from "../src/details.json" with { type: "json" };
import config from "../vercel.json" with { type: "json" };
import { photos } from "../src/photos.ts";

const problems = new Set();
const origin = "https://www.astrospectrum.art";
const redirects = new Map(
  config.redirects.map((r) => [r.source, r.destination]),
);
function check(value, page) {
  if (value.startsWith("#")) return;
  const url = new URL(value, origin + "/" + page);
  if (url.origin !== origin || url.pathname.startsWith("/api/")) return;
  const path = decodeURIComponent(url.pathname);
  const file = "dist" + path;
  if (redirects.has(path)) return;
  if (
    !(existsSync(file) && statSync(file).isFile()) &&
    !existsSync(file + "/index.html")
  )
    problems.add("Missing " + path + " in " + page);
}
for (const path of redirects.values()) check(path, "vercel.json");
const files = readdirSync("dist", { recursive: true });
for (const page of files.filter(
  (f) => f.endsWith(".html") || f.endsWith(".css"),
)) {
  const source = readFileSync("dist/" + page, "utf8").replace(
    /<script\b[^>]*>[\s\S]*?<\/script>/gi,
    (tag) => tag.split(">")[0] + ">",
  );
  const resources = source
    .replace(/@supports[^{]*\{/gi, "")
    .replace(/url\("data:[^"]*"\)/gi, "");
  for (const [, url] of resources.matchAll(
    /(?:\s(?:data-)?(?:href|src|poster)=["']|\burl\(["']?)([^"')\s]+)/gi,
  ))
    check(url, page);
  for (const [, candidates] of source.matchAll(/\ssrcset="([^"]+)"/gi))
    for (const candidate of candidates.split(","))
      check(candidate.trim().split(/\s/)[0], page);
}
for (const photo of photos) {
  check(photo.src, photo.title);
  check(photo.src.replace("/lens/", "/thumbs/"), photo.title);
  for (const size of [540, 960])
    check("/preview/" + size + photo.src, photo.title);
}
const ids = new Set();
for (const { id, title } of catalog) {
  if (ids.has(id)) problems.add("Duplicate slug " + id);
  ids.add(id);
  for (const url of [
    "/posters/" + id + ".webp",
    "/backdrops/" + id + ".webp",
    "/preview/288/posters/" + id + ".webp",
    "/preview/440/posters/" + id + ".avif",
    "/shelf/" + id,
  ])
    check(url, "catalog");
  const d = details[title];
  if (
    !d?.genres?.length ||
    !d.description?.trim() ||
    !Number.isInteger(d.year) ||
    !d.trailer
  )
    problems.add("Incomplete details for " + title);
}
for (const title of [...favorites, ...watching, ...watchlist])
  if (!catalog.some((item) => item.title === title))
    problems.add("Missing title " + title);
if (problems.size) throw Error([...problems].join("\n"));
console.log(
  "Checked local links, assets,",
  catalog.length,
  "titles and",
  photos.length,
  "photographs",
);
