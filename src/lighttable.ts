import { photos } from "./photos";
import { reduced } from "./preferences";
import "./table.css";
export function table() {
  if (document.querySelector(".lightdesk")) return;
  const d = document.createElement("dialog");
  d.className = "lightdesk";
  d.ariaLabel = "Photographic light table";
  d.innerHTML = `<div class="strip-tools"><strong>Light table</strong><button>Copy link</button><button>Clear</button><button aria-label="Close table">×</button></div>
 <div class="table-space"></div><p role="status">Tap to collect. Drag a print, or select one to inspect it.</p><div class="film-pool"></div>`;
  const [share, clear, close] = d.querySelectorAll("button");
  const surface = d.querySelector<HTMLElement>(".table-space")!,
    pool = d.querySelector(".film-pool")!,
    notice = d.querySelector("p")!;
  document.body.append(d);
  d.showModal();
  close.onclick = () => d.close();
  const layout = new Map<number, number[]>();
  let z = 1;
  function save() {
    const data = Array.from(layout, ([id, [x, y]]) =>
      [id, Math.round(x), Math.round(y)].join("."),
    ).join("-");
    history.replaceState(history.state, "", "#table=" + data);
  }
  function toggle(
    id: number,
    x = 7 + (layout.size % 3) * 32,
    y = 6 + Math.floor(layout.size / 3) * 29,
  ) {
    const key = pool.children[id] as HTMLButtonElement;
    if (layout.has(id)) {
      layout.delete(id);
      surface.querySelector('[data-photo="' + id + '"]')?.remove();
      key.ariaPressed = "false";
      save();
      return;
    }
    if (layout.size === 9) {
      notice.textContent =
        "Nine prints fit here. Tap one in the strip to remove it.";
      return;
    }
    const tile = document.createElement("button");
    tile.className = "table-print";
    tile.dataset.photo = String(id);
    tile.style.rotate = ((id * 17) % 13) - 6 + "deg";
    const photo = photos[id],
      img = new Image();
    img.src = photo.src;
    img.alt = photo.alt;
    img.draggable = false;
    tile.append(img, photo.title);
    surface.append(tile);
    key.ariaPressed = "true";
    function position(a: number, b: number) {
      x = Math.max(0, Math.min(100, a));
      y = Math.max(0, Math.min(100, b));
      tile.style.left = x * 0.73 + "%";
      tile.style.top = y * 0.7 + "%";
      layout.set(id, [x, y]);
    }
    position(x, y);
    let dragged = false,
      dx = 0,
      dy = 0,
      sx = 0,
      sy = 0;
    tile.onpointerdown = (e) => {
      tile.setPointerCapture(e.pointerId);
      tile.style.zIndex = String(++z);
      dragged = false;
      dx = e.clientX;
      dy = e.clientY;
      sx = x;
      sy = y;
    };
    tile.onpointermove = (e) => {
      if (!tile.hasPointerCapture(e.pointerId)) return;
      if (Math.hypot(e.clientX - dx, e.clientY - dy) > 5) dragged = true;
      if (dragged)
        position(
          sx + ((e.clientX - dx) * 100) / (surface.clientWidth * 0.73),
          sy + ((e.clientY - dy) * 100) / (surface.clientHeight * 0.7),
        );
    };
    tile.onlostpointercapture = () => {
      save();
      if (dragged && !reduced)
        tile.animate(
          [
            { transform: "rotate(5deg)" },
            { transform: "rotate(-2deg)" },
            { transform: "none" },
          ],
          { duration: 380 },
        );
    };
    tile.onkeydown = (e) => {
      if (e.key === "Delete") toggle(id);
      if (!e.key.startsWith("Arrow")) return;
      e.preventDefault();
      position(
        x +
          4 * (Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft")),
        y + 4 * (Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp")),
      );
      save();
    };
    tile.onclick = (e) => {
      if (!dragged || !e.detail) inspect(id);
    };
    save();
  }
  photos.forEach((p, i) => {
    const key = document.createElement("button");
    key.title = p.title;
    key.ariaPressed = "false";
    const img = new Image();
    img.alt = p.title;
    img.loading = "lazy";
    img.src = import.meta.env.PROD ? "/preview/540" + p.src : p.src;
    key.append(img);
    pool.append(key);
    key.onclick = () => toggle(i);
  });
  const shared = location.hash.slice(7);
  if (location.hash.startsWith("#table=") && shared) {
    for (const token of shared.split("-").slice(0, 9)) {
      if (!/^\d{1,2}\.\d{1,3}\.\d{1,3}$/.test(token)) continue;
      const [id, x, y] = token.split(".").map(Number);
      if (photos[id] && !layout.has(id)) toggle(id, x, y);
    }
  } else [0, 3, 5, 11, 16].forEach((id) => toggle(id));
  clear.onclick = () => {
    for (const id of [...layout.keys()]) toggle(id);
  };
  share.onclick = async () => {
    save();
    try {
      await navigator.clipboard.writeText(location.href);
      notice.textContent = "Copied this arrangement.";
    } catch {
      prompt("Copy gallery link", location.href);
    }
  };
  d.onclose = () => {
    d.remove();
    history.replaceState(history.state, "", location.pathname);
  };
}
const stories: Record<number, string> = {
  0: "A single break in the clouds puts the brightest part of the sky on the water. Follow the reflection back to the far shore and the dark ridge comes into focus.",
  3: "The poplar gives the tower its scale. Look for that same tree in Afterglow. It’s the easiest way to recognize the place once the blue disappears.",
  4: "The tower loses its color first. In the second frame of this pair the outline of the tree holds the two pictures together.",
  5: "The curved trails have a center just outside the busiest part of the photograph. The longer you follow the arcs, the more obvious that still point becomes.",
};
export function inspect(id: number) {
  const p = photos[id];
  const d = document.createElement("dialog");
  d.className = "photo-story";
  d.ariaLabel = p.title;
  d.innerHTML = `<div class="story-picture"><img alt=""><i></i></div><section><small></small><h2></h2><p></p><div class="strip-tools"><label>Exposure <input type="range" min="-2" max="2" step=".1" value="0"><output>0 EV</output></label><button>Loupe</button><button>Save exposure</button><button>Next story →</button></div></section><button aria-label="Close story">×</button>`;
  const img = d.querySelector("img")!,
    loupe = d.querySelector("i")!,
    pic = d.querySelector<HTMLElement>(".story-picture")!;
  const [zoom, save, next, close] = d.querySelectorAll("button");
  img.src = p.src;
  img.alt = p.alt;
  d.querySelector("small")!.textContent = p.location + "   /   " + p.series;
  d.querySelector("h2")!.textContent = p.title;
  d.querySelector("p")!.textContent = stories[id] || p.note + " " + p.alt + ".";
  const slider = d.querySelector("input")!;
  slider.oninput = () => {
    img.style.filter = loupe.style.filter =
      "brightness(" + 2 ** Number(slider.value) + ")";
    d.querySelector("output")!.textContent = slider.value + " EV";
  };
  zoom.ariaPressed = "false";
  zoom.onclick = () => {
    zoom.ariaPressed = String(zoom.ariaPressed !== "true");
    loupe.style.display = zoom.ariaPressed === "true" ? "block" : "none";
    loupe.style.backgroundImage = "url(" + p.src + ")";
    aim(0.5, 0.5);
  };
  function aim(x: number, y: number) {
    if (zoom.ariaPressed === "true") {
      const w = pic.clientWidth,
        h = pic.clientHeight;
      loupe.style.left = x * 100 + "%";
      loupe.style.top = y * 100 + "%";
      const ratio = Math.max(w / p.width, h / p.height);
      loupe.style.backgroundPosition =
        loupe.clientWidth / 2 -
        (((x - 0.5) * w) / ratio + p.width / 2) +
        "px " +
        (loupe.clientHeight / 2 - (((y - 0.5) * h) / ratio + p.height / 2)) +
        "px";
    } else if (!reduced)
      img.style.translate = (0.5 - x) * 2 + "% " + (0.5 - y) * 2 + "%";
  }
  pic.onpointermove = (e) => {
    const r = pic.getBoundingClientRect();
    aim((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  };
  pic.onpointerdown = (e) => {
    if (zoom.ariaPressed === "true") pic.setPointerCapture(e.pointerId);
  };
  save.onclick = async () => {
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const c = canvas.getContext("2d")!;
    c.filter = img.style.filter || "none";
    c.drawImage(img, 0, 0);
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/jpeg", 0.95);
    a.download = p.title + ".jpg";
    a.click();
  };
  close.onclick = () => d.close();
  const related = photos.findIndex(
    (photo, i) => i > id && photo.series === p.series,
  );
  next.onclick = () => {
    d.close();
    inspect(
      related < 0
        ? photos.findIndex((photo) => photo.series === p.series)
        : related,
    );
  };

  let ambient: AudioContext | undefined;
  const sound = document.createElement("button");
  sound.textContent = "Atmosphere";
  sound.ariaPressed = "false";
  d.querySelector(".strip-tools")!.append(sound);
  function silence() {
    if (ambient) void ambient.close();
    ambient = undefined;
    sound.ariaPressed = "false";
    sound.textContent = "Atmosphere";
  }
  sound.onclick = () => {
    if (ambient) return silence();
    if (!window.AudioContext) return;
    const ctx = (ambient = new AudioContext());
    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buffer;
    noise.loop = true;
    const eq = ctx.createBiquadFilter();
    eq.frequency.value = 240 + id * 31;
    const level = ctx.createGain();
    level.gain.value = 0.058;
    const swell = ctx.createOscillator(),
      amount = ctx.createGain();
    swell.frequency.value = 0.1 + id * 0.005;
    amount.gain.value = 0.028;
    swell.connect(amount).connect(level.gain);
    noise.connect(eq).connect(level).connect(ctx.destination);
    noise.start();
    swell.start();
    sound.ariaPressed = "true";
    sound.textContent = "Mute";
  };
  const hide = () => {
    if (document.hidden) silence();
  };
  document.addEventListener("visibilitychange", hide);
  d.onclose = () => {
    silence();
    document.removeEventListener("visibilitychange", hide);
    d.remove();
  };

  document.body.append(d);
  d.showModal();
  window.dispatchEvent(
    new CustomEvent("stamp", { detail: ["photo", String(id)] }),
  );
}
