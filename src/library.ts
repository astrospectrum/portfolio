import { catalog, slug } from "./catalog";
import { favorites, watching, watchlist, reviews } from "./collection";
export type Title = {
  title: string;
  category: string;
  rating?: number | null;
  favorite: boolean;
  status: string;
  poster?: string;
  year?: number;
  rank?: number;
  character?: string;
  quote?: string;
  review?: string;
};
export type Article = { title: string; text: string; date: string };
export type Photo = {
  title: string;
  alt: string;
  series: string;
  note: string;
};
export type Current = { work: string; learning: string; building: string };
export type Row<T> = { kind: string; id: string; value: T; updated: string };
// Grids can still be empty when the browser restores history.
export function rememberGrid(grid: Element) {
  const target = history.state?.portfolioScroll;
  const back =
    (
      performance.getEntriesByType("navigation")[0] as
        PerformanceNavigationTiming | undefined
    )?.type === "back_forward";
  if (back && Number.isFinite(target) && target > 0 && !location.hash) {
    const observer = new ResizeObserver(() => {
      window.scrollTo({ top: target, behavior: "instant" });
      if (Math.abs(window.scrollY - target) < 2) stop();
    });
    const stop = () => observer.disconnect();
    observer.observe(grid);
    for (const event of ["pointerdown", "wheel", "keydown", "touchstart"])
      window.addEventListener(event, stop, { once: true });
    setTimeout(stop, 1800);
  }
  window.addEventListener("pagehide", () =>
    history.replaceState(
      { ...history.state, portfolioScroll: window.scrollY },
      "",
    ),
  );
}
export async function read<T>(kind: string): Promise<Row<T>[]> {
  const region = document.querySelector("main");
  region?.setAttribute("aria-busy", "true");
  try {
    const res = await fetch("/api/content?kind=" + kind, {
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) return await res.json();
  } catch {
  } finally {
    region?.removeAttribute("aria-busy");
  }
  if (region && !region.querySelector(".offline-note")) {
    const n = document.createElement("p");
    n.className = "offline-note";
    n.setAttribute("role", "status");
    n.textContent = "Showing saved content. Reload to check for newer entries.";
    region.prepend(n);
  }
  return [];
}
export const originals = new Map(
  catalog.map((t) => [
    t.id,
    {
      ...t,
      character:
        t.id === "death-note"
          ? "Light Yagami"
          : t.id === "code-geass"
            ? "Lelouch Lamperouge"
            : "",
      favorite: favorites.has(t.title),
      status: watching.includes(t.title)
        ? "watching"
        : watchlist.includes(t.title)
          ? "watchlist"
          : "",
      review: reviews[t.title] || "",
    },
  ]),
);
export const library = new Map<string, Title>(originals);
export const custom = new Map<string, string>();
export function cover(title: string, folder = "posters") {
  const id = custom.get(title) ?? slug(title);
  return (
    library.get(id)?.poster ||
    (originals.has(id)
      ? "/" + folder + "/" + id + ".webp"
      : "/lens/northbound.webp")
  );
}
export function syncLibrary(rows: Row<Title>[]) {
  const byId = new Map(catalog.map((item) => [item.id, item]));
  for (const { id, value } of rows) {
    const item = byId.get(id);
    const original = item?.title;
    for (const list of [watching, watchlist]) {
      const pos = list.indexOf(original || value.title);
      if (pos >= 0) list.splice(pos, 1);
    }
    if (value.status === "watching") watching.push(value.title);
    if (value.status === "watchlist") watchlist.push(value.title);
    reviews[value.title] = value.review || "";
    library.set(id, value);
    custom.set(value.title, id);
    const fields = {
      id,
      title: value.title,
      rating: value.rating ?? undefined,
      category: value.category,
    };
    if (item) Object.assign(item, fields);
    else catalog.push({ ...fields, note: undefined });
  }
}
