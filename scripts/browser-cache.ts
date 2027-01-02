import { catalog } from "../src/catalog.ts";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

// Derive URLs from the emitted HTML so new chunk hashes never need manual edits.
export function browserCache(): Plugin {
  return {
    name: "browser-cache",
    apply: "build",
    enforce: "post",
    writeBundle({ dir }, bundle) {
      if (!dir) return;
      const routes: Record<string, string[]> = {};
      for (const entry of Object.values(bundle)) {
        if (
          entry.type !== "asset" ||
          !entry.fileName.endsWith("index.html") ||
          /^(admin|diary)\//.test(entry.fileName)
        )
          continue;
        const html = String(entry.source);
        const paths = [
          ...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:css|js))"/g),
        ].map((m) => m[1]);
        routes["/" + entry.fileName.replace(/\/?index\.html$/, "")] = [
          ...new Set(paths),
        ];
      }
      writeFileSync(join(dir, "route-assets.json"), JSON.stringify(routes));
      const html = String(
        (bundle["shelf/index.html"] as { source: string }).source,
      );
      const files = new Set([
        "/shelf",
        "/wall-preview.webp",
        "/mark.svg",
        ...routes["/shelf"],
      ]);
      for (const m of html.matchAll(/\/assets\/[\w.-]+\.woff2/g))
        files.add(m[0]);
      for (const key of Object.keys(bundle))
        if (/^assets\/(details|gsap)-.*\.js$/.test(key)) files.add("/" + key);
      const worker = readFileSync("scripts/shelf-worker.js", "utf8");
      const revision = createHash("sha256")
        .update(worker)
        .update(html)
        .update(JSON.stringify([...files]))
        .update((bundle["wall-preview.webp"] as { source: Uint8Array }).source)
        .digest("hex")
        .slice(0, 16);
      writeFileSync(
        join(dir, "shelf-worker.js"),
        "const revision=" +
          JSON.stringify(revision) +
          ", files=" +
          JSON.stringify([...files]) +
          ", posters=" +
          JSON.stringify(catalog.map((t) => t.id)) +
          ";\n" +
          worker,
      );
    },
  };
}
