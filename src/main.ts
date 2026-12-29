import { homeLayout } from "./home-layout";
import { direction } from "./direction";
import { day, stored, save } from "./day";
import "./night.css";
import "./worlds.css";
import { reduced } from "./preferences";
import { opening, setupOpening, audioContext } from "./opening";

import { cinema } from "./cinema";
import { length as trackLength } from "./camera/layout";
import "./lens.css";

const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!;
// Direct fragment loads must settle before the pinned gallery starts tracking scroll.
document.addEventListener(
  "click",
  (event) => {
    if (event.target instanceof Element && event.target.closest('a[href^="#"]'))
      document.documentElement.classList.add("user-navigation");
  },
  true,
);
// Avoid loading locale data and ticking the hidden clocks during the intro.
function startClock() {
  opening.removeEventListener("submit", startClock);
  opening.removeEventListener("close", startClock);
  // Tashkent shares the fixed UTC+5 offset used by the daylight model.
  const clock = () => new Date(Date.now() + 5 * 3600000).toISOString().slice(11, 19);
  const clocks = new Set<Element>();
  let timer = 0;
  function tick() {
    clearTimeout(timer);
    if (document.hidden || !clocks.size) return;
    const time = clock();
    clocks.forEach((el) => (el.textContent = time));
    timer = window.setTimeout(tick, 1010 - Date.now() % 1000);
  }
  const visible = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) clocks.add(entry.target);
      else clocks.delete(entry.target);
    }
    tick();
  }, { rootMargin: "100px" });
  const initialTime = clock();
  document.querySelectorAll("time").forEach((el) => {
    el.textContent = initialTime;
    visible.observe(el);
  });
  document.addEventListener("visibilitychange", tick);
}

if (!reduced)
  $(".lens-track").style.height = `calc(100dvh + ${trackLength}svh)`;

const menu = $<HTMLDialogElement>("#navigation");
const menuButton = $("#menu");
const header = $("header");
const chapters = Array.from(
  document.querySelectorAll<HTMLElement>(".chapter"),
);
const shortcuts = Array.from(
  header.querySelectorAll<HTMLAnchorElement>(".shortcuts a"),
);
const sectionName = $(".current-section");
const links = document.querySelectorAll<HTMLAnchorElement>(
  'header a, #navigation a[href^="#"]',
);
let current = "";
let directionOrigin = 0;
const shortcutBar = $(".shortcuts");
function positionMarker() {
  const active = shortcuts.find((link) => link.hasAttribute("aria-current"));
  if (active && active.offsetWidth) {
    shortcutBar.style.setProperty("--marker-x", `${active.offsetLeft + active.offsetWidth / 2}px`);
  }
}
new ResizeObserver(positionMarker).observe(shortcutBar);

function updateNavigation() {
  const layout = homeLayout();
  const y = scrollY;
  const distance = layout.height - innerHeight;
  const progress = Math.max(0, Math.min(1, y / Math.max(1, distance)));
  let id = "home";
  for (const chapter of chapters) {
    if (layout.bounds.get(chapter.id)!.top <= y + innerHeight * 0.38)
      id = chapter.id;
  }
  if (distance > 0 && y >= distance - 2) id = "contact";

  const compact = y > Math.min(100, innerHeight * 0.12);
  header.classList.toggle("compact", compact);
  // Ignore small changes in direction from touch momentum.
  if (!compact || Math.abs(y - directionOrigin) > 14) {
    header.classList.toggle("returning", compact && y < directionOrigin);
    directionOrigin = y;
  }
  header.style.setProperty("--remaining", String(1 - progress));
  if (current === id) return;
  const previous = current;
  current = id;
  const hash = "#" + id;
  sectionName.textContent =
    shortcuts.find((a) => a.hash === hash)?.textContent ??
    (id === "explore" ? "Explore" : "Home");
  for (const a of links) {
    if (a.hash === hash) a.setAttribute("aria-current", "location");
    else a.removeAttribute("aria-current");
  }
  requestAnimationFrame(positionMarker);
  if (!reduced && previous) {
    const from = chapters.findIndex((chapter) => chapter.id === previous);
    const to = chapters.findIndex((chapter) => chapter.id === id);
    sectionName.getAnimations().forEach((animation) => animation.cancel());
    sectionName.animate(
      [{ opacity: 0, transform: `translateY(${to > from ? 9 : -9}px)` },
       { opacity: 1, transform: "translateY(0)" }],
      { duration: 360, easing: "cubic-bezier(.22,1,.36,1)" },
    );
  }
}
// ResizeObserver supplies the initial measurement after the browser lays out the page.
let scrollFrame = 0;
const tasks = [updateNavigation];
window.addEventListener(
  "scroll",
  () => {
    if (!scrollFrame)
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        for (const fn of tasks) fn();
      });
  },
  { passive: true },
);
window.addEventListener("resize", updateNavigation);
new ResizeObserver(updateNavigation).observe(document.body);

let menuMotion: Animation | undefined;
let closing = false;

function menuCircle() {
  const rect = menuButton.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const radius = Math.hypot(
    Math.max(x, innerWidth - x),
    Math.max(y, innerHeight - y),
  );
  const circle = (r: number) => `circle(${r}px at ${x}px ${y}px)`;
  return [circle(0), circle(Math.ceil(radius))];
}

menu.onclose = () => {
  if (menu.open) return;
  menuMotion?.cancel();
  menuMotion = undefined;
  closing = false;
  menuButton.setAttribute("aria-expanded", "false");
};
menuButton.onclick = () => {
  closing = false;
  menuMotion?.cancel();
  const clipPath = menuCircle();
  menuButton.setAttribute("aria-expanded", "true");
  menu.showModal();
  if (reduced) return;
  menuMotion = menu.animate(
    { clipPath },
    {
      duration: 480,
      easing: "cubic-bezier(.22,.8,.25,1)",
    },
  );
};

function dismissMenu() {
  if (closing) return;
  if (reduced) return menu.close();
  closing = true;
  const [end, start] = menuCircle();
  const currentClip = getComputedStyle(menu).clipPath;
  menuMotion?.cancel();
  menuMotion = menu.animate(
    { clipPath: [currentClip === "none" ? start : currentClip, end] },
    { duration: 280, easing: "cubic-bezier(.55,0,.75,.4)", fill: "forwards" },
  );
  menuMotion.onfinish = () => menu.close();
}
menu.oncancel = (event) => {
  event.preventDefault();
  dismissMenu();
};
$("#close").onclick = dismissMenu;
menu.onclick = (event) => {
  if (event.target instanceof Element && event.target.closest("a")) {
    if (!menu.querySelector(".portal-preview[data-expand]")) menu.close();
    else
      setTimeout(() => {
        if (menu.open) {
          menu.close();
          delete menu.querySelector<HTMLElement>(".portal-preview")!.dataset
            .expand;
        }
      }, 1500);
  } else if (
    event.target === menu ||
    event.target === menu.querySelector("nav")
  )
    dismissMenu();
};

// Give the sound controls a frame before building the menu previews and sky.
requestAnimationFrame(() => direction(menu, reduced));
const plates = Array.from(document.querySelectorAll<HTMLElement>(".plate"));
const home = $("#home");
const ticks = Array.from({ length: 31 }, () =>
  $(".ticks").appendChild(document.createElement("i")),
);
ticks[0].className = "active";
const easeOut = "cubic-bezier(.165,.84,.44,1)";
let frame = 0;
let transition: ((to: number, step: number) => void) | undefined;
function change(step: number) {
  const old = plates[frame];
  frame = (frame + step + 3) % 3;
  home.dataset.frame = String(frame);
  const next = plates[frame];
  save("landscape", String(frame));
  ticks.forEach((tick, i) => tick.classList.toggle("active", i === frame * 15));
  $("#count").textContent = "0" + (frame + 1);
  old.getAnimations().forEach((animation) => animation.cancel());
  next.getAnimations().forEach((animation) => animation.cancel());
  old.style.opacity = "0";
  next.style.opacity = "1";
  if (!reduced) {
    old.animate({ opacity: [1, 0] }, { duration: 700, easing: "ease-out" });
    next.animate(
      { opacity: [0, 1], transform: ["scale(1.055)", "scale(1)"] },
      { duration: 1100, easing: easeOut },
    );
  }
  transition?.(frame, step);
  chime(frame);
}
$(".controls .prev").onclick = () => change(-1);
$(".controls .next").onclick = () => change(1);
window.addEventListener("keydown", (e) => {
  if (document.querySelector("dialog[open]")) return;
  if (
    menu.open ||
    scrollY > innerHeight / 2 ||
    e.target instanceof HTMLSelectElement ||
    e.target instanceof HTMLInputElement
  )
    return;
  if (e.key === "ArrowRight") change(1);
  if (e.key === "ArrowLeft") change(-1);
});
if (!reduced) {
  function rise(el: Element, y: number, duration: number, delay = 0) {
    el.animate(
      { opacity: [0, 1], translate: [`0 ${y}px`, "0 0"] },
      { duration, delay, fill: "backwards", easing: easeOut },
    );
  }
  const enter = () =>
    document.querySelectorAll(".intro > *,h1 span").forEach((el, i) =>
      rise(el, 26, opening.returnValue ? 1000 : 620, i * 65),
    );
  if (opening.open) opening.addEventListener("close", enter, { once: true });
  else enter();
  const landscape = $(".landscape");
  landscape.style.transition = "translate 1.3s " + easeOut;
  home.onpointermove = (e) => {
    if (!transition && e.pointerType === "mouse")
      landscape.style.translate = (0.5 - e.clientX / innerWidth) * 1.8 + "%";
  };
  const intro = $(".intro");
  const heroLinks = $(".hero-links");
  const rail = $(".rail");

  const ease = (x: number) => 1 - (1 - Math.max(0, Math.min(1, x))) ** 3;
  const about = $("#about");
  const title = about.querySelector("h2")!;
  let lastExit = -1;
  function compose() {
    const h = innerHeight;
    const { bounds } = homeLayout();
    const exit = Math.min(1, scrollY / bounds.get("home")!.height);
    const aboutBox = bounds.get("about")!;
    const top = aboutBox.top - scrollY;
    if (exit !== lastExit) {
      lastExit = exit;
      intro.style.translate = "0 " + exit * 12 + "vh";
      heroLinks.inert = exit >= 1 / 1.4;
      rail.inert = exit >= 0.5;
      if (rail.inert) {
        const panel = rail.querySelector("details");
        if (panel) panel.open = false;
      }
      intro.style.opacity = String(1 - ease(exit * 1.4));
      rail.style.opacity = String(1 - ease(exit * 2));
    }
    if (top <= h && top + aboutBox.height >= 0) {
      const p = ease(
        (h - top) /
          Math.min(h * 0.62, Math.max(220, aboutBox.height * 0.72)),
      );
      title.style.translate = (p - 1) * 9 + "vw 0";
      title.style.opacity = String(p);
    }
  }
  tasks.push(compose);
  window.addEventListener("resize", compose);
  new ResizeObserver(compose).observe(document.body);
  const reveal = new IntersectionObserver((entries) => {
    for (const entry of entries)
      if (entry.isIntersecting) {
        rise(entry.target, 28, 850);
        reveal.unobserve(entry.target);
      }
  });
  document
    .querySelectorAll(".split p,.row")
    .forEach((el) => reveal.observe(el));
}

let audio: AudioContext | undefined;
const sound = $("#sound");
sound.setAttribute("aria-label", "Sound off");

// A short pluck for each link, in the same key as the opening.
const notes = [330, 370, 440, 494, 554, 659, 740, 831, 880];
let lastPluck = -Infinity;
function bindPluck(target: HTMLElement, hz: number) {
  target.addEventListener("pointerenter", (event) => {
    if (
      event.pointerType === "touch" ||
      event.buttons ||
      !audio ||
      audio.state !== "running" ||
      sound.getAttribute("aria-pressed") !== "true"
    )
      return;
    const t = audio.currentTime;
    if (t - lastPluck < 0.055) return;
    lastPluck = t;
    const tone = audio.createOscillator();
    const envelope = audio.createGain();
    tone.frequency
      .setValueAtTime(hz * 1.12, t)
      .exponentialRampToValueAtTime(hz, t + 0.022);
    envelope.gain
      .setValueAtTime(0, t)
      .linearRampToValueAtTime(0.045, t + 0.005)
      .exponentialRampToValueAtTime(0.0001, t + 0.16);
    tone.connect(envelope).connect(audio.destination);
    tone.start(t);
    tone.stop(t + 0.17);
  });
}
menu.querySelectorAll<HTMLAnchorElement>("nav a").forEach((link, i) => {
  link.style.setProperty("--order", String(i));
  const hz = notes[i % notes.length] * (i >= notes.length ? 1.5 : 1);
  bindPluck(link, hz);
  const shortcut = shortcuts.find((a) => a.href === link.href);
  if (shortcut) bindPluck(shortcut, hz);
});
bindPluck(menuButton, 247);
bindPluck($("#close"), 220);

function chime(i: number) {
  if (!audio || audio.state !== "running") return;
  const o = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime;
  const pitch = [440, 554.37, 659.25][i % 3];
  o.frequency.value = pitch;
  const overtone = audio.createOscillator();
  const decay = audio.createGain();
  overtone.frequency.value = pitch * 2.002;
  decay.gain
    .setValueAtTime(0.006, t)
    .exponentialRampToValueAtTime(0.0001, t + 0.6);
  overtone.connect(decay).connect(audio.destination);
  overtone.start(t);
  overtone.stop(t + 0.61);
  gain.gain
    .setValueAtTime(0, t)
    .linearRampToValueAtTime(0.035, t + 0.05)
    .exponentialRampToValueAtTime(0.0001, t + 3);
  const pan = audio.createStereoPanner();
  pan.pan.value = ((i % 3) - 1) * 0.52;
  o.connect(gain).connect(pan).connect(audio.destination);
  o.start();
  o.stop(t + 3);
}
sound.onclick = async () => {
  if (!audio) {
    audio = audioContext();
    // Let the high harmonics recede as the daylight scene gives way to night.
    const room = audio.createBiquadFilter();
    room.type = "lowpass";
    room.Q.value = 0.45;
    room.connect(audio.destination);
    new IntersectionObserver(([entry]) => {
      if (audio)
        room.frequency.setTargetAtTime(
          entry.isIntersecting ? 165 : 750,
          audio.currentTime,
          0.65,
        );
    }).observe($("#contact"));
    for (const hz of [110, 110.15, 164.81, 220.2, 329.63]) {
      const tone = audio.createOscillator(),
        gain = audio.createGain();
      tone.frequency.value = hz;
      const phase = 2 * Math.PI * (((Date.now() / 1000) * hz) % 1);
      tone.setPeriodicWave(
        audio.createPeriodicWave([0, Math.sin(phase)], [0, Math.cos(phase)]),
      );
      gain.gain
        .setValueAtTime(0, audio.currentTime)
        .linearRampToValueAtTime(0.012, audio.currentTime + 2);
      tone.connect(gain).connect(room);
      tone.start();
    }
  }
  const on = sound.getAttribute("aria-pressed") === "false";
  sound.setAttribute("aria-pressed", String(on));
  sound.setAttribute("aria-label", on ? "Sound on" : "Sound off");
  $("#sound b").textContent = on ? "on" : "off";
  if (on) {
    await audio.resume();
    chime(frame);
  } else await audio.suspend();
};
setupOpening(sound, reduced);
if (opening.open) {
  opening.addEventListener("submit", startClock);
  opening.addEventListener("close", startClock);
} else startClock();
function bindCopy(button: string, scheme: string, confirmation: string) {
  const trigger = $(button);
  const label = trigger.querySelector("span")!;
  const initial = label.textContent;
  const link = $('#contact a[href^="' + scheme + '"]');
  let timer = 0;
  trigger.onclick = async () => {
    try {
      await navigator.clipboard.writeText(
        link.getAttribute("href")!.slice(scheme.length),
      );
      label.textContent = confirmation;
      if (!reduced)
        label.animate(
          [
            { opacity: 0.3, transform: "translateY(3px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
          { duration: 200, easing: "ease-out" },
        );
    } catch {
      const range = document.createRange();
      range.selectNodeContents(link);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      label.textContent = "Copy manually";
    }
    clearTimeout(timer);
    timer = window.setTimeout(() => (label.textContent = initial), 3200);
  };
}
bindCopy("#copy-phone", "tel:", "Number copied ✓");
bindCopy("#copy-email", "mailto:", "Email copied ✓");
const images = plates.map((p) => p.querySelector("img")!);
day(change);
const remembered = window === top ? Number(stored("landscape")) : 0;
if (remembered === 1 || remembered === 2) change(remembered);
function startCinema() {
  if (document.getElementById("passage")) {
    requestAnimationFrame(startCinema);
    return;
  }
  for (const image of images) {
    if (image.dataset.src) {
      const small =
        import.meta.env.PROD &&
        innerWidth <= 600 &&
        image.dataset.src.startsWith("/lens/");
      image.fetchPriority = image === images[frame] ? "high" : "low";
      const source = image.previousElementSibling;
      if (import.meta.env.PROD && source instanceof HTMLSourceElement)
        source.srcset = source.dataset.srcset!;
      image.src = (small ? "/preview/960" : "") + image.dataset.src;
    }
  }
  if (reduced) return;
  cinema(images, () => frame, startCinema)
    .then((change) => (transition = change))
    .catch((error) => {
      console.warn("Using static hero fallback", error);
    });
}
// Warm the GPU during the opening fade, once the sound choice is made.
if (opening.open) {
  const start = () => {
    opening.removeEventListener("submit", start);
    opening.removeEventListener("close", start);
    startCinema();
  };
  opening.addEventListener("submit", start);
  opening.addEventListener("close", start);
} else requestAnimationFrame(() => {
  if (window.requestIdleCallback)
    window.requestIdleCallback(startCinema, { timeout: 400 });
  else requestAnimationFrame(startCinema);
});

// Only fetch the lower galleries as their sections approach the viewport.
const previews = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      previews.unobserve(entry.target);
      entry.target
        .querySelectorAll<HTMLImageElement>("img[data-src]")
        .forEach((image) => {
          if (image.dataset.srcset) image.srcset = image.dataset.srcset;
          image.src = image.dataset.src!;
        });
    }
  },
  { rootMargin: "800px 0px" },
);
document
  .querySelectorAll(".portraits, .world-screen")
  .forEach((section) => previews.observe(section));

// Start on scroll intent, including keyboard and touch. Direct section
// links and restored scroll positions need working controls immediately.
const intent = new AbortController();
function prepareGalleries() {
  if (intent.signal.aborted) return;
  intent.abort();
  void import("./galleries").then(({ setupGalleries }) =>
    setupGalleries(reduced, chime),
  );
}
if ((location.hash && location.hash !== "#home") || history.state?.savedY)
  prepareGalleries();
else {
  window.addEventListener("keydown", (event) => {
    if (["Tab", "ArrowDown", "PageDown", "End", " "].includes(event.key))
      prepareGalleries();
  }, { signal: intent.signal });
  for (const event of ["scroll", "wheel", "touchmove", "hashchange"])
    window.addEventListener(event, prepareGalleries, { passive: true, signal: intent.signal });
}
