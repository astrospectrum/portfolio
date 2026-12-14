import { readFileSync } from "node:fs";
import shelf from "./api/shelf.js";
import { defineConfig, type Connect } from "vite";

const appRoutes: Connect.NextHandleFunction = (req, res, next) => {
  if (req.url?.split("?")[0] === "/api/shelf") {
    return shelf(req, res);
  }
  req.url = req.url?.replace(
    /^\/(shelf|lab|projects|credentials)\/?(?=\?|$)/,
    "/$1/index.html",
  );
  next();
};

function missingPage(preview: boolean): Connect.NextHandleFunction {
  return (req, res, next) => {
    if (
      /^\/(?:(?:(?:lab|shelf|projects|credentials)\/)?index\.html|404\.html)?$/.test(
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
        handler(html) {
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
