import shelf from "./api/shelf.js";
import { defineConfig, type Connect } from "vite";

const shelfRoute: Connect.NextHandleFunction = (req, res, next) => {
  if (req.url?.split("?")[0] === "/api/shelf") {
    return shelf(req, res);
  }
  req.url = req.url?.replace(/^\/shelf(?=\?|$)/, "/shelf/index.html");
  next();
};

export default defineConfig({
  plugins: [
    {
      name: "shelf-route",
      configureServer(server) {
        server.middlewares.use(shelfRoute);
      },
      configurePreviewServer(server) {
        server.middlewares.use(shelfRoute);
      },
    },
  ],
  build: {
    rolldownOptions: {
      input: { home: "index.html", shelf: "shelf/index.html" },
    },
  },
});
