import { readFileSync } from "node:fs";
import shelf from "./api/shelf.js";
import { defineConfig, type Connect } from "vite";

const appRoutes: Connect.NextHandleFunction = (req, res, next) => {
  if (req.url?.split("?")[0] === "/api/shelf") {
    return shelf(req, res);
  }
  req.url = req.url?.replace(
    /^\/(shelf|lab|projects|credentials|now|map)\/?(?=\?|$)/,
    "/$1/index.html",
  );
  next();
};

function missingPage(preview: boolean): Connect.NextHandleFunction {
  return (req, res, next) => {
    if (
      /^\/(?:(?:(?:lab|shelf|projects|credentials|now|map)\/)?index\.html|404\.html)?$/.test(
        req.url?.split("?")[0] ?? "",
      ) ||
      !["GET", "HEAD"].includes(req.method ?? "") ||
      !req.headers.accept?.includes("text/html")
    )
      return next();
    res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
    res.end(readFileSync(preview ? "dist/404.html" : "404.html"));
  };
}

export default defineConfig({
  appType: "mpa",
  plugins: [
    {
      name: "app-routes",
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
          const site = "https://www.astrospectrum.art/";
          if (description && title)
            html = html.replace(
              "</head>",
              `
            <link rel="canonical" href="${site + slug}">
            <meta property="og:title" content="${title}">
            <meta property="og:type" content="website">
            <meta property="og:url" content="${site + slug}">
            <meta property="og:description" content="${description}">
            <meta property="og:image" content="${site}share/${slug || "home"}.jpg">
            <meta property="og:image:width" content="1200">
            <meta property="og:image:height" content="630">
            <meta name="twitter:card" content="summary_large_image">
          </head>`,
            );
          html = html.replace(
            "</head>",
            `<link rel="stylesheet" href="/src/global.css">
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
          if (!html.includes("<!-- opening -->")) return html;
          return html.replace("<!-- opening -->", () =>
            readFileSync("src/opening/intro.html", "utf8"),
          );
        },
      },
      configureServer(server) {
        server.middlewares.use(appRoutes);
        return () => server.middlewares.use(missingPage(false));
      },
      configurePreviewServer(server) {
        server.middlewares.use(appRoutes);
        return () => server.middlewares.use(missingPage(true));
      },
    },
  ],
  build: {
    rolldownOptions: {
      input: {
        now: "now/index.html",
        map: "map/index.html",
        home: "index.html",
        projects: "projects/index.html",
        credentials: "credentials/index.html",
        missing: "404.html",
        shelf: "shelf/index.html",
        lab: "lab/index.html",
      },
    },
  },
});
