import { shotAnalyzer } from "./shot";
import { photos } from "./photos";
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
function updateSplit() {
  grade.style.setProperty("--split", split.value + "%");
  split.setAttribute("aria-valuetext", split.value + "% original");
}
split.oninput = updateSplit;
function setCompare(active: boolean) {
  grade.hidden = !active;
  compare.setAttribute("aria-pressed", String(active));
  if (!active) return;
  analyzer.hide();
  const photo = photos[index];
  const [name, filter] = grades[photo.title as keyof typeof grades] ?? [
    "Mono",
    "grayscale(1)",
  ];
  grade.style.setProperty("--ratio", String(photo.width / photo.height));
  graded.src = photo.src;
  graded.style.filter = filter;
  grade.querySelector("b:last-of-type")!.textContent = name;
  split.setAttribute(
    "aria-label",
    "Compare original with " + name + " color grade",
  );
  split.value = "50";
  updateSplit();
  split.focus({ preventScroll: true });
}
compare.onclick = () => setCompare(!!grade.hidden);
const cover = document.querySelector<HTMLButtonElement>(".cover-print button")!;
cover.onclick = () =>
  show(photos.findIndex((p) => p.src === "/lens/northbound.webp"));
const nav = document.querySelector(".series-nav")!;
const count = document.querySelector("#photo-count")!;
const tiles: HTMLButtonElement[] = [];
let sequence = photos.map((_, i) => i);
let index = 0;
function filter(series: string) {
  sequence = photos.flatMap((photo, i) =>
    series === "All" || photo.series === series ? [i] : [],
  );
  tiles.forEach((tile, i) => (tile.hidden = !sequence.includes(i)));
  count.textContent = sequence.length + " photographs";
  nav
    .querySelectorAll("button")
    .forEach((b) => b.setAttribute("aria-pressed", String(b.value === series)));
}
function moveByPhoto(delta: number) {
  const pos = sequence.indexOf(index);
  show(sequence[(pos + delta + sequence.length) % sequence.length]);
}
function show(n: number) {
  index = (n + photos.length) % photos.length;
  const p = photos[index];
  if (!sequence.includes(index)) filter("All");
  history.replaceState(null, "", "#" + index);
  setCompare(false);
  analyzer.select(p);
  image.src = p.src;
  image.alt = p.alt;
  print.querySelector("strong")!.textContent = p.title;
  print.querySelector("span")!.textContent = p.note;
  const link = print.querySelector("a")!;
  link.hidden = p.series !== "Yusufxona";
  link.href = "/map#" + index;
  if (!print.open) print.showModal();
}
photos.forEach((p, i) => {
  const button = document.createElement("button");
  button.className = "proof-tile";
  button.setAttribute("aria-haspopup", "dialog");
  const img = new Image();
  img.alt = p.alt;
  img.decoding = "async";

  if (i > 1) img.loading = "lazy";
  if (import.meta.env.PROD) {
    img.sizes =
      i % 5 === 0
        ? "(max-width:680px) 88vw, 52vw"
        : "(max-width:680px) 42vw, 36vw";
    img.srcset = `/preview/540${p.src} 540w, ${p.width > 960 ? `/preview/960${p.src} 960w, ` : ""}${p.src} ${p.width}w`;
  }
  img.src = p.src;
  img.width = p.width;
  img.height = p.height;
  const label = document.createElement("span");
  label.textContent = p.title;
  const frame = document.createElement("div");
  frame.append(img);
  const group = document.createElement("small");
  group.textContent = p.series;
  button.append(frame, label, group);
  tiles.push(button);
  button.onclick = () => show(i);
  grid.append(button);
});
for (const series of ["All", ...new Set(photos.map((p) => p.series))]) {
  const b = document.createElement("button");
  b.textContent = b.value = series;
  b.onclick = () => filter(series);
  nav.append(b);
}
filter("All");
prev.onclick = () => moveByPhoto(-1);
next.onclick = () => moveByPhoto(1);
close.onclick = () => print.close();
print.onclose = () => history.replaceState(null, "", location.pathname);
print.onkeydown = (e) => {
  if (e.target === split) return;
  if (e.key === "ArrowLeft") prev.click();
  if (e.key === "ArrowRight") next.click();
};
let start = 0;
image.ontouchstart = (e) => (start = e.touches[0].clientX);
image.ontouchend = (e) => {
  const dx = e.changedTouches[0].clientX - start;
  if (Math.abs(dx) > 55) moveByPhoto(-Math.sign(dx));
};
function fromHash() {
  const n = Number(location.hash.slice(1));
  if (location.hash && photos[n]) show(n);
}
window.addEventListener("hashchange", fromHash);
fromHash();
