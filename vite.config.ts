import admin from "./api/admin.js";
import guestbook from "./api/guestbook.js";
import {
  bySlug,
  generatePages,
  titlePage,
  titleImage,
} from "./scripts/title-pages.ts";
import { readFileSync } from "node:fs";
import shelf from "./api/shelf.js";
import { defineConfig, loadEnv, type Connect } from "vite";

const site = "https://www.astrospectrum.art/";
const pages = {
  admin: "admin/index.html",
  photography: "photography/index.html",
  journal: "journal/index.html",
  archive: "archive/index.html",
  uses: "uses/index.html",
  guestbook: "guestbook/index.html",
  contact: "contact/index.html",
  stats: "stats/index.html",
  now: "now/index.html",
  map: "map/index.html",
  home: "index.html",
  projects: "projects/index.html",
  credentials: "credentials/index.html",
  missing: "404.html",
  shelf: "shelf/index.html",
  art: "art/index.html",
  os: "os/index.html",
  lab: "lab/index.html",
};

function sitemap() {
  const paths = [
    "",
    ...Object.values(pages)
      .filter((file) => file.endsWith("/index.html") && file !== pages.admin)
      .map((file) => file.slice(0, -"/index.html".length)),
    ...Array.from(bySlug.keys(), (id) => "shelf/" + id),
  ];
  const entries = paths.map((path) => {
    const url = new URL(path, site).href.replaceAll("&", "&amp;");
    return `  <url><loc>${url}</loc></url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join("\n")}
</urlset>
`;
}

function serverEnv(mode: string) {
  const env = loadEnv(mode, process.cwd(), [
    "DATABASE_URL",
    "POSTGRES_URL",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "ADMIN_ORIGIN",
  ]);
  for (const key of [
    "DATABASE_URL",
    "POSTGRES_URL",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "ADMIN_ORIGIN",
  ])
    if (env[key]) process.env[key] ??= env[key];
}
const appRoutes =
  (preview: boolean): Connect.NextHandleFunction =>
  (req, res, next) => {
    if (!preview && req.url?.split("?")[0] === "/sitemap.xml") {
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.end(sitemap());
      return;
    }
    if (req.url?.split("?")[0] === "/api/admin") return admin(req, res);
    if (req.url?.split("?")[0] === "/api/guestbook") {
      process.env.PORTFOLIO_LOCAL = "1";
      return guestbook(req, res);
    }
    if (req.url?.split("?")[0] === "/api/shelf") {
      return shelf(req, res);
    }
    const image = req.url?.match(
      /^\/share\/titles\/([a-z0-9-]+)\.jpg(?:\?|$)/,
    )?.[1];
    if (!preview && image && bySlug.has(image)) {
      titleImage(image)
        .then((data) => {
          res.setHeader("Content-Type", "image/jpeg");
          res.end(data);
        })
        .catch(next);
      return;
    }
    const title = req.url?.match(/^\/shelf\/([a-z0-9-]+)\/?(?:\?|$)/)?.[1];
    if (title && bySlug.has(title)) {
      req.url = req.url!.replace(
        /^\/shelf\/[a-z0-9-]+\/?/,
        preview ? "/shelf/" + title + "/index.html" : "/shelf/index.html",
      );
      return next();
    }
    req.url = req.url?.replace(
      /^\/(admin|art|os|photography|journal|archive|uses|guestbook|contact|stats|shelf|lab|projects|credentials|now|map)\/?(?=\?|$)/,
      "/$1/index.html",
    );
    next();
  };

function missingPage(
  preview: boolean,
  transform?: (html: string) => Promise<string>,
): Connect.NextHandleFunction {
  return (req, res, next) => {
    if (
      bySlug.has(
        req.url?.match(/^\/shelf\/([a-z0-9-]+)\/index\.html(?:\?|$)/)?.[1] ??
          "",
      ) ||
      /^\/(?:(?:(?:admin|art|os|photography|journal|archive|uses|guestbook|contact|stats|lab|shelf|projects|credentials|now|map)\/)?index\.html|404\.html)?$/.test(
        req.url?.split("?")[0] ?? "",
      ) ||
      !["GET", "HEAD"].includes(req.method ?? "") ||
      !req.headers.accept?.includes("text/html")
    )
      return next();
    res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
    const html = readFileSync(preview ? "dist/404.html" : "404.html", "utf8");
    if (transform)
      transform(html)
        .then((page) => res.end(page))
        .catch(() => res.end(html));
    else res.end(html);
  };
}

export default defineConfig({
  appType: "mpa",
  plugins: [
    {
      name: "app-routes",
      generateBundle() {
        this.emitFile({ type: "asset", fileName: "sitemap.xml", source: sitemap() });
      },
      writeBundle: generatePages,
      transformIndexHtml: {
        order: "pre",
        handler(html, context) {
          const title = html.match(/<title>(.*?)<\/title>/)?.[1];
          const description = html.match(
            /name="description"\s+content="([^"]+)"/,
          )?.[1];
          const slug = context.path
            .split("/")
            .filter(Boolean)
            .filter((part) => part !== "index.html")
            .join("/");
          const share =
            (
              {
                photography: "map",
                stats: "shelf",
                contact: "home",
                uses: "projects",
                journal: "map",
                guestbook: "home",
                archive: "home",
              } as Record<string, string>
            )[slug] ||
            slug ||
            "home";
          if (description && title)
            html = html.replace(
              "</head>",
              `
            <link rel="canonical" href="${site + slug}">
            <meta property="og:title" content="${title}">
            <meta property="og:type" content="website">
            <meta property="og:url" content="${site + slug}">
            <meta property="og:description" content="${description}">
            <meta property="og:image" content="${site}share/${share}.jpg">
            <meta property="og:image:width" content="1200">
            <meta property="og:image:height" content="630">
            <meta name="twitter:card" content="summary_large_image">
          </head>`,
            );
          html = html.replace(
            "</head>",
            `<script type="module" src="/src/site.ts"></script>
            <link rel="stylesheet" href="/src/global.css">
          <script>
            const root=document.documentElement;
            try{root.classList.toggle("lite",localStorage.getItem("portfolio-lite")==="on")}catch{}
            if (!root.classList.contains("lite")) {
              const transitions = document.createElement("style");
              transitions.media = "(prefers-reduced-motion: no-preference)";
              transitions.textContent = "@view-transition { navigation: auto; }";
              document.head.append(transitions);
            }
            root.classList.add("loading");
            addEventListener("DOMContentLoaded",()=>root.classList.remove("loading"),{once:true});
            addEventListener("pageshow",()=>root.classList.remove("loading"));
          </script></head>`,
          );
          const id = context.originalUrl?.match(/^\/shelf\/([a-z0-9-]+)/)?.[1];
          if (id && bySlug.has(id)) return titlePage(html, id);
          if (!html.includes("<!-- opening -->")) return html;
          return html.replace("<!-- opening -->", () =>
            readFileSync("src/opening/intro.html", "utf8"),
          );
        },
      },
      configureServer(server) {
        serverEnv(server.config.mode);
        server.middlewares.use(appRoutes(false));
        return () =>
          server.middlewares.use(
            missingPage(false, (html) =>
              server.transformIndexHtml("/404.html", html),
            ),
          );
      },
      configurePreviewServer(server) {
        serverEnv(server.config.mode);
        server.middlewares.use(appRoutes(true));
        return () => server.middlewares.use(missingPage(true));
      },
    },
  ],
  build: {
    rolldownOptions: {
      input: pages,
    },
  },
});
