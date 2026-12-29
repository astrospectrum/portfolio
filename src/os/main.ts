import { arrange } from "./arrange";
import { shortcut } from "./apps";
import {
  apps,
  names,
  read,
  save,
  secrets,
  timeZone,
  walls,
  type System,
} from "./system";
import { glyph, type App } from "./icons";
import { masterControl, volumeControl } from "./music";
import { sky, updateTime } from "./sky";
import { compact, windows } from "./windows";
const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!;
const menu = $("#popup"),
  bar = $("#bar"),
  dock = $("#dock"),
  icons = $("#icons");
const scene = sky($("canvas"));
const found = new Set(read("secrets").split(",").filter(Boolean).map(Number));
const reduced =
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  document.documentElement.classList.contains("lite");
const prefs: Record<string, boolean> = {
  quiet: read("quiet") === "true",
  local: read("local") === "true",
  motion: !reduced && read("motion") !== "false",
  clock: read("clock") !== "false",
};
let wall = Number(read("wallpaper")) || 0;
let timer = 0;
function toast(message: string) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("visible");
  clearTimeout(timer);
  timer = window.setTimeout(() => el.classList.remove("visible"), 3000);
}
function wallpaper(i: number) {
  wall = i;
  const img = $<HTMLImageElement>(".sky img");
  img.src = walls[i].src;
  $(".sky source").setAttribute(
    "srcset",
    i === 0 ? "/os/dusk-mobile.webp" : walls[i].src,
  );
  if (prefs.motion)
    img.animate(
      [
        { opacity: 0.2, scale: 1.045 },
        { opacity: 1, scale: 1 },
      ],
      { duration: 650, easing: "ease-out" },
    );
  document.body.classList.toggle("photo-wall", i !== 0);
  scene.animate(prefs.motion && i === 0);
  save("wallpaper", String(i));
  syncPrefs();
}
function unlock(i: number) {
  if (!found.has(i)) {
    found.add(i);
    save("secrets", [...found].join(","));
    toast("✦  " + secrets[i] + "  ·  " + found.size + "/3 secrets");
  } else toast("✦  " + secrets[i]);
  if (i === 0) document.body.classList.toggle("aurora");
  if (i === 2) scene.shower();
}
const system: System = {
  open,
  close: (id) => wm.close(id),
  toast,
  wallpaper,
  found,
  unlock,
};
const wm = windows(system);
function open(id: App, index?: number) {
  closePopup();
  wm.open(id, index);
  syncPrefs();
}
function syncPrefs() {
  document.querySelectorAll<HTMLInputElement>("[data-pref]").forEach((el) => {
    el.checked = prefs[el.dataset.pref!];
    el.disabled = el.dataset.pref === "motion" && reduced;
  });
  document
    .querySelectorAll<HTMLElement>("[data-wall]")
    .forEach((el) =>
      el.setAttribute("aria-pressed", String(Number(el.dataset.wall) === wall)),
    );
}
function apply() {
  $("#icons").hidden = prefs.quiet;
  $(".clock").hidden = !prefs.clock;
  document.body.classList.toggle("still", !prefs.motion);
  scene.animate(prefs.motion && wall === 0);
  updateTime(prefs.local);
  syncPrefs();
}
function shortcuts() {
  const desktop: App[] = compact.matches
    ? ["projects", "photos", "readme", "shelf", "notes", "trash"]
    : ["files", "projects", "photos", "readme", "games"];
  const pinned: App[] = compact.matches
    ? ["files", "terminal", "games", "music", "settings"]
    : [
        "files",
        "terminal",
        "music",
        "notes",
        "games",
        "shelf",
        "settings",
        "trash",
      ];
  icons.innerHTML = desktop.map(shortcut).join("");
  dock.innerHTML = pinned.map(shortcut).join("");
  dock.querySelectorAll("button").forEach((b) => {
    b.classList.toggle("running", wm.opened.has(b.dataset.open as App));
  });
}
shortcuts();
compact.addEventListener("change", shortcuts);
const tidy = arrange(icons);
bar.querySelector("[data-menu=search]")!.innerHTML = glyph("search");
bar.querySelector("[data-open=settings]")!.innerHTML = glyph("settings");
$(".exit").insertAdjacentHTML("afterbegin", glyph("exit"));
masterControl();
apply();
if (wall && walls[wall]) wallpaper(wall);
let clockTimer = 0;
function syncClock() {
  clearTimeout(clockTimer);
  if (document.hidden) return;
  updateTime(prefs.local);
  clockTimer = window.setTimeout(syncClock, 60000 - (Date.now() % 60000) + 30);
}
syncClock();
document.addEventListener("visibilitychange", syncClock);
window.addEventListener("pageshow", syncClock);
let lastTap = 0,
  taps = 0;
$(".clock").onclick = () => {
  if (performance.now() - lastTap > 650) taps = 0;
  lastTap = performance.now();
  if (++taps === 3) {
    unlock(2);
    taps = 0;
  }
};
function appList(query = "") {
  return (
    apps
      .filter((id) =>
        (id + " " + names[id])
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      )
      .map((id) => shortcut(id))
      .join("") || "<p>No apps found.</p>"
  );
}
const viewMenu =
  '<button data-action="desktop">Show desktop</button><button data-open="settings">Change wallpaper</button><button data-action="arrange">Arrange icons</button><button data-action="full">Toggle full screen</button>';
let opener: HTMLElement | undefined;
for (const button of bar.querySelectorAll("[data-menu]")) {
  button.setAttribute("aria-controls", menu.id);
  button.setAttribute("aria-expanded", "false");
}
function closePopup(restore = false) {
  if (menu.hidden) return;
  menu.hidden = true;
  opener?.setAttribute("aria-expanded", "false");
  if (restore) opener?.focus({ preventScroll: true });
  opener = undefined;
}
function popup(type: string, x: number, y: number) {
  closePopup();
  opener = bar.querySelector<HTMLElement>(`[data-menu="${type}"]`) ?? undefined;
  opener?.setAttribute("aria-expanded", "true");
  menu.className = type;
  menu.hidden = false;
  let content = "";
  switch (type) {
    case "system":
      content =
        '<b>SardorOS &nbsp; 1.0</b><button data-open="readme">About Sardor</button><button data-open="help">User guide</button><button data-open="settings">Settings</button><button data-action="desktop">Show desktop</button><a href="/">Exit to portfolio ↗</a>';
      break;
    case "view":
      content = viewMenu;
      break;
    case "apps":
      content = appList();
      break;
    case "sound":
      content =
        volumeControl() + '<button data-open="music">Open Tape Deck</button>';
      break;
    case "time":
      content =
        "<b>" +
        new Date().toLocaleString("en-US", {
          timeZone: prefs.local ? undefined : timeZone,
          dateStyle: "full",
        }) +
        '</b><label><input type="checkbox" data-pref="local"> Use my local time</label>';
      break;
    case "search":
      content =
        '<input type="search" aria-label="Find an app" placeholder="Find an app…"><div>' +
        appList() +
        "</div>";
      break;
    default:
      content =
        '<button data-open="terminal">Open Terminal</button><button data-open="notes">Open Notes</button>' +
        viewMenu;
  }
  menu.innerHTML = content;
  if (compact.matches) menu.querySelector("[data-action=arrange]")?.remove();
  if (!document.fullscreenEnabled)
    menu.querySelector("[data-action=full]")?.remove();
  menu.style.left =
    Math.max(6, Math.min(innerWidth - menu.offsetWidth - 6, x)) + "px";
  menu.style.top =
    Math.max(
      bar.offsetHeight,
      Math.min(innerHeight - menu.offsetHeight - 6, y),
    ) + "px";
  syncPrefs();
  if (type === "search") {
    const field = menu.querySelector("input")!;
    field.focus();
    field.oninput = () =>
      (menu.querySelector("div")!.innerHTML = appList(field.value));
    field.onkeydown = (e) => {
      if (e.key === "Enter") menu.querySelector("button")?.click();
    };
  } else
    menu
      .querySelector<HTMLElement>("button,input")
      ?.focus({ preventScroll: true });
}
document.addEventListener("click", (e) => {
  const el = e.target as Element;
  const item = el.closest<HTMLElement>(
    "[data-menu],[data-open],[data-action],[data-wall]",
  );
  if (!item) {
    if (!menu.contains(el)) closePopup();
    return;
  }
  const { menu: type, open: id, action, wall: n } = item.dataset;
  if (type) {
    if (!menu.hidden && menu.className === type) {
      closePopup();
      return;
    }
    const rect = item.getBoundingClientRect();
    popup(type, rect.left, rect.bottom + 6);
    return;
  }
  closePopup(!id && menu.contains(item));
  if (id) open(id as App);
  if (n !== undefined) wallpaper(Number(n));
  if (action === "arrange") tidy();
  if (action === "desktop") wm.desktop();
  if (action === "full") {
    const change = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
    change.catch(() => toast("Full screen unavailable"));
  }
});
document.addEventListener("change", (e) => {
  const el = e.target;
  if (!(el instanceof HTMLInputElement) || !el.dataset.pref) return;
  const key = el.dataset.pref;
  prefs[key] = el.checked;
  save(key, String(el.checked));
  apply();
});
$("#desktop").oncontextmenu = (e) => {
  if ((e.target as Element).closest(".window,input,button,a")) return;
  e.preventDefault();
  popup("context", e.clientX, e.clientY);
};
window.addEventListener("keydown", (e) => {
  if (document.querySelector("dialog:modal")) return;
  if (e.key === "Escape") {
    if (!menu.hidden) closePopup(true);
    else wm.minimize();
  }
  if (e.altKey && e.code === "Space") {
    e.preventDefault();
    popup("search", innerWidth / 2 - 130, innerHeight * 0.18);
  }
});
window.addEventListener("resize", () => {
  if (menu.className !== "search") closePopup();
});
if (prefs.motion) {
  $(".sky").animate(
    [
      { opacity: 0.2, scale: 1.09 },
      { opacity: 1, scale: 1 },
    ],
    { duration: 1400, easing: "cubic-bezier(.16,.8,.24,1)" },
  );
  document
    .querySelectorAll<HTMLElement>(".clock,#icons button,#dock,#bar")
    .forEach((el, i) =>
      el.animate(
        [
          { opacity: 0, transform: "translateY(14px)" },
          { opacity: 1, transform: "none" },
        ],
        {
          duration: 560,
          delay: 90 + i * 50,
          fill: "backwards",
          easing: "ease-out",
        },
      ),
    );
}

// Keep terminal input above mobile keyboards that overlay the layout viewport.
const viewport = window.visualViewport;
function fitKeyboard() {
  if (!viewport || viewport.scale !== 1) return;
  const covered = innerHeight - viewport.height > 110;
  $("#desktop").style.height = covered ? viewport.height + "px" : "";
  if (covered && document.activeElement?.id === "cmd") {
    const terminal = $(".terminal");
    terminal.scrollTop = terminal.scrollHeight;
  }
}
viewport?.addEventListener("resize", fitKeyboard);
