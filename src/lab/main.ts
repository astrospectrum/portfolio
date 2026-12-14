import { opening, setupOpening } from "../opening";
import { createEngine, state as s } from "./engine";
import { scenes, symbols, planets } from "./scenes";
import { soundtrack } from "./sound";
import gsap from "gsap";
const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const canvas = $<HTMLCanvasElement>("#stage");
const library = $<HTMLDialogElement>("#library"),
  panel = $<HTMLDialogElement>("#panel");
const planet = $<HTMLSelectElement>("#planet");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
s.paused = reduced;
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
let engine: ReturnType<typeof createEngine> | undefined;
try {
  engine = createEngine(canvas);
} catch (error) {
  console.warn("Showing the still gallery", error);
  document.body.classList.add("stills");
}
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  engine = undefined;
  notify("Graphics paused. Restoring…");
});
canvas.addEventListener("webglcontextrestored", () => {
  engine = createEngine(canvas);
  dirty = true;
});
let dirty = true;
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
  playback();
  syncAudio();
  dirty = true;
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
function stopCamera() {
  permission++;
  stream?.getTracks().forEach((track) => track.stop());
  stream = undefined;
  s.video.srcObject = null;
  camera.disabled = false;
  camera.textContent = "Enable camera";
  dirty = true;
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
    camera.disabled = false;
    camera.textContent = "Stop camera";
    if (s.paused && !reduced) togglePlay();
    dirty = true;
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
  s.planet = +planet.value;
  s.zoom = 1;
  dirty = true;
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
        dirty = true;
      };
      label.append(name, output, input);
      return label;
    }),
  );
}
function reset() {
  s.drag = [0, 0];
  s.mouse = [0.5, 0.5];
  s.time = 0;
  s.zoom = 1;
  s.down = false;
  planet.value = "0";
  s.planet = 0;
  dirty = true;
  syncAudio();
}
$("#reset").onclick = () => {
  s.knobs.fill(0.5);
  reset();
  engine?.change(false);
  controls();
};
$("#index").onclick = () => {
  library.showModal();
  $("#choices [aria-current]").focus();
};
$("#tune").onclick = () => panel.showModal();
for (const modal of [library, panel]) {
  modal.querySelector("button")!.onclick = () => modal.close();
  modal.onclick = (e) => {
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
scenes.forEach(([title], i) => {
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
});
function choose(n: number, initial = false) {
  const id = (n + scenes.length) % scenes.length;
  if (!initial && s.scene === id) return;
  stopCamera();
  s.scene = id;
  engine?.change(!reduced && !initial);
  s.knobs = presets[id];
  reset();
  controls();
  if (!initial) history.replaceState(null, "", "#" + slug(id));
  const [title, hint] = scenes[id];
  const [first, last] = title.split(" ");
  $("h1").innerHTML = first + " <em>" + last + "</em>";
  $("#hint").textContent = engine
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
  if (!reduced) {
    gsap.fromTo(
      ".intro > *",
      { y: 18, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.77,
        delay: initial ? 0 : 0.12,
        ease: "power3.out",
        stagger: 0.07,
        overwrite: true,
      },
    );
  }
}
$(".prev").onclick = () => choose(s.scene - 1);
$(".next").onclick = () => choose(s.scene + 1);
window.onhashchange = () => choose(current());
choose(current(), true);
window.addEventListener("keydown", (e) => {
  if (opening.open) return;
  if (
    library.open ||
    panel.open ||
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
  if (/^[1-8]$/.test(e.key)) choose(+e.key - 1);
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
  dirty = true;
};
function point(e: PointerEvent) {
  s.mouse = [e.clientX / innerWidth, 1 - e.clientY / innerHeight];
  dirty = true;
  if (s.scene === 2 && soundOn) audio?.tune(s.scene, s.mouse[0], s.mouse[1]);
}
canvas.onpointerdown = (e) => {
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  canvas.setPointerCapture(e.pointerId);
  s.down = true;
  point(e);
};
canvas.onpointermove = (e) => {
  const old = touches.get(e.pointerId);
  if (!old) return;
  const before = touches.size === 2 ? distance() : 0;
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (before > 0) zoom(distance() / before);
  else {
    s.drag[0] += (e.clientX - old[0]) / Math.min(innerWidth, innerHeight);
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
canvas.onlostpointercapture = (e) => {
  touches.delete(e.pointerId);
  s.down = !!touches.size;
  dirty = true;
};
canvas.onwheel = (e) => {
  if (!e.ctrlKey && s.scene !== 5) {
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * 0.001));
  }
};
window.onresize = () => (dirty = true);
canvas.addEventListener("dblclick", () => {
  s.zoom = 1;
  s.drag = [0, 0];
  dirty = true;
});
setupOpening(sound, reduced);
let previous = performance.now();
function loop(now: number) {
  requestAnimationFrame(loop);
  const elapsed = (now - previous) / 1000;
  if (elapsed < 0.014) return;
  previous = now;
  if (
    (opening.open && !opening.returnValue) ||
    !engine ||
    document.hidden ||
    library.open ||
    (!dirty && s.paused)
  )
    return;
  const dt = s.paused ? 0 : Math.min(0.048, elapsed);
  s.time += dt;
  if (dt)
    s.beat =
      soundOn && audio
        ? audio.amplitude()
        : 0.34 + 0.22 * Math.sin(s.time * 3.5);
  dirty = engine.render(Math.min(elapsed, 0.08), dt);
}
requestAnimationFrame(loop);
