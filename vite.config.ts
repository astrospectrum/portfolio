import { browserCache } from "./scripts/browser-cache.ts";
import { escapeHTML, withReadingView } from "./scripts/readable-pages.ts";
import vercel from "./vercel.json" with {type:"json"};
import contentApi from "./api/content.js";
import analyzeShot from "./api/analyze-shot.js";
import sharp from "sharp";
import { wallPreviews } from "./scripts/wall-previews.ts";
import { featured, photos } from "./src/photos.ts";
import { length as trackLength } from "./src/camera/layout.ts";
import admin from "./api/admin.js";
import diary from "./api/diary.js";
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
  "photography-rooms":"photography/rooms/index.html",
  "behind":"behind/index.html",
  admin: "admin/index.html",
  diary: "diary/index.html",
  credits:"credits/index.html",updates:"updates/index.html",
  photography: "photography/index.html",
  uses: "uses/index.html",
  guestbook: "guestbook/index.html",
  contact: "contact/index.html",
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
    ...routes.filter((route) => !["admin","diary","credits","behind"].includes(route)),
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
    "JOURNAL_TO","JOURNAL_FROM","RESEND_API_KEY","CRON_SECRET",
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
    if(path==="/api/content")return contentApi(req,res);
    if (path === "/api/admin") return admin(req, res);
    if (path === "/api/diary") return diary(req, res);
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
    const redirect = vercel.redirects.find(r=>r.source===path?.replace(/\/$/,""));
    if(redirect){
      res.writeHead(308,{Location:redirect.destination});
      res.end();
      return;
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
    wallPreviews(),
    browserCache(),
    {
      name: "first-screen-styles",
      transformIndexHtml: {
        order: "post",
        async handler(html, { path, bundle }) {
          if (!["/index.html", "/shelf/index.html"].includes(path)) return;
          if (path === "/index.html") {
            // Pre-blur once at build time instead of filtering a full viewport
            // on every frame. Both layers use the same crop as the original.
            const dawn = await sharp("public/ridge.avif")
              .resize(144)
              .blur(0.85)
              .webp({ quality: 86 })
              .toBuffer();
            html = html.replace("</head>", `<style>:root{--ridge-dawn:url("data:image/webp;base64,${dawn.toString("base64")}")}</style></head>`);
          }
          if (!bundle) return html;
          // Preserve Vite's cascade order and absolute, hashed font URLs.
          return html.replace(
            /<link rel="stylesheet" crossorigin href="\/([^"]+\.css)">/g,
            (tag, file) => {
              const css = bundle[file];
              return css?.type === "asset" ? `<style>${css.source}</style>` : tag;
            },
          );
        },
      },
    },
    {
      name: "photo-previews",
      // Keep the unedited camera roll out of production, including unused files.
      writeBundle(options) {
        cpSync("public",options.dir!,{recursive:true,filter:file=>file!=="public/images"});
      },
      apply: "build",
      async generateBundle() {
        const sun = await sharp("public/solar.webp").avif({ quality: 63 }).toBuffer();
        this.emitFile({ type: "asset", fileName: "preview/home/solar.avif", source: sun });
        for (const file of ["art/night", "os/dusk", "lab/0", "sardor-tree"]) {
          for (const width of [640, 960]) {
            const source = await sharp("public/" + file + ".webp")
              .resize({ width })
              .webp({ quality: 86 })
              .toBuffer();
            this.emitFile({ type: "asset", fileName: `preview/${width}/${file}.webp`, source });
          }
        }
        const preview = "previews/astrospectrum.webp";
        this.emitFile({
          type: "asset",
          fileName: "preview/760/" + preview,
          source: await sharp("public/" + preview)
            .resize({width: 760})
            .webp({quality: 87})
            .toBuffer(),
        });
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
        if (context.path === "/index.html") {
          html = html.replace(/data-src="(\/(?:posters\/[^"]+|art\/night|os\/dusk|lab\/0|sardor-tree)\.webp)"/g,
            (attribute, path: string) => {
              if (path.startsWith("/posters/"))
                return `${attribute} data-srcset="/preview/288${path} 288w, ${path} 500w" sizes="(max-width:850px) 28vw, 16vw"`;
              const widths: Record<string, number> = {
                "/art/night.webp": 1536, "/os/dusk.webp": 1672,
                "/lab/0.webp": 1024, "/sardor-tree.webp": 1200,
              };
              return `${attribute} data-srcset="/preview/640${path} 640w, /preview/960${path} 960w, ${path} ${widths[path]}w" sizes="(max-width:850px) 90vw, 44vw"`;
            });
        }
        if (context.path==="/index.html") html=html.replace(/data-src="(\/previews\/astrospectrum\.webp)"/g,'data-srcset="/preview/760$1 760w, $1 1440w" sizes="(max-width:760px) 72vw, 34vw" data-src="$1"');
        if (context.path === "/photography/index.html") {
          return html.replace('<p id="photo-count" role="status"></p>',
            `<p id="photo-count" role="status">${photos.length} photographs</p>`,
          ).replaceAll(
            'src="/lens/northbound.webp"',
            'srcset="/preview/540/lens/northbound.webp 540w, /preview/960/lens/northbound.webp 960w, /lens/northbound.webp 1280w" sizes="100vw" src="/lens/northbound.webp"',
          );
        }
        if (context.path === "/projects/index.html") {
          // The front print also supplies the full-bleed backdrop.
          return html.replace(
            /<img src="(\/lens\/(?:bloom|long-shadows|blue-hour)\.webp)"/g,
            (_, src: string) => {
              const width = photos.find(photo => photo.src === src)!.width;
              return `<img srcset="/preview/540${src} 540w, /preview/960${src} 960w, ${src} ${width}w" sizes="(max-width: 800px) 29vw, 17vw" src="${src}"`;
            },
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
          if (context.path === "/diary/index.html") return html;
          const title = html.match(/<title>(.*?)<\/title>/)?.[1];
          const description = html.match(
            /name="description"\s+content="([^"]+)"/,
          )?.[1];
          const slug = context.path
            .split("/")
            .filter(Boolean)
            .filter((part) => part !== "index.html")
            .join("/");
          if (context.path === "/index.html") {
            const first = featured[0];
            html = html
              .replace("<!-- lens-distance -->", `<style>.pinned-lens .lens-track{height:calc(100dvh + ${trackLength}svh)}</style>`)
              .replace("<!-- first-exposure -->", () =>
                `<span class="micro">${escapeHTML(first.location)}</span>
                <h3>${escapeHTML(first.title)}</h3>
                <p>${escapeHTML(first.note)}</p>`,
              );
          }
          html = withReadingView(html, slug);
          const share =
            (
              {
                photography: "map",
                "photography/rooms":"map",
                behind:"home",credits:"home",updates:"home",
                contact: "home",
                uses: "projects",
                guestbook: "home",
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
            let entryPoint=[.5,.5], preview;
            addEventListener("click",e=>{
              const a=e.target.closest?.("a[href]");
              if(!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              entryPoint=e.detail?[e.clientX/innerWidth,e.clientY/innerHeight]:[.5,.5];
              preview=a.querySelector(".print-cover") || a.closest(".world-screen");
              if(a.closest(".world-item.current"))preview=a.closest(".world-index")?.querySelector(".world-screen");
              if(preview) preview.dataset.expand=a.href;
            },true);
            addEventListener("pageswap", ({viewTransition,activation}) => {
              if (!viewTransition) return;
              if (skipMotion()) return skip(viewTransition);
              try{
                const back=activation.navigationType==="traverse" && activation.entry.index<activation.from.index;
                const id="origin-"+(back?activation.from:activation.entry).key;
                if(!back)sessionStorage.setItem(id,JSON.stringify(entryPoint));
                sessionStorage.setItem("passage-point",JSON.stringify({point:JSON.parse(sessionStorage.getItem(id)||"[0.5,0.5]"),back,url:activation.entry.url}));
              }catch{}
              const screen=preview || document.querySelector(".portal-preview[data-expand],.product[data-expand],.window[data-expand]");
              if(screen?.dataset.expand && activation?.entry.url===screen.dataset.expand){
                try{
                  sessionStorage.setItem("world-arrival",JSON.stringify({url:activation.entry.url,time:Date.now()}));
                  screen.style.viewTransitionName="world";
                  viewTransition.finished.finally(()=>{
                    screen.style.viewTransitionName="";
                    delete screen.dataset.expand;
                  });
                }catch{}
              }
            });
            // pagereveal can precede deferred module evaluation. Give the
            // live canvas its own layer before the browser takes snapshots.
            addEventListener("pagereveal", ({viewTransition: transition}) => {
              if (!transition) return;
              if (skipMotion()) return skip(transition);
              try {
                const key="world-arrival";
                const portal=JSON.parse(sessionStorage.getItem(key)||"null");
                sessionStorage.removeItem(key);
                if(portal && portal.url===location.href && Date.now()-portal.time<8000){
                  const target=document.createElement("div");
                  target.style.cssText="position:fixed;inset:0;pointer-events:none;view-transition-name:world";
                  document.body.append(target);
                  root.classList.add("world-arrival");
                  transition.finished.finally(()=>{target.remove();root.classList.remove("world-arrival")});
                  return;
                }
              }catch{}
              const layer = document.createElement("canvas");
              layer.id = "passage";
              try{
                const data=JSON.parse(sessionStorage.getItem("passage-point"));
                sessionStorage.removeItem("passage-point");
                if(data?.url===location.href){
                  const [x,y]=data.point;
                  root.style.setProperty("--portal",x*100+"% "+y*100+"%");
                  root.style.setProperty("--shift-x",(x-.5)*10+"vw");
                  root.style.setProperty("--shift-y",(y-.5)*10+"vh");
                  if(data.back){root.classList.add("retracing");layer.dataset.back="1"}
                }
              }catch{}
              transition.finished.finally(()=>root.classList.remove("retracing"));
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
