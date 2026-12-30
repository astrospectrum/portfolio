import { visit } from "./visit";
import { reduced } from "./preferences";
import { studies } from "./projects/cases";
import { diagram } from "./projects/flow";
import { canWarm } from "./performance";
import type { CaseStudy } from "./projects/cases";

const loadDemo = () => import("./projects/preview");
async function preview(data: CaseStudy) {
  const module = await loadDemo();
  if (data === studies[current] && !document.querySelector("dialog[open]"))
    module.preview(data);
}

const get = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const stage = get(".stage"),
  pitch = get(".pitch"),
  exhibit = get(".exhibit"),
  study = get("#study");
const tabs = Array.from(
  document.querySelectorAll<HTMLAnchorElement>(".titles a"),
);
const covers = Array.from(
  exhibit.querySelectorAll<HTMLElement>(":scope > span"),
);
const refresh = diagram(get(".system"));
const next = get<HTMLAnchorElement>(".up-next");
let current = -1;
function title(element: HTMLElement, [first, last]: string[]) {
  element.textContent = first + last;
}
function select(index: number) {
  if (current === index) return;
  const initial = current === -1;
  const dir = (current + 1) % studies.length === index ? 1 : -1;
  if (!initial && !reduced && scrollY < innerHeight) {
    const old = covers[current].cloneNode(true) as HTMLElement;
    exhibit.querySelector(".departing")?.remove();
    old.classList.add("departing");
    exhibit.append(old);
    old.animate(
      [
        { clipPath: "inset(-30%)" },
        {
          opacity: 0,
          scale: 1.045,
          translate: -dir * 6 + "% 0",
          clipPath: dir > 0 ? "inset(-30% 130% -30% -30%)" : "inset(-30% -30% -30% 130%)",
        },
      ],
      {
        duration: 520,
        easing: "cubic-bezier(.19,1,.22,1)",
        fill: "forwards",
      },
    ).onfinish = () => old.remove();
  }
  current = index;
  const data = studies[index],
    following = studies[(index + 1) % studies.length];
  stage.dataset.project = data.id;
  study.style.setProperty("--accent", data.accent);
  get(".backdrop").style.backgroundImage = 'url("' + data.cover + '")';
  tabs.forEach((link, i) => {
    if (index === i) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
    covers[i].hidden = i !== index;
  });

  get(".eyebrow span").textContent = data.category;
  const live = get<HTMLAnchorElement>(".live-project");
  live.hidden = !data.url.startsWith("https://");
  live.href = data.url;
  live.textContent = "Live site ↗";
  live.ariaLabel = "Live site for " + data.name.join("") + " (opens in a new tab)";
  const heading = get(".pitch h2");
  if (heading.textContent?.trim() !== data.name.join(""))
    title(heading, data.name);
  get(".pitch p").textContent = data.summary;
  get(".open-exhibit").setAttribute(
    "aria-label",
    "Preview " + data.name.join(""),
  );
  get(".byline span").textContent = "0" + (index + 1) + " / " + data.name.join("");
  get(".byline span:last-child").textContent = data.role;
  get(".story h2").textContent = data.headline;
  get(".challenge").textContent = data.problem;
  get(".approach").textContent = data.decision;
  const link = get<HTMLAnchorElement>(".visit");
  link.href = data.url;
  link.target = data.url.startsWith("/") ? "_self" : "_blank";
  link.rel = "noopener";
  link.textContent = data.visit + " ↗";
  get(".review-demo").textContent = data.action;
  get<HTMLAnchorElement>(".code").href = data.repo;
  const engineering = get<HTMLDetailsElement>(".engineering");
  engineering.open = false;
  get(".outcome").textContent = data.result;
  get(".engineering summary").textContent = data.proof;
  get(".engineering p").textContent = data.cost;
  get(".stack div").replaceChildren(
    ...data.stack.map((name) => {
      const el = document.createElement("span");
      el.textContent = name;
      return el;
    }),
  );
  refresh(data);
  next.href = "#" + following.id;
  title(get(".next-name"), following.name);
  next.style.setProperty("--next", 'url("' + following.cover + '")');
  if (reduced) return;
  const easing = "cubic-bezier(.19,1,.22,1)";
  const reveal = (el: Element, from: Keyframe, delay = 0, duration = 620) => {
    el.getAnimations().forEach((a) => a.cancel());
    el.animate([from, {}], { duration, delay, easing, fill: "backwards" });
  };
  reveal(get(".backdrop"), { opacity: 0, scale: 1.09 }, 0, 840);
  Array.from(pitch.children).forEach((el, i) => {
    // The initial heading already animates from first paint in CSS.
    if (initial && el === heading) return;
    reveal(
      el,
      { opacity: 0, translate: "0 20px", clipPath: "inset(0 0 100% 0)" },
      i * 40,
    );
  });
  Array.from(covers[index].children).forEach((el, i) =>
    reveal(
      el,
      {
        opacity: 0,
        translate: dir * 8 + "% 2%",
        scale: 1.045,
      },
      i * 48,
      720,
    ),
  );
  if (!initial)
    study.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 360 });
}
function navigate(index: number) {
  const target = (index + studies.length) % studies.length;
  if (target !== current) history.pushState(null, "", "#" + studies[target].id);
  select(target);
  window.scrollTo({ top: 0, behavior: "instant" });
}
function restore() {
  const index = studies.findIndex((data) => location.hash === "#" + data.id);
  select(index < 0 ? 0 : index);
}
addEventListener("hashchange", restore);
tabs.forEach((link, index) => {
  link.onclick = (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(index);
  };
});
next.onclick = (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  navigate(current + 1);
  get(".pitch h2").focus({ preventScroll: true });
};
get(".reel button").onclick = () => navigate(current - 1);
get(".reel button:last-child").onclick = () => navigate(current + 1);
stage.onkeydown = (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey) return;
  const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
  if (delta) {
    e.preventDefault();
    navigate(current + delta);
    tabs[current].focus({ preventScroll: true });
  }
};
let start: PointerEvent | undefined,
  swiped = false;
stage.onpointerdown = (e) => {
  swiped = false;
  if (e.isPrimary && e.pointerType !== "mouse") start = e;
};
stage.onpointercancel = () => (start = undefined);
stage.onpointerup = (e) => {
  if (!start || start.pointerId !== e.pointerId) return;
  const dx = e.clientX - start.clientX;
  if (Math.abs(dx) > Math.max(48, 1.6 * Math.abs(e.clientY - start.clientY))) {
    swiped = true;
    navigate(current - Math.sign(dx));
  }
  start = undefined;
};
stage.addEventListener(
  "click",
  (e) => {
    if (swiped && e.detail) {
      e.preventDefault();
      e.stopPropagation();
      swiped = false;
    }
  },
  true,
);
if (!reduced) {
  let frame = 0;
  let x = 0,
    y = 0;
  function tilt() {
    frame = 0;
    exhibit.style.setProperty("--tilt", (x / innerWidth - 0.5) * 10 + "deg");
    exhibit.style.setProperty("--lift", (y / innerHeight - 0.5) * -9 + "deg");
  }
  stage.onpointermove = (e) => {
    if (e.pointerType !== "mouse") return;
    x = e.clientX;
    y = e.clientY;
    if (!frame) frame = requestAnimationFrame(tilt);
  };
  stage.onpointerleave = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    exhibit.removeAttribute("style");
  };
}
for (const button of document.querySelectorAll<HTMLElement>(
  ".preview-action, .open-exhibit, .review-demo",
)) {
  for (const event of ["pointerenter", "focus"])
    button.addEventListener(event, () => {
      if (canWarm()) void loadDemo();
    });
  button.onclick = () => void preview(studies[current]);
}
get<HTMLAnchorElement>(".cta a").onclick = (e) => {
  e.preventDefault();
  study.focus({ preventScroll: true });
  study.scrollIntoView({ behavior: reduced ? "instant" : "smooth" });
};
const resume = visit("projects", () => ({
  id: studies[current].id,
  top: scrollY,
}));
if (resume && studies.some((study) => study.id === resume.id))
  history.replaceState(history.state, "", "#" + resume.id);
restore();
if (resume) scrollTo({ top: resume.top, behavior: "instant" });

const requestURL = new URL(location.href);
if (
  requestURL.searchParams.has("demo") &&
  ["#astrospectrum", "#astro-meet"].includes(location.hash)
) {
  requestURL.searchParams.delete("demo");
  history.replaceState(history.state, "", requestURL);
  preview(studies[current]);
  get("#demo").addEventListener(
    "close",
    () => get(".preview-action").focus({ preventScroll: true }),
    { once: true },
  );
}
