import { catalog } from "./catalog";
import { library } from "./library";
import { record } from "./tracker";
import details from "./details.json";
import "./ratings.css";
export function renderStats() {
  for (const id of [
    "totals",
    "bands",
    "categories",
    "genres",
    "seed",
    "prediction",
    "taste",
  ])
    document.getElementById(id)!.replaceChildren();
  const rated = catalog.filter((t) => t.rating !== undefined);
  const avg = (values: number[]) =>
    values.reduce((n, x) => n + x, 0) / values.length;
  const genres = new Map<string, number[]>(),
    categories = new Map<string, number>();
  const bands = Array(10).fill(0);
  const pairs: { title: string; id: string; mine: number; sardor: number }[] =
    [];
  for (const { title, id, category, rating } of catalog) {
    categories.set(category, (categories.get(category) ?? 0) + 1);
    if (rating === undefined) continue;
    bands[Math.floor(rating) - 1]++;
    for (const genre of details[title as keyof typeof details]?.genres ?? []) {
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
    ["Favorites", catalog.filter((t) => library.get(t.id)?.favorite).length],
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

  // Local nearest-neighbor recommendations. The seed is a filter, never a saved rating.
  const seed = document.querySelector<HTMLSelectElement>("#seed")!;
  const prediction = document.querySelector<HTMLElement>("#prediction")!;
  const features = (title: string): string[] =>
    details[title as keyof typeof details]?.genres ?? [];
  function similarity(a: string, b: string) {
    const x = features(a),
      y = features(b);
    return (
      x.filter((g) => y.includes(g)).length / Math.sqrt(x.length * y.length) ||
      0
    );
  }
  if (pairs.length) seed.add(new Option("My ratings", ""));
  for (const item of [...rated].sort((a, b) => a.title.localeCompare(b.title)))
    seed.add(new Option(item.title, item.title));
  if (!rated.length) return;
  if (!pairs.length)
    seed.value =
      rated.find((item) => item.id === "inception")?.title ?? rated[0].title;
  function recommend() {
    const base = seed.value;
    const picks = rated
      .filter(
        (t) =>
          t.title !== base &&
          !record(t.title).rating &&
          record(t.title).status !== "watching",
      )
      .map((item) => {
        const neighbors = pairs
          .map((p) => ({ ...p, weight: similarity(p.title, item.title) }))
          .filter((n) => n.weight > 0)
          .sort((a, b) => b.weight - a.weight)
          .slice(0, 3);
        const total = neighbors.reduce((n, p) => n + p.weight, 0);
        const estimate =
          neighbors.reduce((n, p) => n + p.weight * p.mine, 0) / (total || 1);
        const overlap = base ? similarity(base, item.title) : 0;
        const score =
          overlap * 10 +
          (total ? estimate * neighbors[0].weight : 0) * (base ? 0.25 : 1) +
          item.rating! * 0.15;
        return { item, estimate, neighbors, overlap, score };
      })
      .filter((p) => (base ? p.overlap > 0 : p.neighbors.length > 0))
      .sort((a, b) => b.score - a.score);
    const best = picks[0];
    if (!best) {
      prediction.textContent =
        "No similar unrated titles left. Try another starting point.";
      return;
    }
    const { item, estimate, neighbors } = best;
    const anchor = document.createElement("a");
    anchor.href = "/shelf/" + item.id;
    const img = new Image();
    img.alt = "";
    img.src = "/posters/" + item.id + ".webp";
    const text = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = item.title + " ↗";
    const evidence = document.createElement("small");
    const reference = base || neighbors[0].title;
    evidence.textContent =
      features(item.title)
        .filter((g) => features(reference).includes(g))
        .join(" · ") +
      " in common with " +
      reference;
    const score = document.createElement("small");
    score.textContent = neighbors.length
      ? "Estimated " +
        estimate.toFixed(1) +
        "/10 from your " +
        neighbors.length +
        " similar " +
        (neighbors.length === 1 ? "rating" : "ratings")
      : "Sardor’s rating " + item.rating + "/10";
    text.append(title, evidence, score);
    anchor.append(img, text);
    prediction.replaceChildren(anchor);
  }
  seed.onchange = recommend;
  recommend();
}
