import { limited } from "./preferences";
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const tau = Math.PI * 2;
const ember = "#ff5c21",
  ink = "#0c0b0a",
  paper = "#fff1d8";

export function passages(note: (frequency: number) => void) {
  // Browsers without cross-document snapshots can still play the reveal half.
  const fallback =
    !("onpagereveal" in window) &&
    window === top &&
    document.referrer.startsWith(location.origin + "/") &&
    (
      performance.getEntriesByType(
        "navigation",
      )[0] as PerformanceNavigationTiming
    )?.type === "navigate" &&
    !document.documentElement.classList.contains("lite") &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (fallback) {
    const layer = document.createElement("canvas");
    layer.id = "passage";
    layer.setAttribute("aria-hidden", "true");
    layer.dataset.start = String(performance.now());
    document.body.append(layer);
    setTimeout(() => layer.remove(), 460);
  }
  function begin() {
    const canvas = document.querySelector<HTMLCanvasElement>(
      "#passage[data-start]",
    );
    if (!canvas || canvas.dataset.playing) return;
    canvas.dataset.playing = "true";
    const duration =
      parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue(
          "--passage-time",
        ),
      ) || 760;
    const start = Number(canvas.dataset.start);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = innerWidth,
      h = innerHeight;
    const density = Math.min(
      1.5,
      devicePixelRatio,
      Math.sqrt((limited ? 420000 : 1200000) / (w * h)),
    );
    canvas.width = Math.round(w * density);
    canvas.height = Math.round(h * density);
    ctx.scale(density, density);
    const route = location.pathname.split("/")[1].replace("index.html", "");
    const pitches: Record<string, number> = {
      lab: 659,
      art: 440,
      shelf: 220,
      os: 880,
      projects: 554,
      "": 330,
    };
    note(pitches[route] ?? 494);
    const paint = scene(ctx, w, h, route);
    function tick() {
      if (!canvas?.isConnected) return;
      const t = clamp(
        (performance.now() - start) / duration + (fallback ? 0.45 : 0),
      );
      paint(canvas.dataset.back ? 1-t : t);
      if (t < 1) requestAnimationFrame(tick);
      else if (fallback) canvas.remove();
    }
    tick();
  }
  addEventListener("passage-ready", begin);
  begin();
}

function scene(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  route: string,
) {
  const x = w / 2,
    y = h / 2,
    unit = Math.min(w, h),
    reach = Math.hypot(x, y);
  const circle = (a: number, b: number, r: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(a, b, r, 0, tau);
    c.fill();
  };
  const rect = (
    a: number,
    b: number,
    width: number,
    height: number,
    color: string | CanvasGradient,
  ) => {
    c.fillStyle = color;
    c.fillRect(a, b, width, height);
  };
  // Fixed samples keep particles, mountain contours and brush hairs stable between frames.
  const noise = (i: number) => {
    const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const ramp = (t: number, delay = 0) =>
    ease((t - delay) / 0.26) * (1 - ease((t - 0.46 - delay) / 0.34));
  const logo = [
    new Path2D("M14 1h30l-7 10H7Z"),
    new Path2D("M7 14h21l7 10H14Z"),
    new Path2D("M7 27h30l-7 10H0Z"),
  ];
  function mark(t: number, p: number, color = ember) {
    c.save();
    c.translate(x, y);
    c.scale(unit / 350, unit / 350);
    c.translate(-22, -19);
    c.fillStyle = color;
    logo.forEach((piece, i) => {
      const k = ramp(t, 0.09 + i * 0.035);
      c.save();
      c.globalAlpha = p * k;
      c.translate((1 - k) * (i === 1 ? -48 : 48), 0);
      c.fill(piece);
      c.restore();
    });
    c.restore();
  }

  function blueprint(t: number, p: number) {
    const size = Math.max(48, Math.ceil(Math.max(w, h) / 15));
    for (let a = 0; a < w; a += size)
      for (let b = 0; b < h; b += size) {
        const k = ramp(t, (a / w + b / h) * 0.09);
        if (!k) continue;
        rect(a, b, size + 1, size * k + 1, "#131617");
        rect(a, b, size, 1, "#303537");
        rect(a, b, 1, size * k, "#303537");
        rect(a, b + size * k - 2, size, 2, k < 0.98 ? ember : "#303537");
        rect(a - 3, b, 7, 1, "#959990");
        rect(a, b - 3, 1, 7, "#959990");
      }
    mark(t, p);
  }

  function lab(t: number, p: number) {
    circle(x, y, reach * p * p, ink);
    const radius = unit * 0.13;
    const halo = c.createRadialGradient(x, y, 0, x, y, unit * 0.43);
    halo.addColorStop(0, "#ffaf43");
    halo.addColorStop(0.3, "#f6530e66");
    halo.addColorStop(1, "#ff490000");
    c.globalAlpha = p;
    rect(0, 0, w, h, halo);
    c.translate(x, y);
    c.rotate(-0.35);
    const count = Math.min(1400, Math.round((w * h) / 590) + 400);
    for (let i = 0; i < count; i++) {
      const z = noise(i);
      const f = ramp(t, z * 0.17);
      const r =
        radius * (1 + noise(i + 2000) ** 3 * 1.6) + (1 - f) * reach * 1.6;
      const angle = i * 2.4 + t * (1 + 3 * z);
      const a = r * Math.cos(angle),
        b = r * Math.sin(angle) * (0.21 + 0.26 * noise(i + 3000));
      if (b < 0 && Math.hypot(a, b) < radius * 0.84) continue;
      c.fillStyle = z > 0.72 ? paper : z > 0.38 ? ember : "#ffae40";
      c.fillRect(a, b, 1 + z * 2 + (1 - f) * 5, 1 + z);
    }
    c.globalAlpha = p * p;
    c.beginPath();
    c.arc(0, 0, radius * 0.84, Math.PI, tau);
    c.strokeStyle = paper;
    c.lineWidth = 1.5;
    c.stroke();
  }

  function film(t: number, p: number) {
    const bar = y * p + 1;
    rect(0, 0, w, bar, ink);
    rect(0, h - bar, w, bar, ink);
    const pitch = Math.max(21, unit * 0.05);
    c.globalAlpha = p;
    for (const sign of [-1, 1]) {
      const edge = y + sign * (y * (1 - p) + unit * 0.115);
      rect(0, edge, w, 1, "#80674f");
      for (let i = -2; i < w / pitch + 2; i++)
        rect(
          (i + sign * t * 2) * pitch,
          edge + sign * pitch * 0.6 - 3,
          pitch * 0.53,
          6,
          "#cdbba2",
        );
    }
    c.globalAlpha = p ** 4;
    const size = unit * 0.082;
    circle(x, y, size, "#28231f");
    c.beginPath();
    c.moveTo(x, y);
    c.arc(x, y, size, -Math.PI / 2, t * tau - Math.PI / 2);
    c.fillStyle = ember;
    c.fill();
    rect(0, y, w, 1, "#ffecd875");
    rect(x, y - unit * 0.115, 1, unit * 0.23, "#ffecd875");
    c.beginPath();
    c.arc(x, y, size + 4, 0, tau);
    c.strokeStyle = paper;
    c.lineWidth = 1;
    c.stroke();
    c.fillStyle = paper;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "600 " + size * 1.36 + "px sans-serif";
    c.fillText(
      String(3 - Math.min(2, Math.floor(t * 3.45))),
      x,
      y + size * 0.06,
    );
  }

  function paint(t: number) {
    const palette = [
      "#182f55",
      "#25528b",
      "#317abb",
      "#efad30",
      "#f8d580",
      "#faf1ce",
      "#34659b",
      "#163552",
    ];
    const breadth = h * 0.214;
    for (let i = 0; i < 8; i++) {
      const delay = i * 0.022;
      const lead = ease((t - delay) / 0.27);
      const tail = ease((t - 0.45 - delay) / 0.38);
      const a = (w + 160) * tail - 80,
        b = (w + 160) * lead - 80;
      if (b <= a) continue;
      c.save();
      if (i % 2) {
        c.translate(w, 0);
        c.scale(-1, 1);
      }
      c.transform(1, (-0.07 * h) / w, 0, 1, 0, (i * 0.135 - 0.035) * h);
      rect(a, 0, b - a, breadth, palette[i]);
      for (let j = 0; j < 80; j++) {
        const v = noise(i * 80 + j),
          u = noise(j + 214);
        const start = a - v * 54,
          end = b + u * 54;
        const pos = breadth * (j / 80);
        rect(start, pos, end - start, breadth / 65, palette[i]);
        rect(
          start,
          pos,
          end - start,
          1 + v * 1.6,
          u > 0.5 ? "#fff4bc25" : "#0819511f",
        );
      }
      c.restore();
    }
  }

  function terminal(t: number, p: number) {
    const gap = y * (1 - ease(t / 0.35) + ease((t - 0.54) / 0.46));
    rect(0, 0, w, y - gap, "#080a10");
    rect(0, y + gap, w, y - gap, "#080a10");
    c.globalAlpha = p;
    for (let i = 0; i < h; i += 5) rect(0, i, w, 1, "#8cdfff18");
    const length =
      x * (1 - 0.97 * ease((t - 0.28) / 0.15) + 0.97 * ease((t - 0.45) / 0.13));
    for (const sign of [-1, 1]) {
      const pos = y + gap * sign;
      rect(x - length, pos - 6, length * 2, 12, "#51aeff23");
      rect(x - length, pos - 1, length * 2, 2, "#dcfaff");
    }
  }

  function dawn(t: number, p: number) {
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#372f35");
    sky.addColorStop(0.55, "#ff9153");
    sky.addColorStop(1, paper);
    c.globalAlpha = p * p;
    rect(0, 0, w, h, sky);
    circle(x, h * (0.58 - 0.36 * t), unit * 0.076, paper);
    c.globalAlpha = p;
    for (let i = 0; i < 5; i++) {
      const rise = ramp(t, 0.145 - i * 0.035);
      const base = h * (1.2 - (0.79 - i * 0.1) * rise);
      c.beginPath();
      c.moveTo(0, h);
      for (let j = 0; j <= 180; j++) {
        const u = j / 180,
          q = u + i * 12 + t * 0.07;
        const ridge =
          0.072 * Math.sin(q * 7) +
          0.031 * Math.sin(q * 17) +
          0.01 * Math.cos(q * 57) +
          noise(j + i * 180) * 0.009;
        c.lineTo(u * w, base + h * ridge);
      }
      c.lineTo(w, h);
      c.closePath();
      c.fillStyle = ["#ac5b43", "#753f36", "#502f2a", "#291d1d", ink][i];
      c.fill();
    }
  }
  function aperture(t: number, p: number) {
    c.translate(x, y);
    c.rotate(t * 1.1);
    for (let i = 0; i < 8; i++) {
      c.rotate(tau / 8);
      const r = (1 - p) * reach;
      c.fillStyle = i % 2 ? "#17171a" : "#202023";
      c.beginPath();
      c.moveTo(r, 0);
      c.lineTo(r + reach * 2, 0);
      c.lineTo(r + reach * 2, reach * 2);
      c.lineTo(r, r * 0.99 + 2);
      c.closePath();
      c.fill();
      rect(r, 0, reach * 1.4, 1, "#ffffff4a");
    }
    c.rotate(-t * 1.1);
    c.translate(-x, -y);
    mark(t, p ** 5);
  }

  function pages(t: number, p: number) {
    const colors = [ink, ember, "#e6dccc", paper];
    for (let i = 0; i < 4; i++) {
      const k = ramp(t, 0.05 * i);
      const left = (w + h * 0.13) * (1 - k);
      c.save();
      c.transform(1, 0, -0.13, 1, 0, 0);
      rect(left, 0, w + 0.14 * h, h, colors[i]);
      c.restore();
    }
    mark(t, p ** 4, ink);
  }
  // Concentric sweeps for the map, clock and credentials seal.
  function dial(t: number, p: number) {
    const clock = route === "now",
      seal = route === "credentials";
    const r = unit * 0.15;
    circle(x, y, reach * p, seal ? paper : ink);
    c.translate(x, y);
    c.globalAlpha = p * p;
    c.strokeStyle = seal ? "#957349" : clock ? paper : "#65d6ae";
    c.lineWidth = 1.5;
    for (let i = 1; i <= 3; i++) {
      c.beginPath();
      c.arc(0, 0, r * (seal ? 0.7 + i * 0.1 : i / 3), 0, tau);
      c.stroke();
    }
    if (seal) {
      for (let i = 0; i < 36; i++) {
        c.rotate(tau / 36);
        rect(-1, r * 1.1, 2, r * 0.09, "#957349");
      }
      c.translate(-x, -y);
      mark(t, p, ink);
    } else if (clock) {
      for (let i = 0; i < 60; i++) {
        c.rotate(tau / 60);
        rect(-1, r, 2, r * (i % 5 ? 0.045 : 0.14), paper);
      }
      rect(-2, -r * 0.6, 4, r * 0.6, paper);
      c.rotate(tau * t);
      rect(-1, 0, 2, r, ember);
    } else {
      c.rotate(t * tau);
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, r, -1, 0);
      c.fillStyle = "#65d6ae44";
      c.fill();
      rect(0, 0, r, 2, "#65d6ae");
      circle(r * 0.6, -r * 0.2, 4, paper);
    }
  }

  function bars(t: number, p: number) {
    const archive = route === "archive",
      n = archive ? 9 : 36;
    const width = w / n;
    for (let i = 0; i < n; i++) {
      const k = ramp(t, archive ? i * 0.02 : noise(i) * 0.17);
      const length = h * k;
      rect(i * width, archive ? 0 : h - length, width + 1, length, ink);
      if (archive) {
        rect(i * width, length - h, 1, h, "#ffffff40");
        rect(i * width + width * 0.3, length - h * 0.24, width * 0.4, 3, ember);
      } else {
        const v = (0.05 + 0.24 * noise(i + 14)) * h * p * p;
        rect(i * width, y - v, width * 0.77, v * 2, i % 4 ? paper : ember);
      }
    }
  }

  function correspondence(t: number, p: number) {
    if (route === "contact") {
      for (const sign of [-1, 1]) {
        c.fillStyle = sign === 1 ? paper : "#e07a49";
        c.beginPath();
        const start = y + sign * y;
        c.moveTo(0, start);
        c.lineTo(w, start);
        c.lineTo(w, start - sign * y * p);
        c.lineTo(x, start - sign * h * 0.78 * p);
        c.lineTo(0, start - sign * y * p);
        c.fill();
      }
      mark(t, p ** 3, ink);
    } else {
      pages(t, p);
      c.globalAlpha = p ** 3;
      c.strokeStyle = ember;
      c.lineWidth = 2;
      c.beginPath();
      for (let i = 0; i < 120 * ease((t - 0.18) / 0.38); i++) {
        const u = i / 120;
        c.lineTo(
          x + (u - 0.5) * unit * 0.45,
          y + unit * (0.135 + Math.sin(u * 28) * 0.025 * Math.sin(u * 3)),
        );
      }
      c.stroke();
    }
  }
  const scenes: Record<string, (t: number, p: number) => void> = {
    lab,
    shelf: film,
    art: paint,
    os: terminal,
    projects: blueprint,
    "": dawn,
    photography: aperture,
    map: dial,
    now: dial,
    credentials: dial,
    stats: bars,
    archive: bars,
    guestbook: correspondence,
    contact: correspondence,
    uses: (t, p) => {
      terminal(t, p);
      mark(t, p ** 4, paper);
    },
    journal: pages,
  };
  const horizon = c.createLinearGradient(0, y, w, y);
  horizon.addColorStop(0, "#ff602800");
  horizon.addColorStop(.5, "#ffce8c");
  horizon.addColorStop(1, "#ff602800");
  const draw = Object.hasOwn(scenes, route) ? scenes[route] : pages;
  return (t: number) => {
    c.clearRect(0, 0, w, h);
    c.save();
    draw(t, ease(t / 0.43) * (1 - ease((t - 0.46) / 0.54)));
    c.restore();
    // A brief setting sun links the route-specific scenes. Reverse navigation
    // plays the same exposure in reverse. No shadow blur or extra canvas.
    const light = ease((t - .19) / .24) * (1 - ease((t - .49) / .31));
    if (light > 0) {
      c.save();
      c.globalAlpha = light;
      const radius = unit * .076;
      const sunY = y + (t - .45) * radius * 4;
      const reach = x * light;
      rect(x - reach, y, reach * 2, 1.5, horizon);
      c.beginPath();
      c.rect(x - radius, 0, 2 * radius, y);
      c.clip();
      circle(x, sunY, radius, ember);
      c.restore();
    }
  };
}
