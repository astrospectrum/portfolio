import { photos as builtins } from "./photos";
import { reduced } from "./preferences";
import "./exhibition.css";
type Print = {
  src: string;
  title: string;
  alt: string;
  note: string;
  series: string;
};
export function exhibition(
  photos: Print[],
  open: (id: number, source: HTMLImageElement) => void,
  ids: number[],
  wing?: { name: string; index: number; change: (step: number) => void },
) {
  const room = document.createElement("dialog");
  room.className = "museum";
  room.ariaLabel = "Between Code & Light · Exhibition";
  room.innerHTML = `<header><span>ASTROSPECTRUM &nbsp; / &nbsp; 01</span><button aria-label="Close exhibition">Close ×</button></header><div class="hall"><div class="gallery-floor"></div><div class="turntable"></div></div>
 <section><small></small><h2 aria-live="polite"></h2><p></p></section>
 <footer><button aria-label="Previous print">←</button><button>View print</button><button aria-label="Next print">→</button></footer>`;
  document.body.append(room);
  const hall = room.querySelector<HTMLElement>(".hall")!,
    stage = room.querySelector<HTMLElement>(".turntable")!;
  const [close, prev, view, next] = room.querySelectorAll("button");
  if (wing) {
    room.dataset.wing = String(wing.index);
    const slot = room.querySelector("header span")!;
    slot.textContent = "";
    for (const step of [-1, 1]) {
      const button = document.createElement("button");
      button.textContent = step < 0 ? "←" : "→";
      button.ariaLabel = step < 0 ? "Previous room" : "Next room";
      button.onclick = () => {
        room.close();
        wing.change(step);
      };
      slot.append(button);
      if (step === -1) slot.append(" " + wing.name + " ");
    }
  }
  let position = 0,
    target = 0,
    last = 0,
    frame = 0,
    active = -1,
    drag = false,
    moved = false,
    start = 0,
    base = 0,
    velocity = 0,
    stamp = 0,
    previous = 0;
  const walls = Array.from({ length: 5 }, () => {
    const wall = document.createElement("div");
    wall.className = "gallery-wall";
    const img = new Image();
    img.draggable = false;
    wall.append(img);
    stage.append(wall);
    return { wall, img };
  });
  const n = ids.length;
  const wrap = (v: number) => ((v % n) + n) % n;
  function paint() {
    const center = Math.round(position);
    const radius = Math.max(
      400,
      Math.min(innerWidth * 0.82, innerHeight * 1.1),
    );
    const focal = Math.max(
      300,
      Math.min(innerWidth * 0.64, innerHeight * 0.96),
    );
    hall.style.perspective = focal + "px";
    stage.style.transform =
      "translateZ(" + focal + "px) rotateY(" + position * 45 + "deg)";
    for (let i = center - 2; i <= center + 2; i++) {
      const { wall, img } = walls[((i % 5) + 5) % 5];
      const id = ids[wrap(i)],
        photo = photos[id];
      wall.style.width = radius * 0.829 + "px";
      wall.style.transform =
        "translate(-50%,-50%) rotateY(" +
        -i * 45 +
        "deg) translateZ(" +
        -radius +
        "px)";
      if (wall.dataset.id !== String(id)) {
        wall.dataset.id = String(id);
        img.src = photo.src;
        img.alt = photo.alt;
      }
      wall.style.setProperty(
        "--focus",
        String(1 - Math.min(0.68, Math.abs(position - i) * 0.45)),
      );
    }
    if (active !== center || !room.querySelector("h2")!.textContent) {
      active = center;
      const p = photos[ids[wrap(center)]];
      room.querySelector("small")!.textContent =
        String(wrap(center) + 1).padStart(2, "0") +
        " / " +
        n +
        "    ·    " +
        p.series;
      room.querySelector("h2")!.textContent = p.title;
      room.querySelector("p")!.textContent = p.note;
      if (ids[wrap(center)] < builtins.length)
        window.dispatchEvent(
          new CustomEvent("stamp", {
            detail: ["photo", String(ids[wrap(center)])],
          }),
        );
      window.dispatchEvent(new Event("portfolio-tick"));
    }
  }
  function tick(now: number) {
    frame = 0;
    const delta = Math.min(56, now - last);
    last = now;
    position += (target - position) * (1 - Math.exp(-delta / 110));
    if (reduced || Math.abs(position - target) < 0.0005) position = target;
    paint();
    if (position !== target && !drag) frame = requestAnimationFrame(tick);
  }
  function to(value: number) {
    target = value;
    cancelAnimationFrame(frame);
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  prev.onclick = () => to(Math.round(target) - 1);
  next.onclick = () => to(Math.round(target) + 1);
  view.onclick = () =>
    open(ids[wrap(active)], walls[((active % 5) + 5) % 5].img);
  close.onclick = () => room.close();
  room.onkeydown = (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      e.stopPropagation();
      (e.key === "ArrowRight" ? next : prev).click();
    }
  };
  hall.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    hall.setPointerCapture(e.pointerId);
    drag = true;
    moved = false;
    cancelAnimationFrame(frame);
    base = position;
    start = previous = e.clientX;
    velocity = 0;
    stamp = e.timeStamp;
  };
  hall.onpointermove = (e) => {
    if (!drag || !hall.hasPointerCapture(e.pointerId)) return;
    const dx = e.clientX - start;
    if (Math.abs(dx) > 5) moved = true;
    velocity =
      0.55 * velocity +
      (0.45 * (previous - e.clientX)) / Math.max(8, e.timeStamp - stamp);
    previous = e.clientX;
    stamp = e.timeStamp;
    position = base - dx / Math.max(160, innerWidth * 0.48);
    paint();
  };
  hall.onlostpointercapture = (e) => {
    if (!drag) return;
    drag = false;
    to(
      Math.round(
        position +
          Math.max(
            -1.5,
            Math.min(1.5, e.timeStamp - stamp > 95 ? 0 : velocity * 0.55),
          ),
      ),
    );
  };
  hall.onclick = (e) => {
    if (moved) return;
    const x = e.clientX / innerWidth;
    (x < 0.22 ? prev : x > 0.78 ? next : view).click();
  };
  let wheel = 0;
  hall.onwheel = (e) => {
    if (e.ctrlKey) return;
    e.preventDefault();
    if (e.timeStamp - wheel < 360) return;
    if (Math.max(Math.abs(e.deltaY), Math.abs(e.deltaX)) < 3) return;
    wheel = e.timeStamp;
    to(
      target +
        Math.sign(
          Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY,
        ),
    );
  };
  function resize() {
    paint();
  }
  window.addEventListener("resize", resize);
  room.onclose = () => {
    if (location.hash === "#exhibition")
      history.replaceState(history.state, "", location.pathname);
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize);
    room.remove();
  };
  room.showModal();
  if (wing && !reduced)
    room.animate(
      [
        { opacity: 0.25, transform: "scale(.95)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 420, easing: "cubic-bezier(.18,.8,.25,1)" },
    );
  paint();
}

export function wallpaper(image: HTMLImageElement) {
  const d = document.createElement("dialog");
  d.className = "cropper";
  d.ariaLabel = "Wallpaper crop";
  d.innerHTML =
    '<form method="dialog"><button>Close ×</button></form><canvas></canvas><label>Crop position <input type="range" min="0" max="100" value="50"></label><a download="astrospectrum.jpg">Save wallpaper ↓</a>';
  document.body.append(d);
  d.onclose = () => d.remove();
  const canvas = d.querySelector("canvas")!,
    slider = d.querySelector("input")!,
    a = d.querySelector("a")!;
  const scale = Math.min(
    devicePixelRatio,
    3840 / Math.max(screen.width, screen.height),
  );
  canvas.width = Math.round(screen.width * scale);
  canvas.height = Math.round(screen.height * scale);
  const ctx = canvas.getContext("2d")!;
  function draw() {
    const factor = Math.max(
      canvas.width / image.naturalWidth,
      canvas.height / image.naturalHeight,
    );
    const w = canvas.width / factor,
      h = canvas.height / factor,
      p = Number(slider.value) / 100;
    ctx.drawImage(
      image,
      (image.naturalWidth - w) * p,
      (image.naturalHeight - h) * p,
      w,
      h,
      0,
      0,
      canvas.width,
      canvas.height,
    );
  }
  slider.oninput = draw;
  a.onclick = () => (a.href = canvas.toDataURL("image/jpeg", 0.94));
  image
    .decode()
    .then(draw)
    .catch(() => (a.textContent = "Photo unavailable"));
  d.showModal();
}
export function morph(
  img: HTMLImageElement,
  origin: HTMLImageElement,
  reverse = false,
) {
  if (reduced || !origin.isConnected) return;
  const r = origin.getBoundingClientRect(),
    dest = img.getBoundingClientRect();
  if (!r.width || !dest.width || r.bottom < 0 || r.top > innerHeight) return;
  const ratio = img.naturalWidth / img.naturalHeight || r.width / r.height;
  const width = Math.min(dest.width, dest.height * ratio),
    height = width / ratio;
  const from = {
    transform:
      "translate(" +
      (r.left + r.width / 2 - dest.left - dest.width / 2) +
      "px," +
      (r.top + r.height / 2 - dest.top - dest.height / 2) +
      "px) scale(" +
      r.width / width +
      "," +
      r.height / height +
      ")",
  };
  return img.animate([from, { transform: "none" }], {
    duration: reverse ? 330 : 530,
    direction: reverse ? "reverse" : "normal",
    easing: reverse
      ? "cubic-bezier(.7,0,.78,.35)"
      : "cubic-bezier(.18,.84,.18,1)",
  });
}
