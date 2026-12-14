import { posters } from "./posters";
import { collection } from "./collection";
const items = Object.entries(collection).flatMap(([category, entries]) =>
  entries.map(([title, rating, note]) => ({ category, title, rating, note })),
);
const search = document.querySelector("input")!;
const order = document.querySelector("select")!;
const list = document.querySelector("ol")!;
const previews = posters(list);
const filters = document.querySelector("#filters")!;
const reset = document.querySelector<HTMLButtonElement>("#reset")!;
let selected = "All";
const views = document.querySelectorAll<HTMLButtonElement>(".views button");
const tools = document.querySelector<HTMLElement>(".tools")!;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
function applyLayout(layout: string) {
  list.dataset.view = layout;
  views.forEach((button) =>
    button.setAttribute("aria-pressed", String(button.value === layout)),
  );
}
let initial = "list";
try {
  if (localStorage.getItem("shelf-layout") === "grid") initial = "grid";
} catch {}
applyLayout(initial);
for (const button of views) {
  button.onclick = () => {
    if (button.value === list.dataset.view) return;
    // Keep the first visible title in frame even when switching halfway down the shelf.
    const edge = tools.getBoundingClientRect().bottom;
    const anchor =
      list.getBoundingClientRect().top < edge
        ? Array.from(list.children).findIndex(
            (row) => row.getBoundingClientRect().bottom > edge + 8,
          )
        : -1;
    const change = () => {
      applyLayout(button.value);
      render();
      if (anchor >= 0 && list.children[anchor]) {
        const top = list.children[anchor].getBoundingClientRect().top;
        window.scrollBy({ top: top - edge - 10, behavior: "instant" });
      }
      try {
        localStorage.setItem("shelf-layout", button.value);
      } catch {}
    };
    if (!reduced.matches && document.startViewTransition) {
      document.startViewTransition(change);
    } else change();
  };
}

function span(text: string, style = "") {
  const el = document.createElement("span");
  el.className = style;
  el.textContent = text;
  return el;
}
document.querySelector("#total")!.textContent = items.length + " titles";
for (const name of ["All", ...Object.keys(collection)]) {
  const button = document.createElement("button");
  button.value = name;
  button.append(
    name,
    span(String(collection[name]?.length ?? items.length), "micro"),
  );
  button.onclick = () => {
    selected = name;
    showResults();
  };
  filters.append(button);
}
const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
function render() {
  for (const b of filters.querySelectorAll("button"))
    b.setAttribute("aria-pressed", String(b.value === selected));
  const q = normalize(search.value);
  const data = items.filter(
    (x) =>
      (selected === "All" || selected === x.category) &&
      normalize(x.title + " " + (x.note ?? "")).includes(q),
  );
  if (order.value === "name")
    data.sort((a, b) => a.title.localeCompare(b.title));
  else if (order.value !== "original") {
    const sign = order.value === "high" ? -1 : 1;
    data.sort((a, b) =>
      a.rating === undefined || b.rating === undefined
        ? Number(a.rating === undefined) - Number(b.rating === undefined)
        : sign * (a.rating - b.rating),
    );
  }
  document.querySelector("#matches")!.textContent = data.length
    ? data.length + (data.length === 1 ? " title" : " titles")
    : "No matches";
  reset.hidden = !!data.length;
  previews.update(data);
  list.replaceChildren(
    ...data.map(({ title, rating, category, note }, i) => {
      const row = document.createElement("li");
      const label = document.createElement("button");
      label.className = "title";
      label.textContent = title;
      label.setAttribute("aria-label", "View details for " + title);
      label.setAttribute("aria-haspopup", "dialog");
      previews.attach(row, label, i);
      if (note) label.append(span(note, "note micro"));
      const score = span(rating === undefined ? "—" : String(rating), "score");
      if (rating !== undefined) score.append(span("/10", "micro"));
      else {
        score.setAttribute("aria-label", "Unrated");
        score.classList.add("unrated");
      }
      row.append(
        span(String(i + 1).padStart(2, "0"), "num micro"),
        label,
        span(category, "type micro"),
        score,
      );
      row.style.animationDelay = Math.min(i, 9) * 24 + "ms";
      return row;
    }),
  );
}
function showResults() {
  const top = tools.parentElement!.getBoundingClientRect().top;
  if (top < 0) window.scrollBy({ top, behavior: "instant" });
  render();
}
search.oninput = order.onchange = showResults;

reset.onclick = () => {
  selected = "All";
  search.value = "";
  render();
  search.focus();
};
window.addEventListener("pageshow", render);
render();
const discs = document.querySelector<HTMLElement>(".discs")!;
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  window.addEventListener("pointermove", (e) => {
    discs.style.rotate = (e.clientX / innerWidth - 0.5) * 10 + "deg";
  });
}
