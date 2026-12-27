import sharp from "sharp";
import type { Plugin } from "vite";
import { catalog } from "../src/catalog.ts";

// One request for the full collection. Keep the same ordering as library.originals.
async function generate() {
  const width = 80,
    height = 120,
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
    .webp({ quality: 76 })
    .toBuffer();
}
export function wallPreviews(): Plugin {
  const fileName = "wall-preview.webp";
  return {
    name: "wall-previews",
    async generateBundle() {
      this.emitFile({ type: "asset", fileName, source: await generate() });
    },
    configureServer(server) {
      let result: ReturnType<typeof generate> | undefined;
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
