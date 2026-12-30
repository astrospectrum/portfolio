import { imageAhead } from "./performance";
import { viewerHistory, visit } from "./visit";
import { exhibition, morph, wallpaper } from "./exhibition";
import { reduced } from "./preferences";
import { rememberGrid, read, type Photo } from "./library";
import { printTools } from "./print-tools";
import { shotAnalyzer } from "./shot";
import { photos } from "./photos";
async function gallery() {
  const incoming = read<Photo>("photos");
  const uploads: Awaited<typeof incoming> = [];
  const base = photos.length;
  const collection: (Photo & {
    src: string;
    location: string;
    width: number;
    height: number;
  })[] = [...photos];
  const ahead = imageAhead();
  let direction = 1;
  const grid = document.querySelector(".proofs-grid")!;
  const print = document.querySelector<HTMLDialogElement>("#print")!;
  const image = print.querySelector("img")!;
  const [prev, next, close] = print.querySelectorAll("button");
  const grades = {
    "Still Water": ["Silver", "grayscale(1) contrast(1.22)"],
    "In Bloom": [
      "Soft film",
      "sepia(.34) saturate(.78) contrast(.88) brightness(1.12)",
    ],
    "Long Shadows": ["Honey", "sepia(.62) saturate(1.45) contrast(1.08)"],
    "The Blue Tower": [
      "Cyanotype",
      "grayscale(1) sepia(1) hue-rotate(155deg) saturate(2) contrast(1.2)",
    ],
    Afterglow: ["Ember", "sepia(.32) saturate(1.65) contrast(1.12)"],
  } as const;
  const compare = print.querySelector<HTMLButtonElement>("#compare")!;
  const grade = print.querySelector<HTMLElement>("#grade")!;
  const split = grade.querySelector("input")!;
  const graded = grade.querySelector("img")!;
  const analyzer = shotAnalyzer(
    print,
    print.querySelector(".print-caption")!,
    () => setCompare(false),
  );
  const tools = printTools(print, image, () => {
    setCompare(false);
    analyzer.hide();
  });
  function updateSplit() {
    grade.style.setProperty("--split", split.value + "%");
    split.setAttribute("aria-valuetext", split.value + "% original");
  }
  split.oninput = updateSplit;
  function setCompare(active: boolean) {
    grade.hidden = !active;
    compare.setAttribute("aria-pressed", String(active));
    if (!active) return;
    tools.reset();
    analyzer.hide();
    const photo = collection[index];
    const [name, filter] = grades[photo.title as keyof typeof grades] ?? [
      "Mono",
      "grayscale(1)",
    ];

    const pair = index === 3 ? 4 : index === 4 ? 3 : -1;
    grade.querySelector("b")!.textContent =
      pair >= 0 ? photo.title : "Original";
    grade.style.setProperty(
      "--ratio",
      String(
        photo.width
          ? photo.width / photo.height
          : image.naturalWidth / image.naturalHeight || 1,
      ),
    );
    graded.src = pair >= 0 ? collection[pair].src : photo.src;
    graded.style.filter = pair >= 0 ? "none" : filter;
    grade.querySelector("b:last-of-type")!.textContent =
      pair >= 0 ? collection[pair].title : name;
    split.setAttribute(
      "aria-label",
      pair >= 0
        ? "Compare the tower at two times of day"
        : "Compare original with " + name + " color grade",
    );
    split.value = "50";
    updateSplit();
    split.focus({ preventScroll: true });
  }
  compare.onclick = () => setCompare(!!grade.hidden);
  const cover = document.querySelector<HTMLButtonElement>(
    ".cover-print button",
  )!;
  cover.onclick = () =>
    show(
      collection.findIndex((p) => p.src === "/lens/northbound.webp"),
      document.querySelector<HTMLImageElement>(".cover-print img")!,
    );
  const nav = document.querySelector(".series-nav")!;
  const count = document.querySelector("#photo-count")!;
  const tiles: HTMLButtonElement[] = [];
  let sequence = collection.map((_, i) => i);
  let index = 0;
  function filter(series: string) {
    sequence = collection.flatMap((photo, i) =>
      series === "All" || photo.series === series ? [i] : [],
    );
    tiles.forEach((tile, i) => (tile.hidden = !sequence.includes(i)));
    count.textContent = sequence.length + (sequence.length === 1 ? " photograph" : " photographs");
    nav
      .querySelectorAll("button")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.value === series)),
      );
  }
  function moveByPhoto(delta: number) {
    direction = Math.sign(delta);
    const pos = sequence.indexOf(index);
    show(sequence[(pos + delta + sequence.length) % sequence.length]);
  }
  let origin: HTMLImageElement | undefined,
    closing = false;
  const remember = viewerHistory(
    print,
    "photo",
    (id) => show(Number(id)),
    location.pathname,
  );
  function show(n: number, source?: HTMLImageElement) {
    if (closing) return;
    const first = !print.open;

    index = (n + collection.length) % collection.length;
    const p = collection[index];
    origin = source ?? tiles[index]?.querySelector("img") ?? undefined;
    if (!sequence.includes(index)) filter("All");
    remember(
      String(index),
      "#" + (index >= base ? uploads[index - base].id : index),
      !source && first,
    );
    tools.select(p.series);
    compare.textContent =
      index === 3 || index === 4 ? "Compare towers" : "Compare";
    print.querySelector<HTMLElement>(".shot-toggle")!.hidden = index >= base;
    print.querySelector("a")!.hidden = index >= base;
    setCompare(false);
    analyzer.select(p);
    story.hidden = index >= base;
    image.src = p.src;
    ahead.clear();
    if (first) direction = 1;
    const neighbor =
      sequence[
        (sequence.indexOf(index) + direction + sequence.length) %
          sequence.length
      ];
    if (neighbor !== index && neighbor < base)
      ahead.warm(collection[neighbor].src, 320);
    image.alt = p.alt;
    print.querySelector("strong")!.textContent = p.title;
    print.querySelector("span")!.textContent = p.note;
    const link = print.querySelector("a")!;
    link.title = p.location;
    link.href = "/map#" + index;
    if (!print.open) print.showModal();
    if (index < base)
      window.dispatchEvent(
        new CustomEvent("stamp", { detail: ["photo", String(index)] }),
      );
    if (first && source) morph(image, source);
    else if (!reduced)
      image.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 290 });
  }
  print.addEventListener("close", ahead.clear);
  function appendPhoto(p: (typeof collection)[number], i: number) {
    const button = document.createElement("button");
    button.className = "proof-tile";
    if (i < base) {
      button.addEventListener("pointerenter", (event) => {
        if (event.pointerType === "mouse" && !print.open) ahead.warm(p.src, 180);
      });
      button.addEventListener("pointerleave", () => {
        if (!print.open) ahead.clear();
      });
    }
    button.setAttribute("aria-haspopup", "dialog");
    const img = new Image();
    img.alt = p.alt;
    img.decoding = "async";

    if (i > 1) img.loading = "lazy";
    if (i < base && import.meta.env.PROD) {
      img.sizes =
        i % 5 === 0
          ? "(max-width:680px) 88vw, 52vw"
          : "(max-width:680px) 42vw, 36vw";
      img.srcset = `/preview/540${p.src} 540w, ${p.width > 960 ? `/preview/960${p.src} 960w, ` : ""}${p.src} ${p.width}w`;
    }
    img.src = p.src;
    if (p.width) {
      img.width = p.width;
      img.height = p.height;
    }
    const label = document.createElement("span");
    label.textContent = p.title;
    const frame = document.createElement("div");
    frame.append(img);
    const group = document.createElement("small");
    group.textContent = p.series;
    button.append(frame, label, group);
    tiles.push(button);
    img.draggable = false;
    if (!img.complete) {
      img.classList.add("pending");
      img.onload = img.onerror = () => img.classList.remove("pending");
    }
    button.onclick = () => show(i, img);
    grid.append(button);
  }
  collection.forEach(appendPhoto);
  const filters = new Set<string>();
  function addSeries(series: string) {
    if (filters.has(series)) return;
    filters.add(series);
    const b = document.createElement("button");
    b.textContent = b.value = series;
    b.onclick = () => filter(series);
    nav.append(b);
  }
  addSeries("All");
  for (const p of collection) addSeries(p.series);
  filter("All");
  prev.onclick = () => moveByPhoto(-1);
  next.onclick = () => moveByPhoto(1);
  close.onclick = () => {
    if (closing) return;
    const animation =
      origin && !tools.zoomed && grade.hidden
        ? morph(image, origin, true)
        : null;
    if (!animation) {
      print.close();
      return;
    }
    closing = true;
    animation.finished
      .catch(() => {})
      .finally(() => {
        closing = false;
        print.close();
      });
  };
  print.oncancel = (e) => {
    if (e.defaultPrevented) return;
    e.preventDefault();
    close.click();
  };
  const toggle = document.querySelector<HTMLButtonElement>(".modes-toggle")!;
  const options = document.querySelector<HTMLElement>("#gallery-options")!;
  function setOptions(open: boolean) {
    options.hidden = !open;
    toggle.ariaExpanded = String(open);
  }
  toggle.onclick = () => setOptions(!!options.hidden);
  options.onkeydown = (event) => {
    if (event.key !== "Escape") return;
    setOptions(false);
    toggle.focus();
  };
  const enter = document.querySelector<HTMLButtonElement>(".enter-exhibition")!;
  const roll = options.querySelector<HTMLButtonElement>(".roll-switch")!;
  const sheet = options.querySelector<HTMLButtonElement>(".sheet-switch")!;
  const negative = options.querySelector<HTMLButtonElement>(".negative-switch")!;
  const table = options.querySelector<HTMLButtonElement>(".open-table")!;
  const showTable = () => void import("./lighttable").then((m) => m.table());
  table.onclick = showTable;
  if (location.hash.startsWith("#table=")) showTable();
  enter.onclick = () => exhibition(collection, show, sequence);

  negative.onclick = () => {
    const on = grid.classList.toggle("negatives");
    negative.ariaPressed = String(on);
    print.classList.toggle("develop", on);
  };
  const story = document.createElement("button");
  story.textContent = "Photo story";
  story.onclick = () =>
    void import("./lighttable").then((m) => m.inspect(index));
  print.querySelector(".print-caption")!.append(story);
  const save = document.createElement("button");
  save.textContent = "Wallpaper";
  save.onclick = () => wallpaper(image);
  print.querySelector(".print-caption")!.append(save);
  const strip = grid as HTMLElement;
  function layout(mode: "roll" | "film-sheet") {
    const enable = !grid.classList.contains(mode);
    grid.classList.toggle("roll", enable && mode === "roll");
    grid.classList.toggle("film-sheet", enable && mode === "film-sheet");
    roll.ariaPressed = String(grid.classList.contains("roll"));
    sheet.ariaPressed = String(grid.classList.contains("film-sheet"));
  }
  sheet.onclick = () => layout("film-sheet");
  roll.onclick = () => layout("roll");
  const resume = visit("photography", () => ({
    series: nav.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
      ?.value,
    sheet: grid.classList.contains("film-sheet"),
    roll: grid.classList.contains("roll"),
    negatives: grid.classList.contains("negatives"),
    left: strip.scrollLeft,
    top: scrollY,
  }));
  if (resume) {
    if (collection.some((p) => p.series === resume.series))
      filter(resume.series!);
    if (resume.sheet) sheet.click();
    if (resume.roll) roll.click();
    if (resume.negatives) negative.click();
    strip.scrollLeft = resume.left;
    if (!location.hash) scrollTo({ top: resume.top, behavior: "instant" });
  }
  let x = 0,
    v = 0,
    t = 0,
    down = false,
    dragged = false,
    frame = 0;
  strip.onpointerdown = (e) => {
    if (
      !grid.classList.contains("roll") ||
      e.pointerType !== "mouse" ||
      e.button !== 0
    )
      return;
    cancelAnimationFrame(frame);
    x = e.clientX;
    v = 0;
    t = e.timeStamp;
    down = true;
    dragged = false;
  };
  strip.onpointermove = (e) => {
    if (!down || !e.buttons) return;
    const dx = x - e.clientX;
    if (!dragged && Math.abs(dx) < 5) return;
    strip.setPointerCapture(e.pointerId);
    dragged = true;
    strip.style.scrollSnapType = "none";
    strip.scrollLeft += dx;
    v = 0.6 * v + (0.4 * dx) / Math.max(8, e.timeStamp - t);
    x = e.clientX;
    t = e.timeStamp;
  };
  strip.addEventListener(
    "click",
    (e) => {
      if (dragged && e.detail) {
        e.stopPropagation();
        dragged = false;
      }
    },
    true,
  );
  strip.onpointercancel = () => {
    down = dragged = false;
    strip.style.scrollSnapType = "";
  };
  strip.onpointerup = (e) => {
    down = false;
    if (!dragged) return;
    if (reduced || e.timeStamp - t > 90) v = 0;
    t = e.timeStamp;
    function coast(now: number) {
      const dt = Math.max(0, Math.min(48, now - t));
      t = now;
      strip.scrollLeft += v * dt;
      v *= Math.exp(-dt / 155);
      if (Math.abs(v) > 0.04) frame = requestAnimationFrame(coast);
      else strip.style.scrollSnapType = "";
    }
    frame = requestAnimationFrame(coast);
  };
  let tick = -1;
  strip.onscroll = () => {
    const pos = Math.floor(strip.scrollLeft / 260);
    if (pos !== tick) {
      tick = pos;
      window.dispatchEvent(new Event("portfolio-tick"));
    }
  };

  print.onkeydown = (e) => {
    if (e.target === split) return;
    if (e.key === "ArrowLeft") prev.click();
    if (e.key === "ArrowRight") next.click();
  };
  let start = 0,
    startY = 0;
  image.ontouchstart = (e) => {
    start = e.touches[0].clientX;
    startY = e.touches[0].clientY;
  };
  image.ontouchend = (e) => {
    if (tools.zoomed) return;
    const dx = e.changedTouches[0].clientX - start;
    if (
      !e.touches.length &&
      Math.abs(dx) >
        Math.max(55, Math.abs(e.changedTouches[0].clientY - startY) * 1.35)
    )
      moveByPhoto(-Math.sign(dx));
  };
  function fromHash() {
    if (print.open && history.state?.viewer === "photo") return;
    const hash = location.hash.slice(1);
    if (hash && document.getElementById(hash)?.closest("#stories")) {
      document.getElementById(hash)!.scrollIntoView({ behavior: "instant" });
      return;
    }
    const n = /^\d+$/.test(hash)
      ? Number(hash)
      : uploads.findIndex((p) => p.id === hash) + base;
    if (!/^\d+$/.test(hash) && n < base) return;
    if (location.hash && collection[n]) show(n);
  }
  window.addEventListener("hashchange", fromHash);
  if (location.hash === "#exhibition") enter.click();
  fromHash();
  rememberGrid(grid);
  // Append uploads without replacing the local gallery or its active viewer.
  const rows = await incoming;
  if (!rows.length) return;
  const active =
    nav.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.value ??
    "All";
  uploads.push(...rows);
  for (const { id, value, updated } of rows) {
    const photo = {
      ...value,
      src: "/api/content?image=" + id + "&v=" + encodeURIComponent(updated),
      location: "",
      width: 0,
      height: 0,
    };
    collection.push(photo);
    appendPhoto(photo, collection.length - 1);
    addSeries(photo.series);
  }
  const restored = resume?.series;
  filter(
    active === "All" &&
      restored &&
      !photos.some((p) => p.series === restored) &&
      filters.has(restored)
      ? restored
      : active,
  );
  if (!print.open && rows.some((row) => row.id === location.hash.slice(1)))
    fromHash();
}
void gallery();
