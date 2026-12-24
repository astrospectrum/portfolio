import { passages } from "./passages";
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
if (menuSearch && matchMedia("(pointer:coarse)").matches) menuSearch.textContent="Search site";
else if (menuSearch && !/Mac|iPhone|iPad/.test(navigator.platform))
  menuSearch.textContent = "Search site · /";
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
  enabled = localStorage.getItem(key) === "on";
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
passages(note);
const palette = document.createElement("dialog");
palette.id = "site-search";
palette.setAttribute("aria-label", "Search the site");
let openedBySlash = false;
let input: HTMLInputElement;
let results: HTMLElement;
let announcement: HTMLElement;
let mute: HTMLButtonElement;
let records: string[][] = [];
function sync() {
  if (nativeSound)
    enabled = nativeSound.getAttribute("aria-pressed") === "true";
  if (mute) mute.textContent = enabled ? "Sound on" : "Sound off";
}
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
  if (e.key === key) apply(e.newValue === "on");
});
window.addEventListener("pageshow", () => {
  if (!document.querySelector("#opening[open]"))
    try {
      apply(localStorage.getItem(key) === "on");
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
  if (!matches.length)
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
        const secret = command.startsWith("/") ? command.slice(1) : "";
        if (keys.includes(secret) || secret === "↑↑↓↓←→←→ba") {
          palette.close();
          document
            .querySelectorAll<HTMLDialogElement>(
              "#navigation[open],#panel[open],#library[open]",
            )
            .forEach((d) => d.close());
          hidden(secret === "↑↑↓↓←→←→ba" ? "nine" : secret);
          return;
        }
        if (command === "/admin" || (openedBySlash && command === "admin"))
          location.assign("/admin");
        else results.querySelector("a")?.click();
      }
      if (["ArrowDown", "ArrowUp"].includes(e.key)) {
        e.preventDefault();
        const choices = [input, ...results.querySelectorAll("a")];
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

const keys = ["ryuk", "matrix", "sudo", "sardor", "wuwa", "orbit", "light"];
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
  code = "";
  step = 0;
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
  void import("./secrets").then(({ reveal }) => reveal(name, note));
}
window.addEventListener(
  "keydown",
  (e) => {
    if (e.repeat || e.isComposing || e.key === "Shift") return;
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      document.querySelector("dialog:modal") ||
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
    if (now - lastKey > 2400) {
      step = 0;
      code = "";
    }
    lastKey = now;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    step = k === sequence[step] ? step + 1 : k === sequence[0] ? 1 : 0;
    if (step >= 2) {
      e.preventDefault();
      e.stopPropagation();
      if (step === sequence.length) hidden("nine");
      return;
    }
    code = k.length === 1 ? (code + k).slice(-6) : "";
    const hit = keys.find((word) => code.endsWith(word));
    if (hit) hidden(hit);
  },
  true,
);
window.addEventListener("blur", () => {
  step = 0;
  code = "";
});
export {};
