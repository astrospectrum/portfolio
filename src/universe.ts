import { reduced } from "./preferences";
import "./universe.css";
type Note = {
  id: string;
  name: string;
  message: string;
  date: string;
  reply?: string;
};
export function universe(notes: Note[], entries: Element) {
  if (document.querySelector(".visitor-sky")) return;
  const sky = document.createElement("section");
  sky.className = "visitor-sky";
  sky.ariaLabel = "Guestbook universe";
  sky.innerHTML = `<div class="star-tools"><input type="search" aria-label="Find a star by name" placeholder="Find a star by name"><button>Find</button><button aria-label="Zoom out">−</button><button aria-label="Zoom in">+</button><button>Fit</button></div>
 <div class="stars-pan"><div class="stars-map"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg></div></div><article aria-live="polite"><strong></strong><p></p><small></small></article>`;
  entries.before(sky);
  const input = sky.querySelector("input")!,
    pan = sky.querySelector<HTMLElement>(".stars-pan")!,
    map = sky.querySelector<HTMLElement>(".stars-map")!,
    svg = sky.querySelector("svg")!;
  const [find, out, zoom, fit] = sky.querySelectorAll("button");
  let scale = 1,
    x = 0,
    y = 0,
    drag = false,
    dx = 0,
    dy = 0,
    startX = 0,
    startY = 0,
    pos = -1;
  function paint() {
    x = Math.max(-50 * scale, Math.min(50 * scale, x));
    y = Math.max(-50 * scale, Math.min(50 * scale, y));
    map.style.transform =
      "translate(" + x + "%," + y + "%) scale(" + scale + ")";
    map.style.setProperty("--inverse", String(1 / scale));
  }
  const points = notes.map((note, i) => {
    const t = notes.length - i - 1;
    const r = 44 * Math.sqrt((t + 0.5) / notes.length),
      a = t * 2.39996;
    const u = 50 + Math.cos(a) * r,
      v = 50 + Math.sin(a) * r;
    const star = document.createElement("button");
    star.title = note.name;
    star.ariaLabel = "Read " + note.name + "’s note";
    star.style.left = u + "%";
    star.style.top = v + "%";
    star.className = "visitor-star";
    if (note.reply) star.append(document.createElement("i"));
    if (Date.now() - Date.parse(note.date) < 86400000)
      star.classList.add("new-star");
    star.onclick = (e) => {
      if (!drag || !e.detail) read(i, false);
    };
    star.onfocus = () => {
      if (star.matches(":focus-visible")) read(i, true);
    };
    map.append(star);
    return { u, v, star };
  });
  for (let i = 0; i < points.length - 1; i++) {
    const p = points[i];
    let closest = points[i + 1],
      d = Infinity;
    for (const q of points.slice(i + 1, i + 18)) {
      const dist = Math.hypot(q.u - p.u, q.v - p.v);
      if (dist < d) {
        d = dist;
        closest = q;
      }
    }
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    for (const [k, value] of Object.entries({
      x1: p.u,
      y1: p.v,
      x2: closest.u,
      y2: closest.v,
    }))
      line.setAttribute(k, String(value));
    svg.append(line);
  }
  function read(i: number, center: boolean) {
    points[pos]?.star.removeAttribute("aria-current");
    pos = i;
    const note = notes[i],
      p = points[i];
    p.star.ariaCurrent = "true";
    sky.querySelector("strong")!.textContent =
      note.name + " · " + new Date(note.date).toLocaleDateString("en-GB");
    sky.querySelector("p")!.textContent = note.message;
    sky.querySelector("small")!.textContent = note.reply
      ? "Sardor · " + note.reply
      : "";
    if (center) {
      scale = Math.max(scale, 1.8);
      x = (50 - p.u) * scale;
      y = (50 - p.v) * scale;
      paint();
    }
  }
  find.onclick = () => {
    const text = input.value.trim().toLowerCase();
    for (let j = 1; j <= notes.length; j++) {
      const i = (pos + j) % notes.length;
      if (notes[i].name.toLowerCase().includes(text)) {
        read(i, true);
        return;
      }
    }
    sky.querySelector("strong")!.textContent =
      "No published note with that name.";
    sky.querySelector("p")!.textContent = "";
    sky.querySelector("small")!.textContent = "";
  };
  input.onkeydown = (e) => {
    if (e.key === "Enter") find.click();
  };
  fit.onclick = () => {
    scale = 1;
    x = y = 0;
    paint();
  };
  function change(f: number) {
    const n = Math.min(5, Math.max(0.8, scale * f));
    x *= n / scale;
    y *= n / scale;
    scale = n;
    paint();
  }
  out.onclick = () => change(0.75);
  zoom.onclick = () => change(1.4);
  pan.onpointerdown = (e) => {
    drag = false;
    dx = e.clientX;
    dy = e.clientY;
    startX = x;
    startY = y;
  };
  pan.onpointermove = (e) => {
    if (!e.buttons || !e.isPrimary) return;
    if (Math.hypot(e.clientX - dx, e.clientY - dy) < 5 && !drag) return;
    pan.setPointerCapture(e.pointerId);
    drag = true;
    x = startX + ((e.clientX - dx) / pan.clientWidth) * 100;
    y = startY + ((e.clientY - dy) / pan.clientHeight) * 100;
    paint();
  };
  if (!reduced)
    new IntersectionObserver(([e]) =>
      sky.classList.toggle("awake", e.isIntersecting),
    ).observe(sky);
  read(0, false);
}
