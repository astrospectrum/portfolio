import { canWarm } from "./performance";
import { visit } from "./visit";
import { discoveries } from "./discoveries";
import { posterWall } from "./wall";
import {
  rememberGrid,
  library,
  syncLibrary,
  read,
  type Title,
} from "./library";
import { highlights } from "./highlights";
import { reduced } from "./preferences";
import {
  matches,
  record,
  progressName,
  setProgress,
  published,
} from "./tracker";
import { posters } from "./posters";
import { collection, watchlist, watching } from "./collection";
import { catalog as items, slug } from "./catalog";
async function openShelf() {
  const updates = read<Title>("shelf");
  // An editor-created deep link may exist only in the remote collection.
  const remoteLink =
    location.search.includes("title=") ||
    (!!location.pathname.split("/")[2] &&
      !document.getElementById("title-data"));
  if (remoteLink) syncLibrary(await updates);
  const refreshHighlights = highlights();
  const search = document.querySelector("input")!;
  const order = document.querySelector<HTMLSelectElement>(".fields select")!;
  const list = document.querySelector("ol")!;
  const wall = posterWall(list, ensureBookmark);
  const previews = posters(list, wall.followViewer);
  const discover = discoveries(list, wall, previews);
  list.addEventListener("dblclick", (e) => {
    if (e.target === list && preferredLayout === "wall") {
      applyLayout("wall");
      render();
      wall.fx.notify("Shuffled");
    }
  });
  // Keep the third-party player offline until the listener requests it.
  const soundtrack = document.querySelector<HTMLElement>(".soundtrack")!;
  soundtrack.querySelector("button")!.onclick = () => {
    const player = soundtrack
      .querySelector("template")!
      .content.querySelector("iframe")!;
    soundtrack.replaceChildren(player);
    player.focus();
  };
  const filters = document.querySelector("#filters")!;
  const reset = document.querySelector<HTMLButtonElement>("#reset")!;
  let selected = "All";
  const publicLists = ["watching", "watchlist", "favorites", "masterpiece"];
  const initialList = location.hash.slice(1);
  let activeList = publicLists.includes(initialList) ? initialList : "all";
  let savedFilter = "all";
  const mine = document.querySelector<HTMLElement>("#private-lists")!;
  const savedTabs = mine.querySelectorAll("button");
  for (const tab of savedTabs)
    tab.onclick = () => {
      savedFilter = tab.value;
      selected = "All";
      search.value = "";
      render(true);
    };
  function inList(item: (typeof items)[number], filter: string) {
    if (filter === "masterpiece") return item.rating === 10;
    if (filter === "favorites") return library.get(item.id)?.favorite;
    if (filter === "watching") return watching.includes(item.title);
    if (filter === "watchlist") return watchlist.includes(item.title);
    return true;
  }
  const tabs = document.querySelectorAll<HTMLButtonElement>(".lists button");
  const menus = Array.from(
    document.querySelectorAll<HTMLDetailsElement>(".shelf-menu"),
  );
  function closeMenu(menu: HTMLDetailsElement) {
    if (menu.contains(document.activeElement))
      menu.querySelector("summary")!.focus({ preventScroll: true });
    menu.open = false;
  }
  for (const menu of menus) {
    menu.ontoggle = () => {
      if (menu.open)
        for (const other of menus) if (other !== menu) other.open = false;
    };
    menu.onkeydown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMenu(menu);
      }
    };
  }
  function closeOutside(e: Event) {
    for (const menu of menus)
      if (!menu.contains(e.target as Node)) menu.open = false;
  }
  document.addEventListener("pointerdown", closeOutside);
  document.addEventListener("focusin", closeOutside);
  const collectionMenu =
    document.querySelector<HTMLDetailsElement>(".collections")!;
  const filterMenu = document.querySelector<HTMLDetailsElement>(".refine")!;
  const pick = document.querySelector<HTMLButtonElement>("#pick")!;
  const empty = document.querySelector<HTMLElement>("#empty-list")!;
  pick.onclick = () => {
    closeMenu(pick.closest("details")!);
    previews.pick();
  };
  for (const tab of tabs)
    tab.onclick = () => {
      closeMenu(collectionMenu);
      activeList = tab.value;
      history.replaceState(
        history.state,
        "",
        "/shelf" +
          location.search +
          (publicLists.includes(activeList) ? "#" + activeList : ""),
      );
      selected = "All";
      search.value = "";
      savedFilter = "all";
      order.value = defaultOrder();
      render(true);
    };
  empty.querySelector("button")!.onclick = () => tabs[0].click();
  // Public lists only change when the catalog is rebuilt.
  const publicItems = new Map(
    publicLists.map((filter) => [
      filter,
      items.filter((item) => inList(item, filter)),
    ]),
  );
  const counts = new Map<HTMLButtonElement, HTMLElement>();
  for (const tab of tabs) {
    if (tab.value === "all") continue;
    const count = span(
      String(publicItems.get(tab.value)?.length ?? 0),
      "count",
    );
    counts.set(tab, count);
    tab.append(count);
  }
  function updateTabs() {
    mine.hidden = activeList !== "mine";
    for (const tab of savedTabs)
      tab.setAttribute("aria-pressed", String(tab.value === savedFilter));
    for (const tab of tabs) {
      tab.setAttribute("aria-pressed", String(tab.value === activeList));
      if (tab.value === "mine")
        counts.get(tab)!.textContent = String(
          items.filter((item) => matches(item.title, "all")).length,
        );
    }
  }
  document.querySelector("#viewer")!.addEventListener("close", () => {
    if (activeList === "mine") {
      const previous = document.activeElement?.closest("li")?.dataset.poster;
      render();
      if (previous) {
        const row = Array.from(list.children).find(
          (r) => (r as HTMLElement).dataset.poster === previous,
        );
        const focus =
          row?.querySelector<HTMLButtonElement>(".title") ??
          collectionMenu.querySelector("summary");
        focus?.focus({ preventScroll: true });
      }
    } else {
      updateTabs();
      for (const row of list.querySelectorAll<HTMLElement>("li")) syncRow(row);
    }
  });
  // On the wall only the focused poster exposes a save control.
  function ensureBookmark(row: HTMLLIElement, title: string) {
    if (row.querySelector(".bookmark")) return;
    const save = document.createElement("button");
    save.className = "bookmark";
    save.innerHTML =
      '<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>';
    save.onclick = (e) => {
      e.stopPropagation();
      setProgress(title, record(title).status ? undefined : "watchlist");
      if (activeList === "mine") render();
      else {
        syncRow(row);
        updateTabs();
      }
    };
    row.append(save);
    syncRow(row);
  }
  function syncRow(row: HTMLElement) {
    const title = row.dataset.poster!;
    const { status, favorite, rating } = record(title);
    const save = row.querySelector<HTMLButtonElement>(".bookmark");
    if (save) {
      save.setAttribute("aria-pressed", String(!!status));
      save.setAttribute(
        "aria-label",
        status
          ? "Remove " + title + " from " + progressName(title)
          : "Add " + title + " to watchlist",
      );
      save.title = save.getAttribute("aria-label")!;
    }
    row.querySelector(".saved-state")?.remove();
    const state = [
      activeList === "mine" ? progressName(title) : published(title),
      favorite ? "♥" : "",
      activeList === "mine" && rating ? "You · " + rating + "/10" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    if (state) row.querySelector(".title")!.append(span(state, "saved-state"));
  }
  const views = document.querySelectorAll<HTMLButtonElement>(".views button");
  const tools = document.querySelector<HTMLElement>(".tools")!;
  // Keep the focused title clear of wrapped sticky filters, including at high zoom.
  new ResizeObserver(() => {
    list.style.setProperty("--filter-height", tools.offsetHeight + "px");
  }).observe(tools);
  let preferredLayout = "";
  const defaultOrder = () => (preferredLayout === "wall" ? "shuffle" : "high");
  const shuffled = new Map<string, number>();
  let classicOrder = "high";
  const theme = document.querySelector<HTMLButtonElement>("#shelf-theme")!;
  const swap = document.querySelector<HTMLButtonElement>("#swap-shelf")!;
  const themes = { wall: "dark", classic: "light" };
  for (const mode of ["wall", "classic"] as const) {
    try {
      const saved = localStorage.getItem("shelf-" + mode + "-theme");
      if (saved === "light" || saved === "dark") themes[mode] = saved;
    } catch {}
  }
  function applyTheme() {
    const palette = themes[preferredLayout === "wall" ? "wall" : "classic"];
    document.body.dataset.theme = palette;
    theme.title =
      palette === "dark" ? "Switch to light theme" : "Switch to dark theme";
    theme.setAttribute("aria-label", theme.title);
  }
  theme.onclick = () => {
    const mode = preferredLayout === "wall" ? "wall" : "classic";
    themes[mode] = themes[mode] === "dark" ? "light" : "dark";
    try {
      localStorage.setItem("shelf-" + mode + "-theme", themes[mode]);
    } catch {}
    applyTheme();
  };
  swap.onclick = () => {
    closeMenu(swap.closest("details")!);
    const layout = preferredLayout === "wall" ? "grid" : "wall";
    Array.from(views)
      .find((button) => button.value === layout)
      ?.click();
  };
  function applyLayout(layout: string) {
    if (preferredLayout && preferredLayout !== "wall")
      classicOrder = order.value;
    order.querySelector<HTMLOptionElement>('[value="shuffle"]')!.hidden =
      layout !== "wall";
    if (layout === "wall") {
      // Shuffle once per visit so filtering and closing a preview keep the same order.
      const deck = items.slice();
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      const first = document.documentElement.dataset.firstPoster;
      if (first) {
        const index = deck.findIndex((item) => item.id === first);
        if (index > 0) [deck[0], deck[index]] = [deck[index], deck[0]];
        delete document.documentElement.dataset.firstPoster;
      }
      deck.forEach((item, i) => shuffled.set(item.id, i));
      order.value = "shuffle";
    } else order.value = classicOrder;
    preferredLayout = layout;
    swap.textContent = layout === "wall" ? "Classic Shelf" : "Poster wall";
    applyTheme();
    views.forEach((button) =>
      button.setAttribute("aria-pressed", String(button.value === layout)),
    );
  }
  let initial = "wall";
  try {
    const saved = localStorage.getItem("shelf-layout-v2");
    if (saved === "grid" || saved === "list") initial = saved;
  } catch {}
  const resume = visit("shelf", () => ({
    selected,
    activeList,
    savedFilter,
    order: order.value,
    query: search.value,
    layout: preferredLayout,
    top: scrollY,
    deck: Array.from(shuffled),
    wall: wall.position(),
  }));
  const linkedTitle =
    location.pathname.split("/")[2] || location.search.includes("title=");
  applyLayout(resume?.layout ?? initial);
  if (resume && !linkedTitle) {
    selected = resume.selected;
    activeList = resume.activeList;
    savedFilter = resume.savedFilter;
    order.value = resume.order;
    search.value = resume.query;
    if (
      resume.deck.length === items.length &&
      resume.deck.every(([id]) => shuffled.has(id))
    )
      for (const [id, rank] of resume.deck) shuffled.set(id, rank);
  }
  for (const button of views) {
    button.onclick = () => {
      if (button.value === list.dataset.view) return;
      // Keep the first visible title in frame even when switching halfway down the shelf.
      const edge = tools.getBoundingClientRect().bottom;
      const fromWall = list.dataset.view === "wall";
      const previousIndex = fromWall
        ? wall.selected
        : list.getBoundingClientRect().top < edge
          ? Array.from(list.children).findIndex(
              (row) => row.getBoundingClientRect().bottom > edge + 8,
            )
          : -1;
      const previousTitle =
        list.children[previousIndex]?.getAttribute("data-poster");
      const change = () => {
        applyLayout(button.value);
        render();
        const anchor = previousTitle
          ? Array.from(list.children).findIndex(
              (row) => row.getAttribute("data-poster") === previousTitle,
            )
          : -1;
        if (button.value === "wall") {
          window.scrollTo(0, 0);
          if (anchor >= 0) wall.center(anchor);
        } else if (anchor >= 0 && list.children[anchor]) {
          const top = list.children[anchor].getBoundingClientRect().top;
          if (!fromWall || top > innerHeight * 0.75)
            window.scrollBy({
              top: top - tools.offsetHeight - 10,
              behavior: "instant",
            });
        }
        try {
          localStorage.setItem("shelf-layout-v2", button.value);
        } catch {}
      };
      if (!reduced && document.startViewTransition) {
        list.classList.add("switching");
        const transition = document.startViewTransition(change);
        void transition.finished.finally(() =>
          list.classList.remove("switching"),
        );
      } else change();
    };
  }

  function span(text: string, style = "") {
    const el = document.createElement("span");
    el.className = style;
    el.textContent = text;
    return el;
  }
  for (const name of ["All", ...Object.keys(collection)]) {
    const button = document.createElement("button");
    button.value = name;
    button.append(
      name,
      span(
        String(
          name === "All"
            ? items.length
            : items.filter((t) => t.category === name).length,
        ),
        "micro",
      ),
    );
    button.onclick = () => {
      closeMenu(filterMenu);
      if (selected === name) return;
      selected = name;
      showResults();
    };
    filters.append(button);
  }
  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const searchIndex = new Map<string, string>();
  function rebuildIndex() {
    for (const item of items)
      searchIndex.set(item.id, normalize(item.title + " " + (item.note ?? "")));
  }
  rebuildIndex();
  function render(animate = false, refreshed = false) {
    const immersive = preferredLayout === "wall";
    document.body.classList.toggle("immersive", immersive);
    const showcase = activeList === "masterpiece" && !immersive;
    document.body.classList.toggle("showcase", showcase);
    const visible =
      activeList === "mine"
        ? items.filter((item) => matches(item.title, savedFilter))
        : (publicItems.get(activeList) ?? items);
    tools.classList.toggle("single", showcase && visible.length === 1);
    const activeTab = Array.from(tabs).find((t) => t.value === activeList)!;
    collectionMenu.querySelector("summary")!.textContent =
      activeTab.firstChild!.textContent!.trim();
    filterMenu.querySelector("summary")!.textContent =
      selected === "All" ? "Filters" : selected;
    filterMenu.classList.toggle(
      "filtered",
      selected !== "All" || order.value !== defaultOrder(),
    );
    list.dataset.view = showcase ? "showcase" : preferredLayout;
    updateTabs();
    const totals = new Map<string, number>();
    for (const { category } of visible)
      totals.set(category, (totals.get(category) ?? 0) + 1);
    for (const b of filters.querySelectorAll("button")) {
      b.setAttribute("aria-pressed", String(b.value === selected));
      b.querySelector("span")!.textContent = String(
        b.value === "All" ? visible.length : (totals.get(b.value) ?? 0),
      );
    }
    const q = normalize(search.value);
    const data = visible.filter(
      (x) =>
        (selected === "All" || selected === x.category) &&
        (!q || searchIndex.get(x.id)!.includes(q)),
    );
    if (order.value === "shuffle")
      data.sort((a, b) => shuffled.get(a.id)! - shuffled.get(b.id)!);
    else if (order.value === "name")
      data.sort((a, b) => a.title.localeCompare(b.title));
    else if (order.value !== "original") {
      const sign = order.value === "high" ? -1 : 1;
      data.sort((a, b) =>
        a.rating === undefined || b.rating === undefined
          ? Number(a.rating === undefined) - Number(b.rating === undefined)
          : sign * (a.rating - b.rating),
      );
    }
    if (activeList === "masterpiece" && order.value === "high")
      data.sort(
        (a, b) =>
          (library.get(a.id)?.rank ?? 11) - (library.get(b.id)?.rank ?? 11),
      );
    const noSaved = activeList !== "all" && !visible.length;
    empty.hidden = !noSaved;
    if (noSaved)
      empty.querySelector("p")!.textContent =
        "Open a title to add it to your watchlist, mark it as currently watching or save a favorite.";
    pick.disabled = !data.length;
    document.querySelector("#matches")!.textContent = data.length
      ? data.length + (data.length === 1 ? " title" : " titles")
      : "No matches";
    reset.hidden = !!data.length || noSaved;
    previews.update(data);
    list.replaceChildren(
      ...data.map(({ title, rating, category, note }, i) => {
        const row = document.createElement("li");
        const label = document.createElement("button");
        label.className = "title";
        label.textContent = title;
        label.setAttribute("aria-haspopup", "dialog");
        row.classList.toggle("perfect", rating === 10);
        previews.attach(row, label, i);
        if (note) label.append(span(note, "note micro"));
        if (immersive) {
          row.hidden = true;
          label.tabIndex = -1;
          row.append(label);
        } else {
          const score = span(
            rating === undefined ? "—" : String(rating),
            "score",
          );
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
        }
        if (showcase) row.append(span("View details ↗", "open-feature"));
        if (!immersive) {
          if (list.dataset.view !== "list") ensureBookmark(row, title);
          else syncRow(row);
        }
        if (!immersive && animate && !reduced && i < 12) {
          row.classList.add("enter-row");
          row.style.animationDelay = i * 14 + "ms";
        }
        return row;
      }),
    );
    wall.update(immersive ? data : null);
    discover(data, refreshed);
  }
  function showResults() {
    const top = tools.parentElement!.getBoundingClientRect().top;
    if (top < 0) window.scrollBy({ top, behavior: "instant" });
    render(document.activeElement !== search);
  }
  search.oninput = showResults;
  order.onchange = () => {
    closeMenu(filterMenu);
    showResults();
  };

  reset.onclick = () => {
    selected = "All";
    search.value = "";
    render();
    search.focus();
  };
  window.addEventListener("pageshow", (event) => {
    // A bfcache restore already contains the intact wall, decoded images and scroll position.
    if (!event.persisted) return;
    if (activeList === "mine") render();
    else updateTabs();
  });
  render(true);
  if (resume && !linkedTitle) {
    if (preferredLayout === "wall") wall.restore(resume.wall);
    else scrollTo({ top: resume.top, behavior: "instant" });
  }
  rememberGrid(list);
  // The bundled catalog is interactive while the editor's overrides load.
  // Never replace a pointer-captured tile or change an open viewer's index.
  if (!remoteLink)
    void updates.then((rows) => {
      if (!rows.length) return;
      function reconcile() {
        if (
          wall.busy ||
          document.querySelector("dialog[open], .highlights[open]")
        ) {
          window.setTimeout(reconcile, 200);
          return;
        }
        const focused = document.activeElement;
        const oldRow = focused?.closest("li");
        const oldTitle = oldRow?.dataset.poster;
        const current =
          list.children[wall.selected]?.getAttribute("data-poster");
        syncLibrary(rows);
        rebuildIndex();
        refreshHighlights();
        for (const item of items)
          if (!shuffled.has(item.id)) shuffled.set(item.id, shuffled.size);
        for (const filter of publicLists)
          publicItems.set(
            filter,
            items.filter((item) => inList(item, filter)),
          );
        for (const [tab, count] of counts)
          if (tab.value !== "mine")
            count.textContent = String(publicItems.get(tab.value)?.length ?? 0);
        render(false, true);
        if (preferredLayout === "wall" && current) {
          const index = Array.from(list.children).findIndex(
            (row) => row.getAttribute("data-poster") === current,
          );
          if (index >= 0 && index !== wall.selected) wall.center(index);
        }
        if (oldTitle) {
          const row = Array.from(list.children).find(
            (el) => el.getAttribute("data-poster") === oldTitle,
          );
          row
            ?.querySelector<HTMLElement>(
              focused?.matches(".bookmark") ? ".bookmark" : ".title",
            )
            ?.focus({ preventScroll: true });
        }
      }
      reconcile();
    });
  const stats = document.querySelector<HTMLDialogElement>("#ratings")!;
  const statsButton = document.querySelector<HTMLButtonElement>(".stats-link")!;
  async function showStats() {
    closeMenu(statsButton.closest("details")!);
    const { renderStats } = await import("./stats");
    renderStats();
    stats.showModal();
    stats.scrollTop = 0;
  }
  statsButton.onclick = showStats;
  if (location.hash === "#stats") void showStats();
  stats.onclose = () => {
    if (location.hash === "#stats")
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search,
      );
  };

  window.addEventListener("hashchange", () => {
    const filter = location.hash.slice(1);
    if (filter === "stats") return void showStats();
    if (
      filter === "shelf" ||
      history.state?.viewer === "shelf" ||
      filter === (publicLists.includes(activeList) ? activeList : "")
    )
      return;
    const target = Array.from(tabs).find((t) => t.value === (filter || "all"));
    if (target) {
      target.click();
      if (preferredLayout !== "wall")
        collectionMenu.scrollIntoView({ block: "center" });
    }
  });
  const requested = new URLSearchParams(location.search).get("title");
  const linked = requested
    ? slug(library.get(requested)?.title || "")
    : location.pathname.split("/")[2];
  if (linked) {
    const row = Array.from(list.children).find(
      (r) => slug((r as HTMLElement).dataset.poster!) === linked,
    );
    (row as HTMLElement)?.click();
  }
}
void openShelf();

if (import.meta.env.PROD && window === top && "serviceWorker" in navigator) {
  window.addEventListener(
    "load",
    () => {
      const install = () => {
        if (canWarm())
          void navigator.serviceWorker
            .register("/shelf-worker.js", { scope: "/shelf" })
            .catch(() => {});
      };
      if ("requestIdleCallback" in window)
        window.requestIdleCallback(install, { timeout: 3000 });
      else setTimeout(install, 1000);
    },
    { once: true },
  );
}
