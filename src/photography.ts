import { shotAnalyzer } from "./shot";
import { photos } from "./photos";
const grid = document.querySelector(".proofs-grid")!;
const print = document.querySelector<HTMLDialogElement>("#print")!;
const image = print.querySelector("img")!;
const [prev, next, close] = print.querySelectorAll("button");
const analyzer = shotAnalyzer(print, print.querySelector(".print-caption")!);
let index = 0;
function show(n: number) {
  index = (n + photos.length) % photos.length;
  const p = photos[index];
  history.replaceState(null, "", "#" + index);
  analyzer.select(p);
  image.src = p.src;
  image.alt = p.alt;
  print.querySelector("strong")!.textContent = p.title;
  print.querySelector("span")!.textContent = p.note;
  print.querySelector("a")!.href = "/map#" + index;
  if (!print.open) print.showModal();
}
photos.forEach((p, i) => {
  const button = document.createElement("button");
  button.className = "proof-tile";
  button.setAttribute("aria-haspopup", "dialog");
  const img = new Image();
  img.alt = p.alt;
  img.decoding = "async";
  img.fetchPriority = i < 2 ? "high" : "auto";
  if (import.meta.env.PROD) {
    img.sizes = "44vw";
    img.srcset = `/preview/540${p.src} 540w, /preview/960${p.src} 960w, ${p.src} ${p.width}w`;
  }
  img.src = p.src;
  img.width = p.width;
  img.height = p.height;
  const label = document.createElement("span");
  label.textContent = p.title;
  button.append(img, label);
  button.onclick = () => show(i);
  grid.append(button);
});
prev.onclick = () => show(index - 1);
next.onclick = () => show(index + 1);
close.onclick = () => print.close();
print.onclose = () => history.replaceState(null, "", location.pathname);
print.onkeydown = (e) => {
  if (e.key === "ArrowLeft") prev.click();
  if (e.key === "ArrowRight") next.click();
};
let start = 0;
image.ontouchstart = (e) => (start = e.touches[0].clientX);
image.ontouchend = (e) => {
  const dx = e.changedTouches[0].clientX - start;
  if (Math.abs(dx) > 55) show(index - Math.sign(dx));
};
function fromHash() {
  const n = Number(location.hash.slice(1));
  if (location.hash && photos[n]) show(n);
}
window.addEventListener("hashchange", fromHash);
fromHash();
