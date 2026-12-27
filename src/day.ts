import { atmosphere } from "./atmosphere";
import { found } from "./secrets/archive";
import { reduced } from "./preferences";
import { skybook } from "./skybook";
import "./day.css";
export const light = { night: 0, warmth: 0, drag: 0 };
export function stored(key: string) {
  try {
    return localStorage.getItem("day-" + key) || "";
  } catch {
    return "";
  }
}
export function save(key: string, value: string) {
  try {
    localStorage.setItem("day-" + key, value);
  } catch {}
}
export function day(
  change: (direction: number) => void,
  chime: (i: number) => void,
) {
  const body = document.body,
    home = document.querySelector<HTMLElement>("#home")!;
  const orbit = skybook(chime);
  atmosphere(home);
  const control = document.createElement("label");
  control.className = "light-dial";
  control.innerHTML =
    '<span aria-hidden="true">◐</span><select aria-label="Landscape lighting"><option value="auto">Tashkent</option><option value="dawn">Sunrise</option><option value="day">Daylight</option><option value="gold">Golden hour</option><option value="night">Midnight</option></select>';
  home.querySelector(".controls")!.prepend(control);
  const select = control.querySelector("select")!;
  select.value = stored("lighting") || "auto";
  function update() {
    const now = new Date(),
      hour = (now.getUTCHours() + 5 + now.getUTCMinutes() / 60) % 24;
    const season = Math.cos(
      (2 * Math.PI * (Date.UTC(now.getUTCFullYear(), 5, 21) - now.getTime())) /
        (365.242 * 86400000),
    );
    const sunrise = 6.4 - season * 1.45,
      sunset = 18.4 + season * 1.45;
    const auto =
      hour < sunrise - 0.6 || hour > sunset + 0.45
        ? "night"
        : hour < sunrise + 1
          ? "dawn"
          : hour > sunset - 1.45
            ? "gold"
            : "day";
    const choice = select.value === "auto" ? auto : select.value;
    body.dataset.light = choice;
    home.style.setProperty(
      "--sun-cast",
      (choice === "dawn"
        ? 4
        : choice === "gold"
          ? -5
          : choice === "night"
            ? 0
            : Math.cos((hour * Math.PI) / 12) * 3) + "px",
    );
    light.night = +(choice === "night");
    light.warmth = choice === "gold" ? 1 : choice === "dawn" ? 0.54 : 0;
    control.title = "Change lighting · " + choice;
  }
  // A pointer selection leaves the native control consuming letter shortcuts.
  let byPointer = false;
  select.onpointerdown = () => {
    byPointer = true;
  };
  select.onkeydown = () => {
    byPointer = false;
  };
  select.onchange = () => {
    if (byPointer) select.blur();
    save("lighting", select.value);
    update();
    chime(1);
  };
  update();
  setInterval(update, 60000);
  let start: PointerEvent | undefined,
    velocity = 0,
    prev = 0,
    last = 0;
  home.addEventListener("pointerdown", (e) => {
    if (
      !e.isPrimary ||
      e.button !== 0 ||
      (e.target as Element).closest("a,button,select,label")
    )
      return;
    start = e;
    velocity = 0;
    prev = e.clientX;
    last = e.timeStamp;
  });
  home.addEventListener("pointermove", (e) => {
    if (!start || e.pointerId !== start.pointerId) return;
    const dx = e.clientX - start.clientX;
    if (Math.abs(dx) < 7 && !home.hasPointerCapture(e.pointerId)) return;
    if (Math.abs(e.clientY - start.clientY) > Math.abs(dx) * 1.4) {
      finish();
      return;
    }
    home.setPointerCapture(e.pointerId);
    velocity =
      0.55 * velocity +
      (0.45 * (e.clientX - prev)) / Math.max(8, e.timeStamp - last);
    last = e.timeStamp;
    prev = e.clientX;
    if (!reduced) {
      light.drag = Math.tanh((dx / innerWidth) * 2);
      home.style.setProperty("--pull", light.drag * 22 + "px");
    }
  });
  function finish() {
    start = undefined;
    light.drag = 0;
    home.style.removeProperty("--pull");
  }
  window.addEventListener("pointerup", (e) => {
    if (!start || e.pointerId !== start.pointerId) return;
    const dx = e.clientX - start.clientX,
      dy = e.clientY - start.clientY;
    if (
      Math.abs(dx) > Math.max(18, Math.abs(dy) * 1.3) &&
      Math.abs(dx + velocity * 100 * Math.exp(-(e.timeStamp - last) / 55)) > 52
    )
      change(dx < 0 ? 1 : -1);
    finish();
  });
  window.addEventListener("pointercancel", finish);
  window.addEventListener("blur", finish);
  const panel = document.createElement("dialog");
  panel.className = "home-panel making";
  panel.ariaLabel = "Behind the scenes";
  panel.innerHTML =
    '<div class="panel-bar">Behind the scenes<button aria-label="Close">×</button></div><h2>Between Code &amp; Light</h2><p>The opening landscape is drawn with WebGL. Drag across it and the next exposure bends through the previous one. Scroll down and the ridge becomes the horizon behind the contact sky.</p><p>Five photographs from Renessans oromgohi form the camera roll. The viewfinder pulls back into the exact position of each print on the contact sheet.</p><p>Every guest star starts as a note I approve. The separate sky map plots selected stars from Tashkent using local sidereal time.</p><small></small><p><a href="/behind">Explore the layers ↗</a> · <a href="https://github.com/astrospectrum/portfolio">View the source ↗</a></p>';
  body.append(panel);
  panel.querySelector("button")!.onclick = () => panel.close();
  function making() {
    panel.querySelector("small")!.textContent =
      "Discovered on this device · " + [...found].join(" / ");
    panel.showModal();
  }
  let cinema = false;
  function exit() {
    cinema = false;
    body.classList.remove("quiet-screen");
    if (document.fullscreenElement)
      void document.exitFullscreen().catch(() => {});
  }
  const leave = document.createElement("button");
  leave.className = "exit-film";
  leave.textContent = "Exit cinema ×";
  leave.onclick = exit;
  home.append(leave);
  document.addEventListener("fullscreenchange", () => {
    if (cinema && !document.fullscreenElement) exit();
  });
  window.addEventListener("keydown", (e) => {
    if (cinema && e.key === "Escape") exit();
  });
  const feedback = document.createElement("div");
  feedback.className = "day-feedback";
  feedback.setAttribute("role", "status");
  body.append(feedback);
  let timeout = 0;
  function confirm(text: string) {
    feedback.textContent = text;
    clearTimeout(timeout);
    timeout = window.setTimeout(() => (feedback.textContent = ""), 1900);
  }
  window.addEventListener("day-secret", (event) => {
    const key = (event as CustomEvent<string>).detail;
    if (key === "reset") {
      if (cinema) exit();
      body.classList.remove("analog");
      select.value = stored("lighting") || "auto";
      update();
      confirm("Landscape restored");
      return;
    }
    switch (key) {
      case "orbit":
        orbit();
        break;
      case "b":
        making();
        break;
      case "midnight":
      case "goldenhour":
        confirm(key === "midnight" ? "Midnight" : "Golden hour");
        select.value = key === "midnight" ? "night" : "gold";
        update();
        home.scrollIntoView({ behavior: reduced ? "instant" : "smooth" });
        break;
      case "cinema":
        if (cinema) {
          exit();
          break;
        }
        cinema = true;
        body.classList.add("quiet-screen");
        home.scrollIntoView({ behavior: "instant" });
        if (document.documentElement.requestFullscreen)
          void document.documentElement.requestFullscreen().catch(() => {});
        break;
      case "35mm":
        confirm(
          body.classList.toggle("analog") ? "35 mm film on" : "35 mm film off",
        );
        break;
      case "gravity":
        confirm(reduced ? "Gravity paused · Reduced motion" : "Gravity");
        if (!reduced)
          document
            .querySelectorAll<HTMLElement>(
              ".rail .circle,.ticks i,.hero-links a,.brand svg,.sky-tools button",
            )
            .forEach((n, i) => {
              const r = n.getBoundingClientRect();
              if (r.bottom < 0 || r.top > innerHeight) return;
              const drop = Math.max(0, innerHeight - r.bottom - 10);
              n.animate(
                [
                  { translate: "0 0", rotate: "0deg" },
                  {
                    translate: "0 " + drop + "px",
                    rotate: i % 2 ? "23deg" : "-27deg",
                    offset: 0.43,
                    easing: "ease-out",
                  },
                  { translate: "0 " + drop * 0.77 + "px", offset: 0.57 },
                  {
                    translate: "0 " + drop + "px",
                    offset: 0.7,
                    easing: "ease-in-out",
                  },
                  { translate: "0 0", rotate: "0deg" },
                ],
                { duration: 1780, delay: i * 11, easing: "ease-in" },
              );
            });
        break;
    }
  });
  // Keep return visits deliberate. Never override hashes or browser restoration.
  const resume = stored("chapter");
  if (
    !location.hash &&
    ["light", "about", "explore", "contact"].includes(resume) &&
    !scrollY
  ) {
    const link = document.createElement("a");
    link.href = "#" + resume;
    link.className = "resume-day";
    const progress = Number(stored("progress"));
    if (progress > 0 && progress < 1)
      link.onclick = (e) => {
        const section = document.getElementById(resume);
        if (!section) return;
        e.preventDefault();
        history.replaceState(null, "", "#" + resume);
        window.scrollTo({
          top:
            scrollY +
            section.getBoundingClientRect().top +
            progress * section.offsetHeight,
          behavior: reduced ? "instant" : "smooth",
        });
      };
    link.textContent =
      "Resume " +
      (resume === "light"
        ? "photography"
        : resume) +
      " ↓";
    home.querySelector(".hero-links")!.append(link);
  }
  window.addEventListener("pagehide", () => {
    if (window !== window.top) return;
    const sections = [...document.querySelectorAll("main>section,footer")];
    const section = sections
      .reverse()
      .find((n) => n.getBoundingClientRect().top < innerHeight * 0.55);
    if (section) {
      save("chapter", section.id);
      const bounds = section.getBoundingClientRect();
      save("progress", String(Math.max(0, -bounds.top / bounds.height)));
    }
  });
}
