import { readFileSync } from "node:fs";
import shelf from "./api/shelf.js";
import { defineConfig, type Connect } from "vite";

const appRoutes: Connect.NextHandleFunction = (req, res, next) => {
  if (req.url?.split("?")[0] === "/api/shelf") {
    return shelf(req, res);
  }
  req.url = req.url?.replace(/^\/(shelf|lab)\/?(?=\?|$)/, "/$1/index.html");
  next();
};

export default defineConfig({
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
      },
      configurePreviewServer(server) {
        server.middlewares.use(appRoutes);
      },
    },
  ],
  build: {
    rolldownOptions: {
      input: {
        home: "index.html",
        shelf: "shelf/index.html",
        lab: "lab/index.html",
      },
    },
  },
});
