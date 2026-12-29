import { visit } from "../visit";
import { lite } from "../preferences";
import { orbits } from "./physics";
import { opening, setupOpening } from "../opening";
import { createEngine, state as s } from "./engine";
import {
  scenes as baseScenes,
  symbols as baseSymbols,
  planets,
} from "./scenes";
import { soundtrack } from "./sound";
const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const canvas = $<HTMLCanvasElement>("#stage");
const marker = $(".stage-point");
const library = $<HTMLDialogElement>("#library"),
  panel = $<HTMLDialogElement>("#panel");
const planet = $<HTMLSelectElement>("#planet");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
s.paused = reduced;
const scenes = [...baseScenes],
  symbols = [...baseSymbols];
const ninth = [
  "Silk Current",
  "Drag to turn the knot. Press and hold to unravel it.",
  "A single thread winds twice around a torus and three times through its center. Each filament follows a slightly different path. Change the winding to weave a new knot.",
  "Flow speed",
  "Thread spread",
  "Winding",
];
const slug = (n: number) => scenes[n][0].toLowerCase().replaceAll(" ", "-");
const current = () =>
  Math.max(
    0,
    scenes.findIndex((_, i) => slug(i) === location.hash.slice(1)),
  );
const num = (i: number) => String(i + 1).padStart(2, "0");
let timer = 0;
function notify(msg: string) {
  $("#message").textContent = msg;
  clearTimeout(timer);
  timer = window.setTimeout(() => ($("#message").textContent = ""), 3600);
}
let engine: Awaited<ReturnType<typeof createEngine>> | undefined;
let generation = 0;
async function startGraphics() {
  if (document.getElementById("passage")) {
    requestAnimationFrame(startGraphics);
    return;
  }
  const token = ++generation;
  try {
    const next = await createEngine(canvas, invalidate);
    if (token !== generation) return;
    engine = next;
    document.body.classList.remove("stills");
    $("#hint").textContent = scenes[s.scene][1];
    invalidate();
  } catch (error) {
    if (token !== generation) return;
    console.warn("Showing the still gallery", error);
    document.body.classList.add("stills");
    $("#hint").textContent =
      "Still preview · Live experiments require WebGL 2.";
  }
}
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  generation++;
  engine = undefined;
  notify("Graphics paused. Restoring…");
});
canvas.addEventListener("webglcontextrestored", () => {
  startGraphics();
});
let dirty = true,
  frame = 0;
function wake() {
  if (!frame && !document.hidden) frame = requestAnimationFrame(loop);
}
function invalidate() {
  dirty = true;
  wake();
}
let audio: ReturnType<typeof soundtrack> | undefined,
  soundOn = false;
const sound = $("#sound");
function syncAudio() {
  if (!audio) return;
  audio.tune(s.scene, s.mouse[0], s.mouse[1]);
  void audio.enable(soundOn && (!s.paused || reduced) && !document.hidden);
}
sound.onclick = () => {
  try {
    audio ??= soundtrack();
    soundOn = !soundOn;
    if (soundOn && s.paused && !reduced) togglePlay();
    sound.setAttribute("aria-pressed", String(soundOn));
    $("#sound b").textContent = soundOn ? "on" : "off";
    syncAudio();
  } catch {
    notify("Audio is unavailable in this browser.");
  }
};
function playback() {
  const label = s.paused ? "Play" : "Pause";
  $("#run").setAttribute("aria-label", label);
  $("#run").title = label + " (Space)";
  $("#run use").setAttribute("href", "#" + label.toLowerCase());
}
function togglePlay() {
  s.paused = !s.paused;
  setRate(rate);
  playback();
  syncAudio();
  invalidate();
}
$("#run").onclick = togglePlay;
playback();
function focusMode(hide: boolean) {
  document.body.classList.toggle("clean", hide);
  $("#restore").hidden = !hide;
  (hide ? $("#restore") : $("#focus")).focus({ preventScroll: true });
}
$("#focus").onclick = () => focusMode(true);
$("#restore").onclick = () => focusMode(false);
function save() {
  canvas.toBlob((blob) => {
    if (!blob) {
      notify("Frame unavailable");
      return;
    }
    const link = document.createElement("a");
    link.download = slug(s.scene) + ".png";
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  });
}
$("#capture").onclick = $("#save").onclick = save;
let stream: MediaStream | undefined;
const camera = $<HTMLButtonElement>("#camera");
let permission = 0;
let videoCallback: number | undefined;
function stopCamera() {
  permission++;
  if (videoCallback !== undefined) {
    s.video.cancelVideoFrameCallback(videoCallback);
    videoCallback = undefined;
  }
  stream?.getTracks().forEach((track) => track.stop());
  stream = undefined;
  s.video.srcObject = null;
  camera.disabled = false;
  camera.textContent = "Enable camera";
  invalidate();
}
camera.onclick = async () => {
  if (stream) {
    stopCamera();
    return;
  }
  const id = ++permission;
  camera.disabled = true;
  camera.textContent = "Connecting…";
  try {
    const source = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 720 } },
      audio: false,
    });
    if (id !== permission) {
      source.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = source;
    s.video.muted = true;
    s.video.playsInline = true;
    s.video.srcObject = source;
    stream.getVideoTracks()[0].onended = stopCamera;
    await s.video.play();
    if (id !== permission) return;
    s.videoFrame++;
    if ("requestVideoFrameCallback" in s.video) {
      const nextFrame = () => {
        if (id !== permission) return;
        s.videoFrame++;
        videoCallback = s.video.requestVideoFrameCallback(nextFrame);
      };
      videoCallback = s.video.requestVideoFrameCallback(nextFrame);
    }
    camera.disabled = false;
    camera.textContent = "Stop camera";
    if (s.paused && !reduced) togglePlay();
    invalidate();
  } catch {
    if (id === permission) {
      stopCamera();
      notify("Camera unavailable. You can still turn the sculpture.");
    }
  }
};
window.addEventListener("pagehide", stopCamera);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopCamera();
  syncAudio();
});
planets.forEach((name, i) => planet.add(new Option(name, String(i))));
planet.onchange = () => {
  const target = +planet.value;
  if (target !== s.planet) engine?.change(!reduced);
  s.planet = target;
  $("#hint").textContent = target
    ? "Drag to rotate. Tap to return to the solar system."
    : scenes[6][1];
  s.zoom = 1;
  invalidate();
};
const mode = $<HTMLButtonElement>("#mode");
const options = [
  "Doppler color",
  "Twin cores",
  "Standing waves",
  "Repel",
  "Flood",
  "Free ink",
];
const rates = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-rate]"),
);
let rate = 1,
  stepping = false;
let velocityX = 0,
  velocityY = 0,
  lastMove = 0;
function setRate(value: number) {
  rate = value;
  for (const b of rates)
    b.setAttribute("aria-pressed", String(Number(b.dataset.rate) === value));
}
for (const b of rates)
  b.onclick = () => {
    setRate(+b.dataset.rate!);
    if (s.paused) togglePlay();
  };
$("#step").onclick = () => {
  if (!s.paused) togglePlay();
  for (const b of rates) b.setAttribute("aria-pressed", "false");
  stepping = true;
  invalidate();
};
function updateMode() {
  mode.hidden = s.scene >= options.length && s.scene !== 8;
  mode.textContent = s.scene === 8 ? "Cold spectrum" : (options[s.scene] ?? "");
  mode.setAttribute("aria-pressed", String(s.mode));
}
mode.onclick = () => {
  s.mode = !s.mode;
  updateMode();
  invalidate();
};

const presets = scenes.map(() => [0.5, 0.5, 0.5]);
function controls() {
  const [, , description, ...labels] = scenes[s.scene];
  $("#description").textContent = description;
  $("#params").replaceChildren(
    ...labels.map((name, i) => {
      const label = document.createElement("label");
      const input = document.createElement("input"),
        output = document.createElement("output");
      input.type = "range";
      input.value = String(s.knobs[i] * 100);
      input.setAttribute("aria-label", name);
      output.value = input.value;
      input.oninput = () => {
        output.value = input.value;
        s.knobs[i] = +input.value / 100;
        invalidate();
      };
      label.append(name, output, input);
      return label;
    }),
  );
}
function reset() {
  s.drag = [0, 0];
  s.previousStroke = [0.5, 0.5];
  s.mouse = [0.5, 0.5];
  if (canvas === document.activeElement) positionMarker();
  s.time = 0;
  s.phase = 0;
  s.pulse = 0;
  s.mode = false;
  s.beat = 0.34;
  velocityX = velocityY = 0;
  stepping = false;
  updateMode();
  s.zoom = 1;
  s.down = false;
  planet.value = "0";
  s.planet = 0;
  if (s.scene === 6) $("#hint").textContent = scenes[6][1];
  invalidate();
  syncAudio();
}
$("#reset").onclick = () => {
  setRate(1);
  s.knobs.fill(0.5);
  if (s.scene === 8) s.knobs[2] = 0.12;
  reset();
  engine?.change(false);
  controls();
};
$("#index").onclick = () => {
  openPanel(library, $("#index"));
  $("#choices [aria-current]").focus();
};
function openPanel(modal: HTMLDialogElement, trigger: HTMLElement) {
  const button = trigger.getBoundingClientRect();
  modal.showModal();
  if (reduced) return;
  const box = modal.getBoundingClientRect();
  const x = button.left + button.width / 2 - box.left;
  const y = button.top + button.height / 2 - box.top;
  modal.style.transformOrigin = `${x}px ${y}px`;
  modal.animate(
    { transform: ["scale(.95)", "scale(1)"], opacity: [0, 1] },
    { duration: 320, easing: "cubic-bezier(.22,.8,.25,1)" },
  );
}
$("#tune").onclick = () => openPanel(panel, $("#tune"));
const room = document.querySelector<HTMLDialogElement>("#installation-room")!;
function enterRoom(kind: "art" | "os", chapter = "") {
  if (room.open) return;
  library.close();
  const frame = document.createElement("iframe");
  frame.title = kind === "art" ? "Five ways of seeing" : "SardorOS";
  room.ariaLabel = frame.title;
  frame.onload = () => {
    const inner = frame.contentDocument;
    if (!inner) return;
    inner.addEventListener("click", (event) => {
      const link = (event.target as Element)?.closest<HTMLAnchorElement>(
        "a[href]",
      );
      if (!link || link.origin !== location.origin) return;
      event.preventDefault();
      if (link.pathname === "/" && !link.hash) room.close();
      else location.assign(link.href);
    });
    inner.addEventListener("keydown", (event) => {
      if (
        event.key === "Escape" &&
        !inner.querySelector("dialog[open]") &&
        !event.defaultPrevented
      )
        room.close();
    });
  };
  frame.src = "/" + kind + (chapter ? "#" + encodeURIComponent(chapter) : "");
  room.append(frame);
  room.showModal();
  frame.focus();
}
$("#art-room").onclick = () => enterRoom("art");
room.onclose = () => {
  room.querySelector("iframe")?.remove();
  const url = new URL(location.href);
  url.searchParams.delete("art");
  history.replaceState(history.state, "", url);
  $("#index").focus();
  wake();
};
let typed = "",
  lastKey = 0;
window.addEventListener("keydown", (e) => {
  if (
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    e.repeat ||
    (e.target instanceof Element &&
      e.target.closest("input,textarea,select,[contenteditable]")) ||
    document.querySelector("dialog[open]") ||
    e.key.length !== 1
  )
    return;
  typed = (
    (e.timeStamp - lastKey < 1200 ? typed : "") + e.key.toLowerCase()
  ).slice(-7);
  lastKey = e.timeStamp;
  if (typed === "desktop") {
    typed = "";
    enterRoom("os");
  }
});
const particles = document.querySelector<HTMLDialogElement>("#playground")!;
$("#particles").onclick = async () => {
  library.close();
  const { playground } = await import("./playground");
  if (particles.open) return;
  particles.showModal();
  playground(particles);
};
particles.addEventListener("close", () => {
  const url = new URL(location.href);
  url.searchParams.delete("particles");
  history.replaceState(history.state, "", url);
  $("#index").focus();
  wake();
});
for (const modal of [library, panel, particles, room]) {
  modal.querySelector("button")!.onclick = () => modal.close();
  modal.onclick = (e) => {
    if (e.target !== modal) return;
    const r = modal.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      modal.close();
  };
}
const buttons: HTMLButtonElement[] = [];
function addScene([title]: string[], i: number) {
  for (const selector of [".rail", "#choices"]) {
    const button = document.createElement("button");
    button.title = title;
    button.setAttribute("aria-label", title);
    button.innerHTML =
      selector === "#choices"
        ? '<span class="thumbnail"><img alt="" loading="lazy" src="/lab/' +
          i +
          '.webp"></span><span class="legend"><span class="mono">' +
          num(i) +
          "</span>" +
          title +
          "</span>"
        : '<svg aria-hidden="true" viewBox="0 0 32 32"><path d="' +
          symbols[i] +
          '"/></svg>';
    button.onclick = () => {
      library.close();
      choose(i);
    };
    $(selector).append(button);
    buttons.push(button);
  }
}
scenes.forEach(addScene);
function unlock() {
  if (scenes.length > 8) return;
  scenes.push(ninth);
  symbols.push("M16 9C0-5 0 25 16 22S32-5 16 9S13 34 20 26 30 8 16 9Z");
  presets.push([0.5, 0.5, 0.12]);
  document.body.classList.add("unlocked");
  addScene(ninth, 8);
}
try {
  if (localStorage.getItem("lab-nine") === "1") unlock();
} catch {}
if (location.hash === "#silk-current") unlock();
window.addEventListener("lab-unlock", () => {
  unlock();
  choose(8);
  notify("09 unlocked · Silk Current");
});
function choose(n: number, initial = false) {
  const id = (n + scenes.length) % scenes.length;
  if (!initial && s.scene === id) return;
  stopCamera();
  s.scene = id;
  window.dispatchEvent(
    new CustomEvent("stamp", { detail: ["lab", String(id)] }),
  );
  engine?.change(!reduced && !lite && !initial);
  s.knobs = presets[id];
  reset();
  controls();
  if (!initial) {
    const url = new URL(location.href);
    url.searchParams.delete("tune");
    url.hash = slug(id);
    history.replaceState(null, "", url);
  }
  const [title, hint] = scenes[id];
  $("h1").textContent = title;
  $("#hint").textContent =
    engine || !document.body.classList.contains("stills")
      ? hint
      : "Still preview · Live experiments require WebGL 2.";
  if (!engine) canvas.style.backgroundImage = "url(/lab/" + id + ".webp)";
  $("#count").textContent =
    num(id) + " / " + scenes.length.toString().padStart(2, "0");
  document.title = title + " — The Lab · Sardor Sunatullayev";
  canvas.setAttribute("aria-label", title);
  buttons.forEach((b, i) => {
    if (Math.floor(i / 2) === id) b.setAttribute("aria-current", "true");
    else b.removeAttribute("aria-current");
  });
  camera.hidden = id !== 7;
  planet.hidden = id !== 6;
  if (!reduced && !lite) {
    document.querySelectorAll(".intro > *").forEach((el, index) => {
      el.getAnimations().forEach((animation) => animation.cancel());
      el.animate(
        { translate: ["0 18px", "0 0"], opacity: [0, 1] },
        {
          duration: 480,
          delay: (initial ? 0 : 60) + index * 45,
          easing: "cubic-bezier(.165,.84,.44,1)",
          fill: "backwards",
        },
      );
    });
  }
}
$(".prev").onclick = () => choose(s.scene - 1);
$(".next").onclick = () => choose(s.scene + 1);
window.onhashchange = () => {
  if (location.hash === "#silk-current") unlock();
  choose(current());
};
const settings = () =>
  [
    ...s.knobs.map((v) => Math.round(v * 100)),
    Number(s.mode),
    rate,
    Math.round(s.zoom * 100),
    s.planet,
  ].join(",");
const resume = visit("lab", () => ({
  scene: slug(s.scene),
  tuning: settings(),
}));
const previousScene = scenes.findIndex((_, i) => slug(i) === resume?.scene);
if (previousScene >= 0)
  history.replaceState(history.state, "", "#" + resume!.scene);
choose(current(), true);
// Share the instrument settings, never camera, sound or playback permissions.
const tuning =
  previousScene >= 0
    ? resume?.tuning
    : new URLSearchParams(location.search).get("tune");
if (tuning && location.hash === "#" + slug(s.scene)) {
  const values = tuning.split(",").map(Number);
  const [a, b, c, variant, speed, zoom, body] = values;
  if (
    values.length === 7 &&
    [a, b, c].every((v) => Number.isInteger(v) && v >= 0 && v <= 100) &&
    [0, 1].includes(variant) &&
    rates.some((button) => Number(button.dataset.rate) === speed) &&
    zoom >= 55 &&
    zoom <= 240 &&
    Number.isInteger(body) &&
    body >= 0 &&
    body < planets.length
  ) {
    s.knobs.splice(0, 3, a / 100, b / 100, c / 100);
    s.mode = !!variant;
    if (s.scene === 6) {
      planet.value = String(body);
      planet.dispatchEvent(new Event("change"));
    }
    s.zoom = zoom / 100;
    setRate(speed);
    updateMode();
    controls();
    invalidate();
  }
}
const shareLab = $("#share-lab");
shareLab.onclick = async () => {
  const url = new URL("/lab", location.origin);
  url.hash = slug(s.scene);
  url.searchParams.set("tune", settings());
  try {
    await navigator.clipboard.writeText(url.href);
    shareLab.textContent = "Copied ✓";
    setTimeout(() => (shareLab.textContent = "Copy link"), 1800);
  } catch {
    window.prompt("Copy this experiment link", url.href);
  }
};
window.addEventListener("keydown", (e) => {
  if (document.querySelector("dialog:modal")) return;
  if (
    e.defaultPrevented ||
    e.target === planet ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey
  )
    return;
  if (e.key === "ArrowLeft") choose(s.scene - 1);
  if (e.key === "ArrowRight") choose(s.scene + 1);
  if (e.key === "Escape") focusMode(false);
  if (e.key === "f") focusMode(!!$("#restore").hidden);
  if (/^[1-9]$/.test(e.key) && +e.key <= scenes.length) choose(+e.key - 1);
  if (
    e.code === "Space" &&
    !(e.target instanceof HTMLButtonElement) &&
    engine
  ) {
    e.preventDefault();
    togglePlay();
  }
});
const touches = new Map<number, number[]>();
const distance = () => {
  const [a, b] = [...touches.values()];
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
};
const zoom = (v: number) => {
  s.zoom = Math.max(0.55, Math.min(2.4, s.zoom * v));
  invalidate();
};
function point(e: PointerEvent) {
  s.mouse = [e.clientX / innerWidth, 1 - e.clientY / innerHeight];
  invalidate();
  if (s.scene === 2 && soundOn) audio?.tune(s.scene, s.mouse[0], s.mouse[1]);
}
let tap: number[] | undefined;
function pickPlanet(x: number, y: number) {
  if (s.planet) {
    planet.value = "0";
    planet.dispatchEvent(new Event("change"));
    return;
  }
  const w = innerWidth,
    h = innerHeight;
  const t = Math.min(1, Math.max(0, (h / w - 0.65) / 0.67));
  const portrait = t * t * (3 - 2 * t);
  const unit = Math.min(w * (0.58 + 0.12 * portrait), h * 0.95) * s.zoom;
  const tilt = Math.max(0.28, Math.min(0.97, 0.58 + s.drag[1]));
  const angle = -s.drag[0] * 0.8 - 0.16;
  const coords = orbits(s.phase);
  let nearest = Math.max(23, 0.045 * unit),
    hit = 0;
  for (let i = 0; i < 8; i++) {
    const a = coords[4 * i],
      b = coords[4 * i + 1] * tilt;
    const px = w * 0.5 + unit * (a * Math.cos(angle) - b * Math.sin(angle));
    const py =
      h * (0.45 - 0.045 * portrait) -
      unit * (a * Math.sin(angle) + b * Math.cos(angle));
    const distance = Math.hypot(x - px, y - py);
    if (distance < nearest) {
      nearest = distance;
      hit = i + 1;
    }
  }
  if (hit) {
    planet.value = String(hit);
    planet.dispatchEvent(new Event("change"));
  }
}
// Drive the same simulation state with the keyboard and pointer.
function positionMarker() {
  marker.style.left = s.mouse[0] * 100 + "%";
  marker.style.top = (1 - s.mouse[1]) * 100 + "%";
}
canvas.onfocus = positionMarker;
let holding = false;
function releaseKey() {
  if (!holding) return;
  holding = false;
  s.down = touches.size > 0;
  invalidate();
}
canvas.onblur = releaseKey;
window.addEventListener("blur", releaseKey);
canvas.onkeyup = (e) => {
  if (e.key === "Enter") releaseKey();
};
canvas.onkeydown = (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || !engine) return;
  const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
  const dy = Number(e.key === "ArrowUp") - Number(e.key === "ArrowDown");
  if (dx || dy) {
    const step = e.shiftKey ? 0.01 : 0.045;
    const clamp = (v: number) => Math.max(0.01, Math.min(0.99, v));
    s.mouse = [clamp(s.mouse[0] + dx * step), clamp(s.mouse[1] + dy * step)];
    s.drag[0] += dx * step;
    s.drag[1] = Math.max(-1, Math.min(1, s.drag[1] - dy * step));
    velocityX = velocityY = 0;
    positionMarker();
    if (s.scene === 2 && soundOn) audio?.tune(s.scene, s.mouse[0], s.mouse[1]);
  } else if (e.key === "Enter") {
    if (!holding) {
      holding = s.down = true;
      s.pressedAt = [...s.mouse];
      s.previousStroke = [...s.mouse];
      if (!s.paused) s.pulse = 1;
      if (s.scene === 6)
        pickPlanet(s.mouse[0] * innerWidth, (1 - s.mouse[1]) * innerHeight);
    }
  } else if (["+", "=", "-"].includes(e.key) && s.scene !== 5) {
    zoom(e.key === "-" ? 1 / 1.12 : 1.12);
  } else return;
  e.preventDefault();
  invalidate();
};
canvas.onpointerdown = (e) => {
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  canvas.setPointerCapture(e.pointerId);
  s.down = true;
  point(e);
  velocityX = velocityY = 0;
  lastMove = e.timeStamp;
  tap = touches.size === 1 ? [e.clientX, e.clientY] : undefined;
  s.pressedAt = [...s.mouse];
  s.previousStroke = [...s.mouse];
  if (!s.paused) s.pulse = 1;
};
canvas.onpointermove = (e) => {
  const old = touches.get(e.pointerId);
  if (!old) return;
  const before = touches.size === 2 ? distance() : 0;
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (tap && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) > 7)
    tap = undefined;
  if (before > 0) {
    if (s.scene !== 5) zoom(distance() / before);
  } else {
    const scale = Math.min(innerWidth, innerHeight);
    const seconds = Math.max(0.008, (e.timeStamp - lastMove) / 1000);
    lastMove = e.timeStamp;
    const speed = (delta: number) =>
      Math.min(2, Math.max(-2, delta / scale / seconds));
    velocityX = 0.45 * velocityX + 0.55 * speed(e.clientX - old[0]);
    velocityY = 0.45 * velocityY + 0.55 * speed(e.clientY - old[1]);
    s.drag[0] += (e.clientX - old[0]) / scale;
    s.drag[1] = Math.min(
      1,
      Math.max(
        -1,
        s.drag[1] + (e.clientY - old[1]) / Math.min(innerWidth, innerHeight),
      ),
    );
  }
  point(e);
};
canvas.onpointerup = (e) => {
  if (tap && s.scene === 6) pickPlanet(e.clientX, e.clientY);
  tap = undefined;
  if (e.timeStamp - lastMove > 90) velocityX = velocityY = 0;
};
canvas.onlostpointercapture = (e) => {
  touches.delete(e.pointerId);
  s.down = holding || !!touches.size;
  invalidate();
};
canvas.onwheel = (e) => {
  if (!e.ctrlKey && s.scene !== 5) {
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * 0.001));
  }
};
window.onresize = invalidate;
canvas.addEventListener("dblclick", () => {
  s.zoom = 1;
  velocityX = velocityY = 0;
  s.drag = [0, 0];
  invalidate();
});
setupOpening(sound, reduced);
requestAnimationFrame(startGraphics);
let previous = performance.now();
function loop(now: number) {
  frame = 0;
  if (
    (opening.open && !opening.returnValue) ||
    !engine ||
    document.hidden ||
    library.open ||
    room.open ||
    particles.open ||
    document.querySelector("#secret-dialog[open]") ||
    (!dirty && s.paused)
  )
    return;
  if (document.getElementById("passage")) return wake();
  const elapsed = (now - previous) / 1000;
  if (
    (lite || document.documentElement.classList.contains("eco")) &&
    elapsed < 0.031
  )
    return wake();
  previous = now;
  const dt = stepping ? 1 / 60 : s.paused ? 0 : Math.min(0.048, elapsed) * rate;
  stepping = false;
  s.time += dt;
  s.phase += dt * s.knobs[0] * (s.scene === 2 ? 2 ** (s.mouse[0] - 0.5) : 1);
  s.pulse *= Math.exp(-dt * 2.25);
  if (!s.down && !reduced && dt > 0 && s.scene !== 3 && s.scene !== 5) {
    const decay = Math.exp(-dt * 4.2);
    s.drag[0] += (velocityX * (1 - decay)) / 4.2;
    s.drag[1] = Math.max(
      -1,
      Math.min(1, s.drag[1] + (velocityY * (1 - decay)) / 4.2),
    );
    velocityX *= decay;
    velocityY *= decay;
  }
  if (dt)
    s.beat =
      soundOn && audio
        ? audio.amplitude()
        : 0.34 + 0.22 * Math.sin(s.time * 3.5);
  dirty = engine.render(Math.min(elapsed, 0.08), dt);
  if (!s.paused || dirty) wake();
}
window.addEventListener("secret-resume", wake);
document.addEventListener("close", wake, true);
opening.addEventListener("submit", wake);
document.addEventListener("visibilitychange", wake);
window.addEventListener("pageshow", wake);
wake();

if (new URLSearchParams(location.search).has("particles")) {
  const launch = () => $("#particles").click();
  if (opening.open) opening.addEventListener("close", launch, { once: true });
  else launch();
}

const art = new URLSearchParams(location.search).get("art");
if (art) {
  const launch = () => enterRoom("art", art === "1" ? "" : art);
  if (opening.open) opening.addEventListener("close", launch, { once: true });
  else launch();
}
