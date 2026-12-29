import { journey } from "./journey";
import { discover, homeKeys, names } from "./secrets/archive";
import { passages } from "./passages";
// Interactive controls replace the static reading view.
document.getElementById("reading-view")?.remove();
// Focus the destination without changing routes that use fragment navigation.
const content = document.querySelector<HTMLElement>("body > main");
if (content && document.querySelector("body > header")) {
  const skip = document.createElement("a");
  skip.className = "skip-content";
  content.id ||= "main-content";
  skip.href = "#" + content.id;
  skip.textContent = "Skip to main content";
  skip.onclick = (event) => {
    event.preventDefault();
    content.tabIndex = -1;
    content.focus({ preventScroll: true });
    content.scrollIntoView({ behavior: "instant" });
  };
  document.body.prepend(skip);
}
const nativeSound = document.querySelector<HTMLButtonElement>("#sound");
const key = "portfolio-sound";
const menu = document.querySelector("#navigation");
const cursorButton = menu?.querySelector<HTMLButtonElement>("[data-cursor]");
const cursorKey = "portfolio-cursor";
const motionCursor = matchMedia("(any-pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)");
let unmountCursor: (()=>void) | undefined;
let cursorEnabled=false;
async function updateCursorMotion(){
  const shouldAnimate = () => cursorEnabled && motionCursor.matches &&
    !document.documentElement.classList.contains("lite") && "showPopover" in HTMLElement.prototype;
  if (!shouldAnimate()){
    unmountCursor?.();
    unmountCursor=undefined;
    document.documentElement.classList.remove("cursor-motion");
    return;
  }
  if(unmountCursor)return;
  try {
    const {mountCursor} = await import("./cursor");
    if(!shouldAnimate() || unmountCursor)return;
    unmountCursor=mountCursor();
    document.documentElement.classList.add("cursor-motion");
  } catch {
    // The static cursor stays usable if the optional effects fail to load.
  }
}
motionCursor.addEventListener("change",updateCursorMotion);
function applyCursor(on: boolean) {
  cursorEnabled=on;
  void updateCursorMotion();
  document.documentElement.classList.toggle("custom-cursor", on);
  cursorButton?.setAttribute("aria-pressed", String(on));
}
function restoreCursor() {
  try {
    applyCursor(localStorage.getItem(cursorKey) === "on");
  } catch {
    // A visitor with storage blocked can still toggle the current page.
  }
}
restoreCursor();
window.addEventListener("pageshow", restoreCursor);
window.addEventListener("storage", (event) => {
  if (event.key === cursorKey || event.key === null) restoreCursor();
});
cursorButton?.addEventListener("click", () => {
  const on = cursorButton.getAttribute("aria-pressed") !== "true";
  applyCursor(on);
  try {
    if (on) localStorage.setItem(cursorKey, "on");
    else localStorage.removeItem(cursorKey);
  } catch {}
});

const menuSearch = menu?.querySelector("[data-search]");
if (menuSearch && matchMedia("(pointer:coarse)").matches)
  menuSearch.textContent = "Search site";
else if (menuSearch && !/Mac|iPhone|iPad/.test(navigator.platform))
  menuSearch.innerHTML = 'Search site<span aria-hidden="true"> · /</span>';
const trigger = document.createElement("button");
trigger.type = "button";
trigger.dataset.search = "";
trigger.innerHTML =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg>';
trigger.setAttribute("aria-label", "Search site");
trigger.title = "Search site (/)";
if (!document.querySelector("[data-search]"))
  document.querySelector("header")?.append(trigger);
let audio: AudioContext | undefined;
let enabled = false;
try {
  enabled = window === top && localStorage.getItem(key) === "on";
} catch {}
let last = -100;
function note(hz = 440) {
  if (!enabled || !window.AudioContext || performance.now() - last < 70) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    const t = audio.currentTime,
      osc = audio.createOscillator(),
      env = audio.createGain();
    osc.frequency.value = hz;
    env.gain
      .setValueAtTime(0, t)
      .linearRampToValueAtTime(0.025, t + 0.005)
      .exponentialRampToValueAtTime(0.0001, t + 0.14);
    osc.connect(env).connect(audio.destination);
    osc.start();
    osc.stop(t + 0.15);
    last = performance.now();
  } catch {}
}
if (window === top) journey();
passages(note);
window.addEventListener("portfolio-tick", () => note(415));
const palette = document.createElement("dialog");
palette.id = "site-search";
palette.setAttribute("aria-label", "Search the site");
let openedBySlash = false;
let input: HTMLInputElement;
let results: HTMLElement;
let announcement: HTMLElement;
let mute: HTMLButtonElement;
let records: string[][] = [];
let bed: GainNode | undefined;
function sync() {
  if (nativeSound)
    enabled = nativeSound.getAttribute("aria-pressed") === "true";
  if (!nativeSound && !location.pathname.startsWith("/admin")) {
    const ctx = enabled ? sound() : audio;
    if (ctx && !bed && enabled) {
      bed = ctx.createGain();
      bed.gain.value = 0;
      bed.connect(ctx.destination);
      for (const hz of [110, 110.15, 164.81, 220.2, 329.63]) {
        const osc = ctx.createOscillator();
        osc.frequency.value = hz;
        const phase = 2 * Math.PI * (((Date.now() / 1000) * hz) % 1);
        osc.setPeriodicWave(
          ctx.createPeriodicWave([0, Math.sin(phase)], [0, Math.cos(phase)]),
        );
        osc.connect(bed);
        osc.start();
      }
    }
    if (ctx && bed)
      bed.gain.setTargetAtTime(
        enabled && !document.hidden ? 0.006 : 0,
        ctx.currentTime,
        0.25,
      );
  }
  if (mute) mute.textContent = enabled ? "Sound on" : "Sound off";
}
document.addEventListener("visibilitychange", sync);
for (const type of ["pointerup", "keydown"])
  window.addEventListener(type, () => {
    if (enabled && audio?.state === "suspended") void audio.resume();
  });
if (nativeSound)
  new MutationObserver(sync).observe(nativeSound, {
    attributeFilter: ["aria-pressed"],
  });
function apply(value: boolean) {
  enabled = value;
  if (
    nativeSound &&
    (nativeSound.getAttribute("aria-pressed") === "true") !== value
  )
    nativeSound.click();
  sync();
}
window.addEventListener("storage", (e) => {
  if (window === top && e.key === key) apply(e.newValue === "on");
});
window.addEventListener("pageshow", () => {
  if (!document.querySelector("#opening[open]"))
    try {
      apply(window === top && localStorage.getItem(key) === "on");
    } catch {}
});
document.addEventListener("click", (e) => {
  if (!(e.target instanceof Element)) return;
  if (e.target.closest("[data-search]")) openSearch();
  if (
    e.target.closest(
      ".lists button,#pick,.map-images button,.preview-action,.proof-tile,.next a",
    )
  )
    note(494);
});
function commandFor(value: string) {
  const word = value.trim().toLowerCase().replace(/^\/+/, "");
  if (word === "↑↑↓↓←→←→ba") return "nine";
  if (homePage && word === "b" && (openedBySlash || value.startsWith("/")))
    return "b";
  if (
    keys.includes(word) &&
    (value.startsWith("/") || openedBySlash || word !== "light")
  )
    return word;
  return "";
}
function draw() {
  const q = input.value.trim().toLowerCase();
  const matches = records.filter(([name, , keywords]) =>
    (name + " " + keywords).toLowerCase().includes(q),
  );
  announcement.textContent = q
    ? matches.length === 1
      ? "1 result"
      : matches.length > 30
        ? `Showing 30 of ${matches.length} results`
        : `${matches.length} results`
    : "";
  results.replaceChildren();
  const secret = commandFor(q);
  if (secret) {
    const run = document.createElement("button");
    run.className = "run-secret";
    run.textContent = "Run " + q.replace(/^\/+/, "") + " ↵";
    run.onclick = () => hidden(secret);
    results.append(run);
    announcement.textContent = "Easter egg available. Press Enter to run.";
  }
  for (const [name, url, kind] of matches.slice(0, q ? 30 : 18)) {
    const a = document.createElement("a");
    a.href = url;
    const small = document.createElement("small");
    small.textContent = kind;
    a.append(name, small);
    a.onclick = () => {
      if (
        a.pathname === location.pathname &&
        a.hash &&
        a.hash === location.hash
      )
        window.dispatchEvent(new Event("hashchange"));
      palette.close();
      if (menu instanceof HTMLDialogElement) menu.close();
      if (a.pathname === location.pathname)
        document
          .querySelectorAll<HTMLDialogElement>("#panel[open],#library[open]")
          .forEach((d) => d.close());
    };
    results.append(a);
  }
  if (!matches.length && !secret)
    results.textContent = "No matches. Try a project, film or photograph.";
  results.scrollTop = 0;
}
async function openSearch(fromSlash = false) {
  openedBySlash = fromSlash;
  if (!palette.isConnected) {
    palette.innerHTML =
      '<div><input autofocus type="search" placeholder="Search pages, photos and titles" aria-label="Search site"><button aria-label="Close search">×</button></div><section aria-label="Results"></section><footer><button type="button"></button><span>↑ ↓ Navigate · Enter Open</span></footer>';
    document.body.append(palette);
    input = palette.querySelector("input")!;
    announcement = document.createElement("span");
    announcement.className = "sr-only";
    announcement.setAttribute("role", "status");
    palette.append(announcement);
    results = palette.querySelector("section")!;
    mute = palette.querySelector("footer button")!;
    palette.querySelector("button")!.onclick = () => palette.close();
    palette.onclick = (e) => {
      if (e.target === palette) palette.close();
    };
    mute.onclick = () => {
      apply(!enabled);
      try {
        localStorage.setItem(key, enabled ? "on" : "off");
      } catch {}
      if (!nativeSound) note();
    };
    input.oninput = draw;
    palette.onkeydown = (e) => {
      if (!e.ctrlKey && !e.metaKey) e.stopPropagation();
      if (e.key === "Enter" && e.target === input) {
        e.preventDefault();
        const command = input.value.trim().toLowerCase();
        const secret = commandFor(command);
        if (secret) return hidden(secret);
        if (command === "/admin" || (openedBySlash && command === "admin"))
          location.assign("/admin");
        else results.querySelector("a")?.click();
      }
      if (["ArrowDown", "ArrowUp"].includes(e.key)) {
        e.preventDefault();
        const choices = [
          input,
          ...results.querySelectorAll<HTMLElement>("button,a"),
        ];
        choices[
          (choices.indexOf(document.activeElement as HTMLInputElement) +
            (e.key === "ArrowDown" ? 1 : -1) +
            choices.length) %
            choices.length
        ]?.focus();
      }
    };
  }
  sync();
  input.value = "";
  results.replaceChildren();
  announcement.textContent = "";
  palette.showModal();
  input.focus();
  note(370);
  const { links } = await import("./search-index");
  records = links;
  draw();
}
window.addEventListener(
  "keydown",
  (e) => {
    if (e.isComposing || e.defaultPrevented || e.altKey) return;
    const shortcut =
      (e.ctrlKey || e.metaKey) &&
      !e.shiftKey &&
      (e.code === "KeyK" || e.key.toLowerCase() === "k");
    const slash =
      e.key === "/" &&
      !e.ctrlKey &&
      !e.metaKey &&
      !palette.open &&
      !(
        e.target instanceof Element &&
        e.target.closest("textarea,input,select,[contenteditable]")
      );
    if (!shortcut && !slash) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) palette.open ? palette.close() : void openSearch(slash);
  },
  { capture: true },
);

const homePage = !!document.querySelector("#home .landscape");
let lastTyped = 0;
const keys = names.filter(
  (k) =>
    k !== "b" &&
    k !== "nine" &&
    (homePage || !homeKeys.includes(k)),
);
let pendingB = 0;
const origin = { x: 0.5, y: 0.5 };
window.addEventListener(
  "pointermove",
  (e) => {
    if (!document.getElementById("secret-dialog")) {
      origin.x = e.clientX / innerWidth;
      origin.y = e.clientY / innerHeight;
    }
  },
  { passive: true },
);
function sound() {
  if (!enabled || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    return audio;
  } catch {
    return;
  }
}
const sequence = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "b",
  "a",
];
let code = "",
  step = 0,
  lastKey = 0;
function hidden(name: string) {
  clearTimeout(pendingB);
  window.dispatchEvent(new Event("secret-stop"));
  if (!homePage && homeKeys.includes(name))
    return location.assign("/?egg=" + encodeURIComponent(name));
  discover(name);
  code = "";
  step = 0;
  if (palette.open) palette.close();
  document
    .querySelectorAll<HTMLDialogElement>(
      "#opening[open],#navigation[open],#panel[open],#library[open]",
    )
    .forEach((d) => d.close());
  if (homePage) {
    window.dispatchEvent(new CustomEvent("day-secret", { detail: name }));
    if (homeKeys.includes(name)) {
      if (!["blackhole", "rewind", "eclipse"].includes(name)) return;
      document.getElementById("home")?.scrollIntoView({ behavior: "instant" });
    }
  }
  if (name === "orbit") return location.assign("/lab#solar-atlas");
  if (name === "light") return location.assign("/?intro");
  if (name === "nine") {
    try {
      localStorage.setItem("lab-nine", "1");
    } catch {}
    if (document.querySelector("#stage"))
      window.dispatchEvent(new Event("lab-unlock"));
    else location.assign("/lab#silk-current");
    return;
  }
  void import("./secrets").then(({ reveal }) =>
    reveal(name, note, hidden, sound, origin),
  );
}
window.addEventListener(
  "keydown",
  (e) => {
    if (e.repeat || e.isComposing || e.key === "Shift") return;
    clearTimeout(pendingB);
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      document.querySelector("dialog:modal:not(#opening,#navigation)") ||
      (e.target instanceof Element &&
        e.target.closest(
          'textarea,input,select,[contenteditable],#stage,.window[data-id="games"]',
        ))
    ) {
      step = 0;
      code = "";
      return;
    }
    const now = performance.now();
    if (now - lastKey > 4000) {
      step = 0;
      code = "";
    }
    lastKey = now;
    const k =
      /^Key[A-Z]$/.test(e.code) && !/^[a-z]$/i.test(e.key)
        ? e.code.slice(3).toLowerCase()
        : e.key.length === 1
          ? e.key.toLowerCase()
          : e.key;
    step = k === sequence[step] ? step + 1 : k === sequence[0] ? 1 : 0;
    if (step >= 2) {
      e.preventDefault();
      e.stopPropagation();
      if (step === sequence.length) hidden("nine");
      return;
    }
    if (k === "b" && homePage && (!code || now - lastTyped > 650)) {
      pendingB = window.setTimeout(() => hidden("b"), 650);
    }
    lastTyped = now;
    code = k.length === 1 ? (code + k).slice(-12) : "";
    const hit = keys.find((word) => code.endsWith(word));
    if (hit) hidden(hit);
  },
  true,
);
const requested = new URLSearchParams(location.search).get("egg");
if (homePage && requested && homeKeys.includes(requested)) {
  history.replaceState(history.state, "", "/");
  window.addEventListener("load", () => hidden(requested), { once: true });
}
window.addEventListener("blur", () => {
  clearTimeout(pendingB);
  step = 0;
  code = "";
});
export {};
const pagePath = location.pathname.replace(/\/$/, "") || "/";
if (
  !pagePath.startsWith("/admin") &&
  navigator.doNotTrack !== "1" &&
  window === top
) {
  const page = pagePath.startsWith("/shelf/") ? "/shelf" : pagePath;
  // Only send a yes/no visit flag. No visitor identifier leaves the browser.
  let arrival = false;
  try {
    const previous = Number(sessionStorage.getItem("last-page-view"));
    arrival = Date.now() - previous > 30 * 60 * 1000;
    sessionStorage.setItem("last-page-view", String(Date.now()));
  } catch {}
  void fetch("/api/content?view=" + encodeURIComponent(page), {
    method: "POST",
    headers: { "X-Page-View": "1", "X-New-Visit": arrival ? "1" : "0" },
    keepalive: true,
  })
    // Drain the acknowledgement so the keepalive request can finish.
    .then((response) => response.text())
    .catch(() => {});
}
