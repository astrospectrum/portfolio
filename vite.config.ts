import analyzeShot from "./api/analyze-shot.js";
import sharp from "sharp";
import { photos } from "./src/photos.ts";
import admin from "./api/admin.js";
import guestbook from "./api/guestbook.js";
import {
  bySlug,
  generatePages,
  titlePage,
  titleImage,
} from "./scripts/title-pages.ts";
import { cpSync,readFileSync } from "node:fs";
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

// Use the build inputs for local routing, 404 handling and the sitemap.
const pageFiles = new Set(Object.values(pages).map((file) => "/" + file));
const routes = Object.values(pages)
  .filter((file) => file.endsWith("/index.html"))
  .map((file) => file.slice(0, -"/index.html".length));
const pageRoute = new RegExp("^/(" + routes.join("|") + ")/?(?=\\?|$)");

function sitemap() {
  const paths = [
    "",
    ...routes.filter((route) => route !== "admin"),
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
  const keys = [
    "GEMINI_API_KEY",
    "DATABASE_URL",
    "POSTGRES_URL",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "ADMIN_ORIGIN",
  ];
  const env = loadEnv(mode, process.cwd(), keys);
  for (const key of keys) if (env[key]) process.env[key] ??= env[key];
}
const appRoutes =
  (preview: boolean): Connect.NextHandleFunction =>
  (req, res, next) => {
    const path = req.url?.split("?")[0];
    if (!preview && path === "/sitemap.xml") {
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.end(sitemap());
      return;
    }
    if (path === "/api/analyze-shot") return analyzeShot(req, res);
    if (path === "/api/admin") return admin(req, res);
    if (path === "/api/guestbook") {
      process.env.PORTFOLIO_LOCAL = "1";
      return guestbook(req, res);
    }
    if (path === "/api/shelf") {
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
    req.url = req.url?.replace(pageRoute, "/$1/index.html");
    next();
  };

function missingPage(
  preview: boolean,
  transform?: (html: string) => Promise<string>,
): Connect.NextHandleFunction {
  return (req, res, next) => {
    const path = req.url?.split("?")[0] ?? "/";
    if (
      path === "/" ||
      pageFiles.has(path) ||
      bySlug.has(
        path.match(/^\/shelf\/([a-z0-9-]+)\/index\.html$/)?.[1] ?? "",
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
      name: "photo-previews",
      // Keep the unedited camera roll out of production, including unused files.
      writeBundle(options) {
        cpSync("public",options.dir!,{recursive:true,filter:file=>file!=="public/images"});
      },
      apply: "build",
      async generateBundle() {
        for (const photo of photos) {
          for (const width of [540, 960]) {
            const source = await sharp("public" + photo.src)
              .resize({ width,withoutEnlargement:true })
              .webp({ quality: 88 })
              .toBuffer();
            this.emitFile({
              type: "asset",
              fileName: "preview/" + width + photo.src,
              source,
            });
          }
        }
      },
      transformIndexHtml(html, context) {
        if (context.path === "/projects/index.html") {
          // The front print also supplies the full-bleed backdrop.
          return html.replace(
            /<img src="(\/lens\/(?:long-shadows|blue-hour)\.webp)"/g,
            '<img srcset="/preview/540$1 540w, /preview/960$1 960w, $1 1920w" sizes="(max-width: 800px) 65vw, 40vw" src="$1"',
          );
        }
        return html.replace(
          '<img src="/lens/silhouette.webp"',
          '<img srcset="/preview/960/lens/silhouette.webp 960w, /lens/silhouette.webp 1920w" sizes="90vw" src="/lens/silhouette.webp"',
        );
      },
    },
    {
      name: "app-routes",
      generateBundle() {
        this.emitFile({
          type: "asset",
          fileName: "sitemap.xml",
          source: sitemap(),
        });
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
            <style>@view-transition { navigation: auto; }</style>
          <script>
            const root=document.documentElement;
            try{root.classList.toggle("lite",localStorage.getItem("portfolio-lite")==="on")}catch{}
            // Keep the browser opt-in consistent across pages even when the
            // visitor changes Lite mode or motion settings during navigation.
            const skipMotion = () => window !== top || root.classList.contains("lite") ||
              matchMedia("(prefers-reduced-motion: reduce)").matches;
            function skip(transition) {
              transition.ready.catch(() => {});
              transition.skipTransition();
            }
            addEventListener("pageswap", ({viewTransition}) => {
              if (viewTransition && skipMotion()) skip(viewTransition);
            });
            // pagereveal can precede deferred module evaluation. Give the
            // live canvas its own layer before the browser takes snapshots.
            addEventListener("pagereveal", ({viewTransition: transition}) => {
              if (!transition) return;
              if (skipMotion()) return skip(transition);
              const layer = document.createElement("canvas");
              layer.id = "passage";
              layer.setAttribute("aria-hidden", "true");
              root.classList.add("arriving");
              (document.body || root).append(layer);
              transition.finished.finally(() => {
                layer.remove();
                if (!document.getElementById("passage")) root.classList.remove("arriving");
              });
              transition.ready.then(() => {
                layer.dataset.start = performance.now();
                dispatchEvent(new Event("passage-ready"));
              }, () => {});
            });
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
    copyPublicDir:false,
    rolldownOptions: {
      input: pages,
    },
  },
});
