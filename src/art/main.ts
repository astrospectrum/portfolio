import { qualityController } from "../performance";
import { visit } from "../visit";
import { paintings } from "./paintings";
import { renderer } from "./renderer";

const get = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const wall = get("#wall"),
  canvas = get<HTMLCanvasElement>("#wall canvas");
const notes = get<HTMLDialogElement>("#notes"),
  print = get<HTMLDialogElement>("#print");
const motion = get<HTMLButtonElement>("#motion");
const number = (n: number) => String(n).padStart(2, "0");
const media = matchMedia("(prefers-reduced-motion: reduce)");
const minimal = () =>
  media.matches || document.documentElement.classList.contains("lite");
let active = -1,
  paused = false;
const frames = paintings.map((work, i) => {
  const img = new Image();
  img.alt = "";
  img.hidden = true;
  wall.append(img);
  const section = document.createElement("section");
  section.id = work.id;
  section.setAttribute("aria-labelledby", work.id + "-title");
  const caption = document.createElement("div");
  caption.className = "caption";
  const style = document.createElement("p");
  style.textContent = work.style;
  const heading = document.createElement("h1");
  heading.id = work.id + "-title";
  heading.textContent = work.title;
  const alt = document.createElement("span");
  alt.hidden = true;
  alt.id = work.id + "-alt";
  alt.textContent = work.alt;
  section.setAttribute("aria-describedby", alt.id);
  caption.append(style, heading, alt);
  section.append(caption);
  get("#journey").append(section);
  const button = document.createElement("button");
  button.title = work.title;
  button.setAttribute("aria-label", work.title);
  button.onclick = () => go(i);
  get("nav").append(button);
  return { img, button, section, caption };
});
function stillImage(i: number) {
  const image = frames[i].img;
  if (!image.hasAttribute("src")) {
    image.onload = schedule;
    image.src = "/art/" + paintings[i].id + ".webp";
  }
  return image;
}
function go(i: number) {
  frames[i]?.section.scrollIntoView({
    behavior: minimal() ? "instant" : "smooth",
  });
}
// Decode only the current scene and its immediate transition partners.
const trails = paintings.map(() => new Image());
const ready = new Set<number>();
const quality = qualityController(0.76);
const failed = new Set<number>();
let fallback = false;
// The animated painting already contains the entire landscape. Only request
// a separate still when motion is disabled or the renderer is slow to start.
const grace = window.setTimeout(() => {
  fallback = true;
  schedule();
}, 450);
function prepare(i: number) {
  const image = trails[i];
  if (!image || image.hasAttribute("src")) return;
  image.fetchPriority = i === active ? "high" : "low";
  image.src = "/art/trail/" + paintings[i].id + ".webp";
  image
    .decode()
    .then(() => {
      ready.add(i);
      if (!minimal() && !paused && !document.hidden) draw?.warm(i);
      schedule();
    })
    .catch(() => {
      failed.add(i);
      schedule();
    });
}
let previousPosition = -1,
  previousStill = false;
let draw: Awaited<ReturnType<typeof renderer>>,
  frame = 0,
  last = 0;
function schedule() {
  if (!frame && !document.hidden) frame = requestAnimationFrame(render);
}
const finalSection = frames[frames.length - 1].section;
let endTop = finalSection.offsetTop;
let endHeight = document.documentElement.scrollHeight;
let height = frames[0].section.getBoundingClientRect().height;
const layout = new ResizeObserver(() => {
  endTop = finalSection.offsetTop;
  endHeight = document.documentElement.scrollHeight;
  height = frames[0].section.getBoundingClientRect().height;
  schedule();
});
layout.observe(frames[0].section);
layout.observe(document.body);
function render(now: number) {
  frame = 0;
  if (document.hidden || document.querySelector("dialog[open]")) return;
  if (!height) return;
  if (
    now - last < (Math.abs(scrollY - previousPosition * height) > 1 ? 0 : 30) &&
    draw &&
    !minimal() &&
    !paused
  ) {
    schedule();
    return;
  }
  const target = Math.max(0, Math.min(frames.length, scrollY / height));
  // Ease wheel ticks and touch flings without intercepting native scrolling.
  let still = minimal() || paused || !draw;
  const diff = target - previousPosition;
  const pos =
    still || previousPosition < 0 || Math.abs(diff) < 0.00008
      ? target
      : previousPosition +
        diff * (1 - Math.exp(-Math.min(64, now - last) / 95));
  const base = Math.min(frames.length - 1, Math.floor(pos));
  const local = pos - base;
  const mix =
    base === frames.length - 1
      ? 0
      : Math.min(1, Math.max(0, (local - 0.42) / 0.58));
  const index = base + Number(mix >= 0.5);
  if (!still) {
    prepare(base);
    // Give the visible texture the connection before warming either neighbor.
    if (mix > 0 || (ready.has(base) && (local > 0.025 || target > base + 0.1)))
      prepare(base + 1);
    if (ready.has(base) && (local < 0.3 || diff < 0)) prepare(base - 1);
    still = !ready.has(base) || (mix > 0 && !ready.has(base + 1));
  }
  // Keep the previous frame visible until the replacement still is ready.
  if (
    still &&
    (minimal() ||
      paused ||
      fallback ||
      failed.has(base) ||
      (mix > 0 && failed.has(base + 1)))
  ) {
    const image = stillImage(index);
    if (image.complete && image.naturalWidth && image.hidden) {
      for (const { img } of frames) img.hidden = img !== image;
      canvas.hidden = true;
    }
  } else if (!still && canvas.hidden) {
    clearTimeout(grace);
    canvas.hidden = false;
    for (const { img } of frames) img.hidden = true;
  }
  if (active !== index) {
    const work = paintings[index];
    frames.forEach(({ button }, i) => {
      if (i === index) button.setAttribute("aria-current", "location");
      else button.removeAttribute("aria-current");
    });
    if (active !== -1) history.replaceState(null, "", "#" + work.id);
    active = index;
    get(".count").textContent =
      number(index + 1) + " / " + number(frames.length);
    get("#notes h3").textContent = work.title + " · " + work.style;
    get("#note").textContent = work.note;
    get("#making").textContent = work.making;
    get<HTMLDetailsElement>(".artist-note").open = false;
  }
  if (motion.hidden !== (minimal() || !draw))
    motion.hidden = minimal() || !draw;
  if (previousPosition !== pos || previousStill !== still) {
    const end = target >= frames.length - 0.02;
    const next = get("#next");
    if (next.dataset.end !== String(end)) {
      next.dataset.end = String(end);
      get("#next span").textContent = end ? "Back to top" : "Scroll";
      get("#next svg").style.rotate = end ? "180deg" : "0deg";
    }
    previousPosition = pos;
    previousStill = still;
    const lastSection = endTop;
    const endProgress =
      (scrollY - lastSection) /
      Math.max(1, endHeight - innerHeight - lastSection);
    frames.forEach(({ button, caption }, i) => {
      const value = i === frames.length - 1 ? endProgress : pos - i;
      button.style.setProperty(
        "--fill",
        String(Math.min(1, Math.max(0, value))),
      );
      caption.style.opacity = String(
        i === index ? (still ? 1 : Math.min(1, Math.abs(mix - 0.5) * 4)) : 0,
      );
    });
  }
  if (!still && draw) {
    const moving = Math.abs(diff * height) > 1;
    draw(
      base,
      mix,
      local,
      now,
      quality(now - last, true, moving ? 16.67 : 33.33),
    );
    last = now;
    schedule();
  } else if (draw && !minimal() && !paused && pos !== target) {
    schedule();
  }
}
const initial = paintings.findIndex((p) => p.id === location.hash.slice(1));
const resume = visit("art", () => ({ progress: scrollY / height }));
if (resume && Number.isFinite(resume.progress))
  scrollTo({ top: resume.progress * height, behavior: "instant" });
else if (initial >= 0)
  frames[initial].section.scrollIntoView({ behavior: "instant" });
render(performance.now());
let initialized = false,
  generation = 0;
async function initialize() {
  if (document.getElementById("passage")) {
    requestAnimationFrame(initialize);
    return;
  }
  schedule();
  if (initialized || minimal()) return;
  initialized = true;
  const token = ++generation;
  try {
    prepare(active);
    const scene = await renderer(canvas, trails);
    if (token !== generation) return;
    draw = scene;
    schedule();
  } catch (error) {
    fallback = true;
    schedule();
    console.warn("Using still paintings", error);
  }
}
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  generation++;
  fallback = true;
  draw = undefined;
  schedule();
});
canvas.addEventListener("webglcontextrestored", () => {
  initialized = false;
  void initialize();
});
requestAnimationFrame(initialize);
window.addEventListener("secret-resume", schedule);
media.addEventListener("change", initialize);
window.addEventListener("scroll", schedule, { passive: true });
window.addEventListener("resize", schedule);
document.addEventListener("visibilitychange", schedule);
document.addEventListener("close", schedule, true);
motion.onclick = () => {
  paused = !paused;
  const label = paused ? "Play motion" : "Pause motion";
  motion.title = label;
  motion.setAttribute("aria-label", label);
  get("#motion path").setAttribute(
    "d",
    paused ? "M7 4v16l12-8Z" : "M8 5v14M16 5v14",
  );
  schedule();
};
get("#next").onclick = () => {
  if (get("#next").dataset.end === "true") go(0);
  else if (active === frames.length - 1)
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: minimal() ? "instant" : "smooth",
    });
  else go(active + 1);
};
get("#about").onclick = () => notes.showModal();
get("#expand").onclick = () => {
  const img = get<HTMLImageElement>("#print img");
  img.src = stillImage(active).src;
  img.alt = paintings[active].alt;
  print.showModal();
};
print.onclick = () => print.close();
notes.onclick = (e) => {
  const r = notes.getBoundingClientRect();
  if (
    e.clientX < r.left ||
    e.clientX > r.right ||
    e.clientY < r.top ||
    e.clientY > r.bottom
  )
    notes.close();
};
window.addEventListener("keydown", (e) => {
  if (
    document.querySelector("dialog[open]") ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return;
  if (["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"].includes(e.key)) {
    e.preventDefault();
    go(active + (["ArrowDown", "ArrowRight"].includes(e.key) ? 1 : -1));
  }
});
