import { opening, setupOpening, audioContext } from "./opening";
import { portraits } from "./portrait";
import { cinema } from "./cinema";
import gsap from "gsap";
import { study } from "./study";

const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tashkent",
  timeStyle: "medium",
});
function tick() {
  $("time").textContent = clock.format(new Date());
}
tick();
setInterval(tick, 1000);

const menu = $<HTMLDialogElement>("#navigation");
const menuButton = $("#menu");
const header = $("header");
const chapters = Array.from(document.querySelectorAll<HTMLElement>(".chapter"));
const shortcuts = Array.from(
  header.querySelectorAll<HTMLAnchorElement>(".shortcuts a"),
);
const sectionName = $(".current-section");
const links = document.querySelectorAll<HTMLAnchorElement>(
  'header a, #navigation a[href^="#"]',
);
let current = "";
function updateNavigation() {
  const distance = document.documentElement.scrollHeight - innerHeight;
  const progress = Math.max(0, Math.min(1, scrollY / Math.max(1, distance)));
  header.classList.toggle(
    "compact",
    scrollY > Math.min(100, innerHeight * 0.12),
  );
  header.style.setProperty("--remaining", String(1 - progress));
  let id = "home";
  for (const chapter of chapters) {
    if (chapter.getBoundingClientRect().top <= innerHeight * 0.38)
      id = chapter.id;
  }
  if (distance > 0 && scrollY >= distance - 2) id = "contact";
  if (current === id) return;
  current = id;
  const hash = "#" + id;
  sectionName.textContent =
    shortcuts.find((a) => a.hash === hash)?.textContent ?? "Index";
  for (const a of links) {
    if (a.hash === hash) a.setAttribute("aria-current", "location");
    else a.removeAttribute("aria-current");
  }
}
updateNavigation();
window.addEventListener("scroll", updateNavigation, { passive: true });
window.addEventListener("resize", updateNavigation);
new ResizeObserver(updateNavigation).observe(document.body);
menu.addEventListener("close", () =>
  menuButton.setAttribute("aria-expanded", "false"),
);
menuButton.onclick = () => {
  menuButton.setAttribute("aria-expanded", "true");
  menu.showModal();
  if (!reduced)
    gsap.fromTo(
      "nav a",
      { y: 32, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.55, stagger: 0.05, ease: "power3.out" },
    );
};
$("#close").onclick = () => menu.close();
$("nav").onclick = () => menu.close();

const plates = Array.from(document.querySelectorAll<HTMLElement>(".plate"));
const home = $("#home");
const ticks = Array.from({ length: 31 }, () =>
  $(".ticks").appendChild(document.createElement("i")),
);
ticks[0].className = "active";
let frame = 0;
let transition: ((to: number, step: number) => void) | undefined;
function change(step: number) {
  const old = plates[frame];
  frame = (frame + step + 3) % 3;
  const next = plates[frame];
  ticks.forEach((tick, i) => tick.classList.toggle("active", i === frame * 15));
  $("#count").textContent = "0" + (frame + 1);
  gsap.to(old, { opacity: 0, duration: reduced ? 0 : 0.7, overwrite: true });
  gsap.fromTo(
    next,
    { scale: reduced ? 1 : 1.055, opacity: 0 },
    {
      scale: 1,
      opacity: 1,
      duration: reduced ? 0 : 1.1,
      overwrite: true,
      ease: "power3.out",
    },
  );
  transition?.(frame, step);
  chime(frame);
}
$(".controls .prev").onclick = () => change(-1);
$(".controls .next").onclick = () => change(1);
let start = 0;
home.ontouchstart = (e) => {
  start = e.touches[0].clientX;
};
home.ontouchend = (e) => {
  const dx = e.changedTouches[0].clientX - start;
  if (Math.abs(dx) > 70) change(dx > 0 ? -1 : 1);
};
window.addEventListener("keydown", (e) => {
  if (opening.open) return;
  if (
    menu.open ||
    scrollY > innerHeight / 2 ||
    e.target instanceof HTMLInputElement
  )
    return;
  if (e.key === "ArrowRight") change(1);
  if (e.key === "ArrowLeft") change(-1);
});
if (!reduced) {
  const enter = () =>
    gsap.from(".intro > *,h1 span", {
      opacity: 0,
      y: 26,
      duration: 1,
      stagger: 0.08,
      ease: "power3.out",
    });
  if (opening.open) opening.addEventListener("close", enter, { once: true });
  else enter();
  const move = gsap.quickTo(".landscape", "xPercent", {
    duration: 1.3,
    ease: "power3.out",
  });
  home.onpointermove = (e) => {
    if (!transition && e.pointerType === "mouse")
      move((0.5 - e.clientX / innerWidth) * 1.8);
  };
  // Link typography and the camera to the same native scroll position.

  const poster = $(".poster");
  const ease = (x: number) => 1 - (1 - Math.max(0, Math.min(1, x))) ** 3;
  function compose() {
    const h = innerHeight;
    const exit = Math.min(1, scrollY / home.offsetHeight);
    $(".intro").style.translate = "0 " + exit * 12 + "vh";
    $(".intro").style.opacity = String(1 - ease(exit * 1.4));
    $(".rail").style.opacity = String(1 - ease(exit * 2));
    for (const chapter of chapters) {
      const bounds = chapter.getBoundingClientRect();
      if (bounds.top > h || bounds.bottom < 0) continue;
      const title = chapter.querySelector("h2")!;
      const p = ease(
        (h - bounds.top) /
          Math.min(h * 0.62, Math.max(220, bounds.height * 0.72)),
      );
      title.style.translate = (p - 1) * 9 + "vw 0";
      title.style.opacity = String(p);
      title.querySelector("em")!.style.translate = (1 - p) * 18 + "vw 0";
      const label = chapter.querySelector<HTMLElement>(".label")!;
      label.style.clipPath =
        "inset(0 " + (1 - ease((h - bounds.top) / (h * 0.46))) * 100 + "% 0 0)";
    }
    const rect = poster.getBoundingClientRect();
    const ratio = (h - rect.top) / (h + rect.height);
    if (ratio >= 0 && ratio <= 1) {
      const cut = (1 - ease(ratio * 2.7)) * 24;
      poster.style.clipPath = "inset(0 " + cut + "%)";
      $("img.poster-art").style.translate = "0 " + (ratio - 0.5) * 14 + "%";
    }
  }
  poster.querySelector("img")!.classList.add("poster-art");
  compose();
  window.addEventListener("scroll", compose, { passive: true });
  window.addEventListener("resize", compose);
  document.fonts.ready.then(compose);
  new ResizeObserver(compose).observe(document.body);
  const reveal = new IntersectionObserver((entries) => {
    for (const entry of entries)
      if (entry.isIntersecting) {
        gsap.fromTo(
          entry.target,
          { y: 28, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.85, ease: "power3.out" },
        );
        reveal.unobserve(entry.target);
      }
  });
  document
    .querySelectorAll(".split p,details,.row")
    .forEach((el) => reveal.observe(el));
}

let audio: AudioContext | undefined;
const sound = $("#sound");
sound.setAttribute("aria-label", "Ambient sound");
function chime(i: number) {
  if (!audio || audio.state !== "running") return;
  const o = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime;
  o.frequency.value = [440, 554.37, 659.25][i];
  gain.gain
    .setValueAtTime(0, t)
    .linearRampToValueAtTime(0.035, t + 0.05)
    .exponentialRampToValueAtTime(0.0001, t + 3);
  o.connect(gain).connect(audio.destination);
  o.start();
  o.stop(t + 3);
}
sound.onclick = async () => {
  if (!audio) {
    audio = audioContext();
    for (const hz of [110, 110.15, 164.81, 220.2, 329.63]) {
      const tone = audio.createOscillator(),
        gain = audio.createGain();
      tone.frequency.value = hz;
      gain.gain
        .setValueAtTime(0, audio.currentTime)
        .linearRampToValueAtTime(0.018, audio.currentTime + 2);
      tone.connect(gain).connect(audio.destination);
      tone.start();
    }
  }
  const on = sound.getAttribute("aria-pressed") === "false";
  sound.setAttribute("aria-pressed", String(on));
  $("#sound b").textContent = on ? "on" : "off";
  if (on) {
    await audio.resume();
    chime(frame);
  } else await audio.suspend();
};
setupOpening(sound, reduced);
const images = plates.map((p) => p.querySelector("img")!);
if (reduced) study(images, true);
else
  cinema(images, () => frame)
    .then((change) => (transition = change))
    .catch((error) => {
      console.warn("Using canvas fallback", error);
      study(images, false);
    });

portraits(reduced);
