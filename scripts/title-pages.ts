import { titleReadingView, escapeHTML as escape } from "./readable-pages.ts";
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { catalog } from "../src/catalog.ts";
import details from "../src/details.json" with { type: "json" };
export const bySlug = new Map(catalog.map((t) => [t.id, t]));
export function titlePage(html: string, id: string) {
  const item = bySlug.get(id)!;
  const info = details[item.title as keyof typeof details];
  if (!info) throw Error("Missing Shelf metadata for " + item.title);
  const title = escape(item.title + " · The Shelf — Sardor Sunatullayev");
  const summary =
    [item.category, info.year, item.rating ? item.rating + "/10" : null]
      .filter(Boolean)
      .join(" · ") +
    " — " +
    info.description;
  const desc = escape(summary);
  const seed = JSON.stringify({ [item.title]: info }).replaceAll(
    "<",
    "\\u003c",
  );
  return html
    .replace(/<article id="reading-view">[\s\S]*?<\/article>/, () =>
      titleReadingView(item.title, summary, id),
    )
    .replace(
      "</head>",
      () => `
      <link rel="preload" as="image" href="/backdrops/${id}.webp" fetchpriority="high">
      <link rel="preload" as="image" href="/posters/${id}.webp" fetchpriority="high">
      <script type="application/json" id="title-data">${seed}</script>
    </head>`,
    )
    .replace(/<title>.*?<\/title>/, () => "<title>" + title + "</title>")
    .replace(
      /((?:name="description"|property="og:description")\s+content=")[^"]+"/g,
      (_, prefix) => prefix + desc + '"',
    )
    .replace(
      /property="og:title" content="[^"]+"/,
      () => 'property="og:title" content="' + title + '"',
    )
    .replaceAll(
      'astrospectrum.art/shelf"',
      "astrospectrum.art/shelf/" + id + '"',
    )
    .replaceAll("/share/shelf.jpg", "/share/titles/" + id + ".jpg");
}
export async function generatePages() {
  const html = readFileSync("dist/shelf/index.html", "utf8");
  if (bySlug.size !== catalog.length) throw Error("Duplicate Shelf URL");
  mkdirSync("dist/share/titles", { recursive: true });
  const queue = [...catalog];
  async function worker() {
    while (queue.length) {
      const { id } = queue.pop()!;
      const dir = "dist/shelf/" + id;
      mkdirSync(dir, { recursive: true });
      writeFileSync(dir + "/index.html", titlePage(html, id));
      await titleImage(id).then((data) =>
        writeFileSync("dist/share/titles/" + id + ".jpg", data),
      );
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
}

export async function titleImage(id: string) {
  const poster = await sharp("public/posters/" + id + ".webp")
    .resize(350, 510)
    .png()
    .toBuffer();
  const bg = "public/backdrops/" + id + ".webp";
  const shadow = Buffer.from(
    '<svg width="1200" height="630"><defs><linearGradient id="fade"><stop stop-color="#080808" stop-opacity=".95"/><stop offset=".7" stop-color="#080808" stop-opacity="0"/></linearGradient></defs><rect width="1200" height="630" fill="url(#fade)"/><rect x="66" y="60" width="6" height="510" fill="#ff4d0a"/></svg>',
  );
  return sharp(existsSync(bg) ? bg : "public/solar.webp")
    .resize(1200, 630)
    .composite([{ input: shadow }, { input: poster, left: 72, top: 60 }])
    .jpeg({ quality: 80 })
    .toBuffer();
}
