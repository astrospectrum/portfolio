import { campPhotos } from "../photos";
import { effect, secrets, type Sound } from "./archive";
const tau = 2 * Math.PI;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
function ease(v: number) {
  v = clamp(v);
  return v * v * (3 - 2 * v);
}
type Brush = CanvasRenderingContext2D;
function orb(
  c: Brush,
  x: number,
  y: number,
  r: number,
  color: string | CanvasGradient,
) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fillStyle = color;
  c.fill();
}
function glow(c: Brush, r: number, colors: string[]) {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s));
  orb(c, 0, 0, r, g);
}
function ambience(ctx: AudioContext, signal: AbortSignal) {
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    gain = ctx.createGain();
  source.buffer = noise;
  source.loop = true;
  filter.type = "lowpass";
  filter.frequency.value = 1650;
  const now = ctx.currentTime;
  gain.gain
    .setValueAtTime(0, now)
    .linearRampToValueAtTime(0.085, now + 1.6)
    .linearRampToValueAtTime(0.06, now + 12)
    .linearRampToValueAtTime(0, now + 15);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
  signal.addEventListener(
    "abort",
    () => {
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.035);
      source.stop(ctx.currentTime + 0.18);
    },
    { once: true },
  );
}
export function scene(
  name: string,
  box: HTMLDialogElement,
  c: Brush,
  calm: boolean,
  signal: AbortSignal,
  stop: () => void,
  sound: Sound,
  tone: (n: number) => void,
) {
  const duration = (
    {
      blackhole: 8.4,
      rain: 15,
      eclipse: 9,
      rewind: 4.6,
      "404": 5.2,
      afterglow: 10,
    } as Record<string, number>
  )[name];
  const canvas = c.canvas;
  box.ariaLabel = secrets[name]?.[0] || "Afterglow · All secrets found";
  const dust = Array.from({ length: 850 }, () => [
    Math.random(),
    Math.random(),
    Math.random(),
    Math.random(),
  ]);
  let frame = 0,
    timer = 0;
  const animations: Animation[] = [];
  signal.addEventListener("abort", () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    effect.bend = effect.rewind = 0;
    animations.forEach((a) => a.cancel());
  });
  if (name === "rain") {
    const ctx = sound();
    if (ctx) ambience(ctx, signal);
  } else tone(name === "blackhole" ? 82 : 220);
  if (!calm && ["blackhole", "rewind", "404"].includes(name)) {
    const nodes = document.querySelectorAll<HTMLElement>(
      "#home h1 span,#home .intro p,#home .hero-links,#home .rail,body > header,body > main:not(:has(#home))",
    );
    const bounds = Array.from(nodes, (n) => n.getBoundingClientRect());
    nodes.forEach((node, i) => {
      const rect = bounds[i];
      const dx = innerWidth / 2 - rect.left - rect.width / 2,
        dy = innerHeight / 2 - rect.top - rect.height / 2;
      const rest = {
        translate: "0px 0px",
        scale: "1",
        rotate: "0deg",
        opacity: 1,
      };
      const collapse = {
        translate: dx + "px " + dy + "px",
        scale: ".015",
        rotate: "-68deg",
        opacity: 0,
      };
      const keys =
        name === "blackhole"
          ? [
              rest,
              { ...rest, offset: 0.04 + i * 0.018 },
              {
                translate:
                  dx * 0.36 +
                  dy * 0.27 +
                  "px " +
                  (dy * 0.36 - dx * 0.27) +
                  "px",
                scale: ".86",
                rotate: "-12deg",
                offset: 0.29 + i * 0.012,
              },
              { ...collapse, offset: 0.45 + i * 0.012 },
              { ...collapse, offset: 0.7 },
              rest,
            ]
          : name === "rewind"
            ? [
                rest,
                { translate: "0 10vh", opacity: 0.1, offset: 0.38 },
                { translate: "0 -7vh", opacity: 0, offset: 0.46 },
                rest,
              ]
            : [
                rest,
                { translate: "-2vw 0", opacity: 0.4, offset: 0.12 },
                { scale: "1 .002", opacity: 0, offset: 0.28 },
                { scale: "1 .002", opacity: 0, offset: 0.72 },
                rest,
              ];
      animations.push(
        node.animate(
          keys.map((k) => ({ ...k, easing: "cubic-bezier(.32,0,.19,1)" })),
          { duration: duration * 1000 },
        ),
      );
    });
  }
  function draw(now: number) {
    const t = calm ? duration * 0.52 : Math.max(0, (now - start) / 1000);
    if (t >= duration) return stop();
    const w = innerWidth,
      h = innerHeight,
      size = Math.min(w, h);
    const d = Math.min(devicePixelRatio, 1.65, Math.sqrt(2250000 / (w * h)));
    if (
      canvas.width !== Math.round(w * d) ||
      canvas.height !== Math.round(h * d)
    ) {
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
    }
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, w, h);
    const fade = ease(t / 0.65) * ease((duration - t) / 0.95);
    canvas.style.opacity = String(fade);
    c.save();
    function shade(color: string) {
      c.fillStyle = color;
      c.fillRect(0, 0, w, h);
    }
    function title(text: string, y: number, px: number) {
      c.font = "500 " + px + "px 'IBM Plex Mono',monospace";
      c.fillStyle = "#fff6dc";
      c.textAlign = "center";
      c.fillText(text, w / 2, y);
    }
    if (name === "blackhole") {
      const pull = ease(t / 4.1) * ease((duration - t) / 2.85);
      effect.bend = calm ? 0 : pull;
      shade("rgba(4,4,12," + (0.12 + 0.84 * pull) + ")");
      c.translate(w / 2, h / 2);
      const r = size * (0.014 + 0.145 * pull) * fade;
      c.rotate(-0.24 + 0.056 * Math.sin(t * 0.85));
      glow(c, r * 4.5, ["#fd752288", "#b144243a", "#64210500"]);
      c.globalCompositeOperation = "lighter";
      // Differential rotation accelerates the dust closest to the photon ring.
      for (const [a, b, z, v] of dust) {
        const phase = (b + 10 - t * (0.05 + 0.08 * z)) % 1;
        const radius = r + phase * phase * Math.hypot(w, h) * 0.65;
        const angle =
          a * tau + t * 0.07 + (pull * 2.1) / (0.28 + phase * phase * 5);
        c.strokeStyle = v > 0.48 ? "#ffad67" : "#c6deff";
        c.globalAlpha = (0.17 + 0.65 * v) * ease((1 - phase) * 6);
        c.beginPath();
        c.arc(
          0,
          0,
          radius,
          angle,
          angle + (0.8 + z) / radius + 0.038 * pull * (1 - phase) ** 6,
        );
        c.stroke();
      }
      c.globalAlpha = 1;
      // Far half of the disk is lensed up over the silhouette.
      for (let i = 0; i < 86; i++) {
        const q = i / 86;
        c.globalAlpha =
          (1 - q) ** 2 * (0.11 + 0.075 * Math.sin(i * 1.8 + t * 2));
        c.strokeStyle = i % 4 ? "#ff6715" : "#ffd6a4";
        c.lineWidth = r * (i % 3 ? 0.014 : 0.06);
        c.beginPath();
        c.ellipse(
          0,
          0,
          r * (1.05 + q * 1.28),
          r * (1.02 + q * 0.54),
          0,
          Math.PI,
          tau,
        );
        c.stroke();
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = "source-over";
      orb(c, 0, 0, r, "#010106");
      c.strokeStyle = "#fff1ca";
      c.lineWidth = Math.max(0.8, r * 0.012);
      c.stroke();
      c.globalCompositeOperation = "lighter";
      // Occlude the rear half of the disk behind the event horizon.
      c.beginPath();
      c.rect(-w - h, -w - h, 2 * (w + h), 2 * (w + h));
      c.moveTo(-r, 0);
      c.arc(0, 0, r, Math.PI, tau);
      c.closePath();
      c.clip("evenodd");
      c.scale(1, 0.156);
      for (let i = 0; i < 115; i++) {
        const q = i / 115;
        c.globalAlpha = (1 - q) ** 2 * 0.64;
        c.lineWidth = r * (i % 4 ? 0.023 : 0.088);
        c.strokeStyle = i % 5 ? "#ff6617" : "#ffe2af";
        const a = t * (1.7 - q) + i * 4.72;
        c.beginPath();
        c.arc(0, 0, r * (1.09 + q * 2.96), a, a + 3.8);
        c.stroke();
      }
      c.globalAlpha = 1;
      c.translate(-r * 1.23, 0);
      glow(c, r * 0.87, ["#ffbf92cf", "#ff590049", "#ff650000"]);
    } else if (name === "eclipse") {
      const total = ease(t / 4) * ease((duration - t) / 4);
      shade("rgba(8,12,31," + (0.14 + 0.78 * total) + ")");
      c.translate(w * 0.54, h * 0.39);
      const r = size * 0.13;
      glow(c, r * 3.6, ["#fff8e9", "#ffb95650", "#e48d2b12", "#ffbb6600"]);
      for (const [a, b, z] of dust) {
        c.rotate(a * tau);
        c.fillStyle = "#fffacb22";
        c.fillRect(r, 0, r * b * b * 0.86, z * 1.5);
      }
      c.setTransform(d, 0, 0, d, w * 0.54 * d, h * 0.39 * d);
      orb(c, 0, 0, r, "#fff9dd");
      orb(
        c,
        Math.sign(4.5 - t) * (1 - total) * r * 3.4,
        0,
        r * 0.98,
        "#070a16",
      );
    } else if (name === "rain") {
      shade("#0d1c334d");
      const density = calm ? 1 : ease(t / 5);
      for (const [a, b, z, v] of dust) {
        const y = ((b + t * (0.32 + z) * 0.8) % 1) * h,
          x = a * w;
        c.fillStyle = "#cae4ff35";
        c.fillRect(x, y, 0.65, z * 18);
        if (v > 0.28 * density) continue;
        const py = ((b + t * 0.008 * (1 + Math.sin(t + b * 38)) * z) % 1) * h;
        c.save();
        c.translate(x, py);
        c.scale(1, 1 + z * 0.68);
        const r = 1 + z ** 3 * 5;
        const g = c.createLinearGradient(0, -r, 0, r);
        g.addColorStop(0, "#08122488");
        g.addColorStop(0.55, "#809cbe22");
        g.addColorStop(1, "#e0f2ffac");
        orb(c, 0, 0, r, g);
        orb(c, -r * 0.32, -r * 0.42, r * 0.19, "#fff9");
        c.restore();
      }
    } else if (name === "rewind" || name === "404") {
      const lost = name === "404";
      effect.rewind = lost || calm ? 0 : t * ease((duration - t) / 1.55);
      shade(
        lost
          ? "rgba(8,10,14," +
              (0.3 + 0.69 * ease(t / 1.1) * ease((duration - t) / 1.2)) +
              ")"
          : "#1922394d",
      );
      c.fillStyle = "#0003";
      for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1);
      for (const [a, b, z] of dust) {
        c.fillStyle = z > 0.6 ? "#74fffe38" : "#ff855733";
        c.fillRect(a * w, ((b + t * 0.23) % 1) * h, z ** 9 * 110, 1);
      }
      if (lost) {
        title("404", h * 0.53, size * 0.21);
        title(t < 2.8 ? "SIGNAL LOST" : "RESTORING SIGNAL", h * 0.61, 13);
        c.fillRect(w * 0.35, h * 0.66, w * 0.3 * ease(t / 4.3), 2);
      } else title("◀◀ REW   00:00:0" + Math.ceil(duration - t), h * 0.85, 15);
    } else {
      shade("#03071ff0");
      for (const [a, b, z] of dust) {
        const p = a * tau + t * 0.08,
          r = size * (0.13 + 0.32 * b + 0.043 * Math.cos(p * 7 + t));
        orb(
          c,
          w / 2 + Math.cos(p) * r,
          h * 0.46 + Math.sin(p) * r * 0.6,
          z * 1.6,
          z > 0.7 ? "#ffd7a6" : "#9dceff90",
        );
      }
      title("AFTERGLOW", h * 0.47, Math.min(30, size * 0.06));
      title(
        "Thanks for finding every last light.",
        h * 0.83,
        Math.min(15, w / 26),
      );
    }
    c.restore();
    if (!calm) frame = requestAnimationFrame(draw);
  }
  const start = performance.now();
  draw(start);
  if (calm) timer = window.setTimeout(stop, 4500);
}
export function prints(
  box: HTMLDialogElement,
  close: HTMLButtonElement,
  calm: boolean,
  signal: AbortSignal,
  stop: () => void,
) {
  box.ariaLabel = "Instant photographs · Drag or use arrow keys to move";
  box.addEventListener("close", stop, { signal });
  box.onclick = (e) => {
    if (e.target === box) stop();
  };
  let depth = 1;
  campPhotos.forEach((photo, i) => {
    const card = document.createElement("button");
    card.className = "instant";
    const img = new Image();
    img.src = photo.src;
    img.alt = photo.alt;
    card.append(img, photo.title);
    box.append(card);
    let x = 0,
      y = 0;
    function move(nx: number, ny: number) {
      x = Math.max(0, Math.min(innerWidth - card.offsetWidth, nx));
      y = Math.max(0, Math.min(innerHeight - card.offsetHeight, ny));
      card.style.translate = x + "px " + y + "px";
    }
    const place = () =>
      move(
        (innerWidth - card.offsetWidth) * [0.08, 0.85, 0.13, 0.84, 0.51][i],
        (innerHeight - card.offsetHeight) * [0.1, 0.08, 0.88, 0.89, 0.47][i],
      );
    card.style.rotate = [-12, 8, 6, -9, 3][i] + "deg";
    window.addEventListener("resize", place, { signal });
    card.onpointerdown = (e) => {
      card.setPointerCapture(e.pointerId);
      card.style.zIndex = String(++depth);
      const dx = e.clientX - x,
        dy = e.clientY - y;
      card.onpointermove = (p) => {
        if (card.hasPointerCapture(p.pointerId))
          move(p.clientX - dx, p.clientY - dy);
      };
    };
    card.onkeydown = (e) => {
      if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        card.style.zIndex = String(++depth);
        move(
          x +
            20 *
              (Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft")),
          y +
            20 * (Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp")),
        );
      }
    };
    card.onfocus = () => (card.style.zIndex = String(++depth));
    box.addEventListener("position", place, { once: true });
    if (!calm)
      card.animate(
        [
          { transform: "translateY(-110vh) rotate(-32deg)" },
          { transform: "translateY(2vh) rotate(3deg)", offset: 0.78 },
          { transform: "none" },
        ],
        {
          duration: 940,
          delay: i * 115,
          easing: "cubic-bezier(.3,.1,.22,1)",
          fill: "backwards",
        },
      );
  });
  box.append(close);
  document.body.append(box);
  box.showModal();
  close.focus();
  box.dispatchEvent(new Event("position"));
}
