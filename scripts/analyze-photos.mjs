import { readFile, writeFile } from "node:fs/promises";
import { loadEnv } from "vite";
import { analyze, cachedAnalysis, fingerprint } from "../api/analyze-shot.js";
import { photos } from "../src/photos.ts";
import saved from "../src/shot-cache.json" with { type: "json" };

const key = loadEnv(
  "production",
  process.cwd(),
  "GEMINI_API_KEY",
).GEMINI_API_KEY;
if (key) process.env.GEMINI_API_KEY = key;
const force = process.argv.includes("--force");
const optional = process.argv.includes("--optional");
const next = {};
let missing = 0;
for (const { src, title, exifData } of photos) {
  const bytes = await readFile("public" + src);
  const hash = fingerprint(bytes, exifData);
  const existing = cachedAnalysis(saved[src], hash);
  if (existing) next[src] = saved[src];
  if (existing && !force) continue;
  if (process.env.GEMINI_API_KEY) {
    console.log("Analyzing", title);
    try {
      next[src] = { hash, analysis: await analyze(bytes, exifData, 45000) };
      continue;
    } catch (error) {
      console.warn("Analysis failed for", title, error.name);
    }
  } else console.warn("Missing GEMINI_API_KEY for", title);
  missing++;
}
const json = JSON.stringify(next, null, 2) + "\n";
if (json !== (await readFile("src/shot-cache.json", "utf8")))
  await writeFile("src/shot-cache.json", json);
console.log(
  Object.keys(next).length + "/" + photos.length + " photo analyses ready",
);
if (missing && !optional) process.exitCode = 1;
