import { reviews, watchlist, watching } from "./collection";
type Progress = "watchlist" | "watching";
type RecordEntry = {
  rating?: number;
  status?: Progress;
  favorite?: boolean;
  review?: string;
};
const key = "shelf-personal-v1";
const records = new Map<string, RecordEntry>();
const statusNames = { watchlist: "Watchlist", watching: "Currently watching" };
const viewer = document.querySelector<HTMLDialogElement>("#viewer")!;
const notice = document.querySelector<HTMLElement>("#storage-note")!;
try {
  for (const [title, value] of JSON.parse(localStorage.getItem(key) ?? "[]"))
    if (typeof title === "string" && value && typeof value === "object")
      records.set(title, value);
} catch {}
export function record(title: string) {
  return records.get(title) ?? {};
}
export function matches(title: string, filter: string) {
  const entry = record(title);
  if (filter === "favorites") return !!entry.favorite;
  return filter === "all"
    ? !!(entry.favorite || entry.status || entry.review || entry.rating)
    : entry.status === filter;
}
function save(title: string, entry: RecordEntry) {
  if (entry.favorite || entry.status || entry.review || entry.rating)
    records.set(title, entry);
  else records.delete(title);
  try {
    localStorage.setItem(key, JSON.stringify([...records]));
  } catch {
    notice.textContent = "Storage unavailable. Changes only last until reload.";
  }
}
export function rateTitle(title: string, rating: number) {
  if (rating >= 1 && rating <= 10) save(title, { ...record(title), rating });
}
export function setProgress(title: string, status?: Progress) {
  save(title, { ...record(title), status });
}
export function progressName(title: string) {
  const status = record(title).status;
  return status ? statusNames[status] : "";
}
export function published(title: string) {
  return watching.includes(title)
    ? "Currently watching"
    : watchlist.includes(title)
      ? "Watchlist"
      : "";
}
export function editTitle(title: string) {
  const review = viewer.querySelector<HTMLElement>("#public-review")!;
  review.hidden = !reviews[title];
  review.textContent = reviews[title] ? reviews[title] + " — Sardor" : "";
  const state = published(title);
  viewer.querySelector("#public-state")!.textContent = state
    ? "Sardor’s shelf · " + state
    : "";
  const progress =
    viewer.querySelectorAll<HTMLButtonElement>("[data-progress]");
  const favorite = viewer.querySelector<HTMLButtonElement>("#favorite")!;
  const note = viewer.querySelector<HTMLTextAreaElement>("textarea")!;
  function sync() {
    for (const button of progress)
      button.setAttribute(
        "aria-pressed",
        String(record(title).status === button.value),
      );
    favorite.setAttribute("aria-pressed", String(!!record(title).favorite));
  }
  for (const button of progress)
    button.onclick = () => {
      setProgress(
        title,
        record(title).status === button.value
          ? undefined
          : (button.value as Progress),
      );
      sync();
    };
  favorite.onclick = () => {
    save(title, { ...record(title), favorite: !record(title).favorite });
    sync();
  };
  const rating = viewer.querySelector<HTMLSelectElement>("#my-rating")!;
  if (!rating.options.length) {
    rating.add(new Option("Unrated", ""));
    for (let n = 10; n >= 1; n -= 0.5)
      rating.add(new Option(n + " / 10", String(n)));
  }
  rating.value = String(record(title).rating ?? "");
  rating.onchange = () =>
    save(title, {
      ...record(title),
      rating: Number(rating.value) || undefined,
    });
  note.value = record(title).review ?? "";
  note.oninput = () => save(title, { ...record(title), review: note.value });
  viewer.querySelector("details")!.open = !!note.value;
  sync();
}
