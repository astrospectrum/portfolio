#!/usr/bin/env bash
set -euo pipefail
base="${SITE_URL:-http://127.0.0.1:5174}"
reports="${REPORT_DIR:-lighthouse-reports}"
mkdir -p "$reports"
for page in home shelf photography projects lab art; do
  route="/$page"
  if [[ $page = home ]]; then route="/"; fi
  for profile in mobile desktop; do
    args=(--quiet)
    if [[ $profile = desktop ]]; then args+=(--preset=desktop); fi
    npx --yes lighthouse@13.9.1 "$base$route" "${args[@]}" \
      --chrome-flags="--headless --no-sandbox --disable-dev-shm-usage" \
      --only-categories=performance,accessibility,best-practices,seo \
      --output=json --output-path="$reports/$page-$profile.json"
  done
done
node --input-type=module - "$reports" <<'JS'
import { readdirSync, readFileSync, appendFileSync } from "node:fs";
const dir = process.argv[2];
const lines = ["|Page|Performance|Accessibility|Best practices|SEO|","|---|---:|---:|---:|---:|"];
for (const name of readdirSync(dir).filter(file => file.endsWith(".json"))) {
  const report = JSON.parse(readFileSync(dir + "/" + name,"utf8"));
  if (report.runtimeError) throw Error(report.runtimeError.message);
  const values = ["performance","accessibility","best-practices","seo"].map(key => Math.round(report.categories[key].score * 100));
  lines.push("|"+name.slice(0,-5)+"|"+values.join("|")+"|");
  // Report fluctuating performance scores without failing on a noisy CI runner.
  if (values[0] < 90) console.warn("::warning::"+name+" performance "+values[0]);
}
console.log(lines.join("\n"));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n")+"\n");
JS
