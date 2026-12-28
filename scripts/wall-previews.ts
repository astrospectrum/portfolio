import sharp from "sharp";
import type { Plugin } from "vite";
import { catalog } from "../src/catalog.ts";

// One request for the full collection. Keep the same ordering as library.originals.
async function generate() {
  const width = 56,
    height = 84,
    columns = Math.ceil(Math.sqrt(catalog.length));
  const cells = await Promise.all(
    catalog.map(async ({ id }, i) => ({
      input: await sharp("public/posters/" + id + ".webp")
        .resize(width, height)
        .png()
        .toBuffer(),
      left: (i % columns) * width,
      top: Math.floor(i / columns) * height,
    })),
  );
  return sharp({
    create: {
      width: columns * width,
      height: columns * height,
      channels: 3,
      background: "#161616",
    },
  })
    .composite(cells)
    .webp({ quality: 72 })
    .toBuffer();
}
export function wallPreviews(): Plugin {
  const fileName = "wall-preview.webp";
  return {
    name: "wall-previews",
    transformIndexHtml: {
      order: "pre",
      handler(html, context) {
        if (context.path !== "/shelf/index.html") return;
        return html.replace(
          "/* shelf poster IDs */",
          catalog.map(({ id }) => JSON.stringify(id)).join(","),
        );
      },
    },
    async generateBundle() {
      this.emitFile({ type: "asset", fileName, source: await generate() });
      // The peripheral covers are small on phones. A full-resolution
      // copy is still available when one moves to the center.
      const queue = catalog.slice();
      const worker = async () => {
        while (queue.length) {
          const path = "posters/" + queue.pop()!.id + ".webp";
          const cover = await sharp("public/" + path)
            .resize(440, 660)
            .avif({ quality: 51, effort: 3 })
            .toBuffer();
          this.emitFile({
            type: "asset",
            fileName: "preview/440/" + path.replace(/\.webp$/, ".avif"),
            source: cover,
          });
          const source = await sharp("public/" + path)
            .resize(288, 432)
            .webp({ quality: 78 })
            .toBuffer();
          this.emitFile({
            type: "asset",
            fileName: "preview/288/" + path,
            source,
          });
        }
      };
      await Promise.all(Array.from({ length: 4 }, worker));
    },
    configureServer(server) {
      let result: ReturnType<typeof generate> | undefined;
      server.middlewares.use(
        "/preview/440/posters/",
        async (req, res, next) => {
          const id = req.url?.match(/^\/([a-z0-9-]+)\.avif$/)?.[1];
          if (!id || !catalog.some((item) => item.id === id)) return next();
          try {
            const bytes = await sharp("public/posters/" + id + ".webp")
              .resize(440, 660)
              .avif({ quality: 51, effort: 3 })
              .toBuffer();
            res.setHeader("Content-Type", "image/avif");
            res.end(bytes);
          } catch (error) {
            next(error);
          }
        },
      );
      server.middlewares.use("/" + fileName, async (_req, res, next) => {
        try {
          const bytes = await (result ??= generate());
          res.setHeader("Content-Type", "image/webp");
          res.end(bytes);
        } catch (error) {
          result = undefined;
          next(error);
        }
      });
    },
  };
}
