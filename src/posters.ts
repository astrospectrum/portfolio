import { imageAhead, canWarm } from "./performance";
import { viewerHistory } from "./visit";
import { cover, custom } from "./library";
import { reduced } from "./preferences";
import { slug } from "./catalog";
import { editTitle } from "./tracker";
// A static build can still display details if the server is unreachable.
async function loadDetails(): Promise<typeof import("./details.json")> {
  try {
    const response = await fetch("/api/shelf", {
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) throw new Error("Shelf API returned " + response.status);
    const data = await response.json();
    if (!data || typeof data !== "object" || Array.isArray(data))
      throw new Error("Invalid shelf response");
    return data;
  } catch {
    return (await import("./details.json")).default;
  }
}

type Item = { title: string; category: string; rating?: number };
const source = cover;
export function posters(
  list: HTMLOListElement,
  followViewer: (index: number) => void,
) {
  const floating = document.querySelector<HTMLElement>(".floating-art")!;
  const viewer = document.querySelector<HTMLDialogElement>("#viewer")!;
  const full = viewer.querySelector<HTMLElement>(".full-art")!;
  const [close, prev, next] =
    viewer.querySelectorAll<HTMLButtonElement>(".round");
  const play = viewer.querySelector<HTMLButtonElement>("#play")!;
  const trailer = document.querySelector<HTMLDialogElement>("#trailer")!;
  const screen = trailer.querySelector(".screen")!;
  // Direct links open over the grid. Wait until it is visible to fetch its art.
  let deferGrid = !!document.getElementById("title-data");
  function loadGrid() {
    deferGrid = false;
    for (const img of list.querySelectorAll<HTMLImageElement>(
      "img[data-src]",
    )) {
      img.src = img.dataset.src!;
      delete img.dataset.src;
    }
  }
  if (deferGrid) {
    viewer.addEventListener("close", loadGrid, { once: true });
    queueMicrotask(() => {
      if (!viewer.open) loadGrid();
    });
  }
  const scenery = viewer.querySelector<HTMLElement>(".scenery")!;
  let info: Record<
    string,
    { year: number; genres: string[]; description: string; trailer: string }
  > = JSON.parse(document.querySelector("#title-data")?.textContent || "{}");
  function describeFeature(row: HTMLElement) {
    const data = info[row.dataset.poster!];
    if (!data) return;
    row.querySelector(".feature-meta")!.textContent = [
      data.year,
      ...data.genres,
    ].join("  ·  ");
    row.querySelector(".feature-copy")!.textContent = data.description;
  }
  // Browsing the wall only needs covers. Warm descriptions and trailers
  // only when a viewer, showcase or Discover actually needs them.
  let metadata: Promise<void> | undefined;
  function prepareDetails() {
    return (metadata ??= loadDetails().then((details) => {
      info = details;
      list
        .querySelectorAll<HTMLElement>(".feature-row")
        .forEach(describeFeature);
      if (viewer.open) updateMetadata(entries[index]);
    }));
  }
  const ahead = imageAhead();
  let dwell = 0;
  function stopPreview() {
    clearTimeout(dwell);
    ahead.clear();
  }
  function anticipate(row: HTMLElement) {
    stopPreview();
    const title = row.dataset.poster;
    if (!title || !canWarm()) return;
    dwell = window.setTimeout(() => {
      if (viewer.open || !row.isConnected || row.hidden || !canWarm()) return;
      void prepareDetails();
      ahead.warm(source(title, "backdrops"), 150);
    }, 550);
  }
  list.addEventListener("focusin", (e) => {
    const row = (e.target as Element).closest("li");
    if (row) anticipate(row);
  });
  list.addEventListener("pointerover", (e) => {
    if (e.buttons || e.pointerType === "touch") return;
    const row = (e.target as Element).closest("li");
    if (row && !row.contains(e.relatedTarget as Node | null)) anticipate(row);
  });
  for (const event of ["pointerleave", "focusout", "wheel", "pointerdown"])
    list.addEventListener(event, stopPreview, { passive: true });
  play.onclick = () => {
    const title = entries[index].title;
    const id = info[title].trailer;
    const player = document.createElement("iframe");
    player.title = title + " trailer";
    player.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
    player.referrerPolicy = "strict-origin-when-cross-origin";
    player.src =
      "https://www.youtube-nocookie.com/embed/" +
      id +
      "?autoplay=1&playsinline=1&rel=0";
    trailer.querySelector("a")!.href = "https://www.youtube.com/watch?v=" + id;
    screen.replaceChildren(player);
    const from = full.getBoundingClientRect();
    trailer.showModal();
    if (!reduced && from.width) {
      const to = screen.getBoundingClientRect();
      screen.animate(
        [
          {
            transform:
              "translate(" +
              (from.left + from.width / 2 - to.left - to.width / 2) +
              "px," +
              (from.top + from.height / 2 - to.top - to.height / 2) +
              "px) scale(" +
              from.width / to.width +
              "," +
              from.height / to.height +
              ")",
            opacity: 0.42,
          },
          { transform: "none", opacity: 1 },
        ],
        { duration: 530, easing: "cubic-bezier(.18,.86,.2,1)" },
      );
      const art = document.createElement("img");
      art.src = cover(title);
      art.alt = "";
      art.style.cssText =
        "position:absolute;inset:0;object-fit:cover;width:100%;height:100%;pointer-events:none";
      screen.append(art);
      art.animate([{ opacity: 1 }, { opacity: 0 }], {
        delay: 210,
        duration: 450,
        fill: "both",
      }).onfinish = () => art.remove();
    }
  };
  trailer.querySelector("button")!.onclick = () => trailer.close();
  trailer.onclick = (e) => {
    if (e.target === trailer) trailer.close();
  };
  trailer.onclose = () => screen.replaceChildren();
  viewer.onclose = () => {
    if (trailer.open) trailer.close();
  };
  let sceneId = 0;
  async function backdrop(title: string, direction: number) {
    const id = ++sceneId;
    const img = new Image();
    img.alt = "";
    img.src = source(title, "backdrops");
    try {
      await img.decode();
    } catch {
      if (id === sceneId) scenery.replaceChildren();
      return;
    }
    if (id !== sceneId) return;
    const last = scenery.lastElementChild;
    scenery.replaceChildren(img);
    if (!reduced) {
      if (last) {
        scenery.prepend(last);
        last.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 640,
          fill: "forwards",
        }).onfinish = () => last.remove();
      }
      img.animate(
        [
          {
            opacity: 0,
            transform: "scale(1.09) translateX(" + direction * 2 + "%)",
          },
          { opacity: 1, transform: "scale(1)" },
        ],
        { duration: 1100, easing: "cubic-bezier(.18,.76,.2,1)" },
      );
    }
  }
  let entries: Item[] = [],
    active = -1,
    index = 0;
  // Only the classic list uses the cursor-following artwork.
  async function loadHover() {
    const { default: gsap } = await import("gsap");
    const x = gsap.quickTo(floating, "x", {
      duration: 0.42,
      ease: "power3.out",
    });
    const y = gsap.quickTo(floating, "y", {
      duration: 0.42,
      ease: "power3.out",
    });
    const tilt = gsap.quickTo(floating, "rotation", {
      duration: 0.52,
      ease: "power3.out",
    });
    return { gsap, x, y, tilt };
  }
  let hover: Awaited<ReturnType<typeof loadHover>> | undefined;
  let loadingHover: ReturnType<typeof loadHover> | undefined;
  let pending: { event: PointerEvent; index: number } | undefined;
  function prepareHover() {
    if (loadingHover) return;
    loadingHover = loadHover();
    void loadingHover.then((result) => {
      hover = result;
      if (pending) follow(pending.event, pending.index);
      pending = undefined;
    });
  }
  const cache = new Map<string, HTMLImageElement>();
  function load(title: string) {
    if (!cache.has(title)) {
      const img = new Image();
      img.src = source(title);
      // Keep only a few screens of detached hover previews alive.
      if (cache.size >= 32) cache.delete(cache.keys().next().value!);
      cache.set(title, img);
    }
    return cache.get(title)!;
  }
  // Ignore late decodes when the pointer travels quickly across rows.
  async function reveal(
    container: HTMLElement,
    title: string,
    direction: number,
  ) {
    container.dataset.title = title;
    const img = load(title).cloneNode() as HTMLImageElement;
    img.alt = title + " cover";
    try {
      await img.decode();
    } catch {
      if (container.dataset.title === title)
        container.textContent = "Artwork unavailable";
      return;
    }
    if (container.dataset.title !== title) return;
    const last = container.lastElementChild;
    container.replaceChildren(img);
    if (last && !reduced) {
      container.prepend(last);
      last.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 400,
        fill: "forwards",
      }).onfinish = () => last.remove();
    }
    if (!reduced)
      img.animate(
        [
          {
            clipPath: direction > 0 ? "inset(0 0 100% 0)" : "inset(100% 0 0 0)",
            transform: "scale(1.16)",
          },
          { clipPath: "inset(0)", transform: "scale(1)" },
        ],
        { duration: 450, easing: "cubic-bezier(.17,.83,.16,1)" },
      );
  }
  const nearby = new IntersectionObserver(
    (changes) => {
      for (const entry of changes)
        if (entry.isIntersecting) {
          const title = (entry.target as HTMLElement).dataset.poster;
          if (
            title &&
            innerWidth >= 700 &&
            matchMedia("(any-hover: hover)").matches
          )
            load(title);
          nearby.unobserve(entry.target);
        }
    },
    { rootMargin: "300px" },
  );
  function hide() {
    pending = undefined;
    if (active < 0 || !hover) return;
    const { gsap } = hover;
    active = -1;
    floating.dataset.title = "";
    gsap.to(floating, {
      autoAlpha: 0,
      scale: 0.94,
      duration: reduced ? 0 : 0.19,
      overwrite: "auto",
    });
  }
  function follow(e: PointerEvent, i: number) {
    if (e.pointerType === "touch" || viewer.open || innerWidth < 700) return;
    if (!hover) {
      pending = { event: e, index: i };
      prepareHover();
      return;
    }
    const { gsap, x, y, tilt } = hover;
    const w = floating.offsetWidth,
      h = floating.offsetHeight;
    const px =
      e.clientX + w + 52 < innerWidth ? e.clientX + 33 : e.clientX - w - 33;
    const margin = 12 + w * 0.056;
    const py = Math.max(
      margin,
      Math.min(innerHeight - h - margin, e.clientY - h / 2),
    );
    const angle = Math.max(
      -6,
      Math.min(6, e.movementY * 0.16 + (px > e.clientX ? 3 : -3)),
    );
    if (reduced) {
      gsap.set(floating, {
        x: px,
        y: py,
        rotation: 0,
      });
    } else if (active === -1) {
      // Reset both ends on entry. Killing the reusable quickTo tweens
      // mid-flight would leave later pointer moves with nothing to animate.
      x(px, px);
      y(py, py);
      tilt(angle, angle);
    } else {
      x(px);
      y(py);
      tilt(angle);
    }
    if (active === i) return;
    if (active === -1) floating.replaceChildren();
    reveal(floating, entries[i].title, i > active ? 1 : -1);
    active = i;
    gsap.to(floating, {
      autoAlpha: 1,
      scale: 1,
      duration: reduced ? 0 : 0.25,
      overwrite: "auto",
    });
  }
  function updateMetadata(item: Item) {
    const data = info[item.title];
    viewer.classList.toggle("perfect", item.rating === 10);
    viewer.querySelector("#caption")!.textContent = item.title;
    viewer.querySelector("#subtitle")!.textContent = [item.category, data?.year]
      .filter(Boolean)
      .join("   /   ");
    viewer.querySelector(".genres")!.textContent =
      data?.genres.join("   ·   ") ?? "";
    viewer.querySelector(".synopsis")!.textContent = data?.description ?? "";
    play.hidden = !data?.trailer;
  }
  const share = viewer.querySelector<HTMLButtonElement>("#share-title")!;
  const listTitle = "The Shelf — Sardor Sunatullayev";
  const remember = viewerHistory(
    viewer,
    "shelf",
    (title) => {
      const i = entries.findIndex((entry) => entry.title === title);
      if (i < 0) return;
      display(i);
      if (!viewer.open) viewer.showModal();
    },
    "/shelf",
  );
  viewer.addEventListener("close", () => {
    if (!viewer.open) document.title = listTitle;
  });
  share.onclick = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      share.textContent = "Copied ✓";
    } catch {
      window.prompt("Copy this title link", location.href);
    }
  };
  function display(i: number, direction = 1, track = true) {
    stopPreview();
    void prepareDetails();
    index = (i + entries.length) % entries.length;
    const item = entries[index];
    if (track) followViewer(index);
    if (!viewer.open) {
      full.replaceChildren();
      scenery.replaceChildren();
    }
    viewer.scrollTop = 0;
    remember(
      item.title,
      custom.has(item.title)
        ? "/shelf?title=" + custom.get(item.title)
        : "/shelf/" + slug(item.title),
      !!location.pathname.split("/")[2] ||
        new URLSearchParams(location.search).has("title"),
    );
    document.title = item.title + " · The Shelf — Sardor Sunatullayev";
    share.textContent = "Copy link";
    editTitle(item.title);
    reveal(full, item.title, direction);
    backdrop(item.title, direction);
    updateMetadata(item);
    viewer.querySelector(".position")!.textContent =
      String(index + 1).padStart(2, "0") + " / " + entries.length;
    const rating = viewer.querySelector(".personal strong")!;
    rating.parentElement!.hidden = item.rating == null;
    rating.textContent = item.rating == null ? "" : String(item.rating);
    if (item.rating != null) {
      const outOf = document.createElement("small");
      outOf.textContent = " / 10";
      rating.append(outOf);
    }
    if (!reduced) {
      viewer.querySelectorAll<HTMLElement>(".story > *").forEach((el, i) => {
        el.getAnimations().forEach((a) => a.cancel());
        el.animate(
          [
            { opacity: 0, transform: "translateY(14px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
          {
            duration: 480,
            delay: i * 42,
            fill: "backwards",
            easing: "cubic-bezier(.2,.75,.22,1)",
          },
        );
      });
    }
    prev.disabled = next.disabled = entries.length < 2;
    for (const step of [-1, 1])
      load(entries[(index + step + entries.length) % entries.length].title);
  }
  close.onclick = () => {
    viewer.close();
  };
  viewer.onclick = (e) => {
    if (e.target === viewer) close.click();
  };
  prev.onclick = () => display(index - 1, -1);
  next.onclick = () => display(index + 1);
  viewer.onkeydown = (e) => {
    if (
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement
    )
      return;
    if (e.key === "ArrowLeft") prev.click();
    if (e.key === "ArrowRight") next.click();
  };
  let start: Touch | undefined;
  viewer.ontouchstart = (e) => {
    start =
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement
        ? undefined
        : e.touches[0];
  };
  viewer.ontouchend = (e) => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.4))
      (dx > 0 ? prev : next).click();
    start = undefined;
  };
  list.onpointerleave = hide;
  window.addEventListener("blur", hide);
  window.addEventListener("resize", hide);
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hide();
  });
  const reroll = viewer.querySelector<HTMLButtonElement>("#reroll")!;
  let lastPick = "";
  function pick() {
    if (!entries.length) return;
    const exclude = viewer.open ? entries[index].title : lastPick;
    const choices = entries
      .map((_, i) => i)
      .filter((i) => entries.length === 1 || entries[i].title !== exclude);
    const i = choices[Math.floor(Math.random() * choices.length)];
    lastPick = entries[i].title;
    hide();
    display(i);
    if (!viewer.open) viewer.showModal();
  }
  reroll.onclick = pick;
  return {
    pick,
    get ready() {
      return prepareDetails();
    },
    details: (title: string) => info[title],
    update(data: Item[]) {
      if (
        list.dataset.view === "list" &&
        matchMedia("(any-hover: hover)").matches
      )
        prepareHover();
      nearby.disconnect();
      hide();
      entries = data;
      reroll.disabled = data.length < 2;
    },
    attach(row: HTMLLIElement, button: HTMLButtonElement, i: number) {
      row.dataset.poster = entries[i].title;
      if (list.dataset.view === "showcase") {
        void prepareDetails();
        row.classList.add("feature-row");
        const { title } = entries[i];
        const art = new Image();
        art.alt = "";
        art.className = "feature-scene";
        art.decoding = "async";
        art.loading = i ? "lazy" : "eager";
        art.onerror = () => {
          art.onerror = null;
          art.src = source(title);
        };
        art.src = source(title, "backdrops");
        const meta = document.createElement("span");
        meta.className = "feature-meta";
        const copy = document.createElement("span");
        copy.className = "feature-copy";
        row.append(art, meta, copy);
        describeFeature(row);
      } else if (list.dataset.view === "grid") {
        const art = document.createElement("span");
        art.className = "tile-art";
        const img = new Image();
        img.alt = "";
        const featured = i < 2 && !viewer.open;
        img.loading = featured ? "eager" : "lazy";
        img.fetchPriority = featured ? "high" : "low";
        img.decoding = "async";
        img.onerror = () => art.replaceChildren("Artwork unavailable");
        const url = source(entries[i].title);
        if (deferGrid) img.dataset.src = url;
        else img.src = url;
        art.append(img);
        row.append(art);
      } else if (list.dataset.view !== "wall") {
        nearby.observe(row);
        row.onpointerenter = row.onpointermove = (e) => follow(e, i);
      }
      row.onclick = (event) => {
        hide();
        button.focus({ preventScroll: true });
        display(i, 1, !event.detail);
        viewer.showModal();
      };
    },
  };
}
