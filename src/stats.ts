import { catalog } from "./catalog";
import { record } from "./tracker";
import details from "./details.json";
const rated = catalog.filter((t) => t.rating !== undefined);
const avg = (values: number[]) =>
  values.reduce((n, x) => n + x, 0) / values.length;
const genres = new Map<string, number[]>(),
  categories = new Map<string, number>();
const bands = Array(10).fill(0);
const pairs: { title: string; id: string; mine: number; sardor: number }[] = [];
for (const { title, id, category, rating } of catalog) {
  categories.set(category, (categories.get(category) ?? 0) + 1);
  if (rating === undefined) continue;
  bands[Math.floor(rating) - 1]++;
  for (const genre of details[title as keyof typeof details].genres) {
    const scores = genres.get(genre) ?? [];
    scores.push(rating);
    genres.set(genre, scores);
  }
  const mine = record(title).rating;
  if (mine) pairs.push({ title, id, mine, sardor: rating });
}
const totals = document.querySelector("#totals")!;
for (const [name, value] of [
  ["Titles", catalog.length],
  ["Rated", rated.length],
  ["Average", avg(rated.map((t) => t.rating!)).toFixed(2)],
  ["Favorites", rated.filter((t) => t.rating! >= 9.7).length],
]) {
  const node = document.createElement("div");
  const num = document.createElement("strong");
  num.textContent = String(value);
  node.append(num, String(name));
  totals.append(node);
}
function bar(
  section: string,
  label: string,
  count: number,
  max: number,
  value = String(count),
) {
  const row = document.createElement("div");
  row.className = "bar";
  const fill = document.createElement("i");
  fill.style.setProperty("--size", (count / max) * 100 + "%");
  row.append(label, fill, value);
  document.querySelector(section)!.append(row);
}
bands.forEach((n, i) => bar("#bands", String(i + 1), n, Math.max(...bands)));
for (const [label, count] of categories)
  bar("#categories", label, count, Math.max(...categories.values()));
for (const [label, scores] of [...genres]
  .filter(([, values]) => values.length >= 3)
  .sort((a, b) => avg(b[1]) - avg(a[1]))
  .slice(0, 8))
  bar(
    "#genres",
    label + " (" + scores.length + ")",
    avg(scores),
    10,
    avg(scores).toFixed(2),
  );
const taste = document.querySelector("#taste")!;
if (!pairs.length) {
  taste.innerHTML =
    "<p>No shared ratings yet. Pick a title, then choose your score under My rating.</p>";
  for (const t of rated
    .slice()
    .sort((a, b) => b.rating! - a.rating!)
    .slice(0, 4)) {
    const link = document.createElement("a");
    link.href = "/shelf/" + t.id;
    link.textContent = "Rate " + t.title + " ↗";
    taste.append(link);
  }
} else {
  const gap = avg(pairs.map((t) => Math.abs(t.mine - t.sardor)));
  const score = document.createElement("h2");
  score.textContent = Math.round(100 - (gap / 9) * 100) + "% match";
  const explain = document.createElement("p");
  explain.textContent =
    "Across " +
    pairs.length +
    " shared " +
    (pairs.length === 1 ? "title" : "titles") +
    ", your scores differ by " +
    gap.toFixed(2) +
    " points on average. Equal scores give a full match. A nine-point gap gives zero.";
  taste.append(score, explain);
  for (const t of pairs) {
    const a = document.createElement("a");
    a.href = "/shelf/" + t.id;
    const label = document.createElement("small");
    label.textContent = "You " + t.mine + " · Sardor " + t.sardor;
    a.append(t.title, label);
    taste.append(a);
  }
}
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
