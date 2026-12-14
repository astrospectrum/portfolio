import { night, mix, smooth } from "./night";
import { appleRadius, visitor } from "./visitor";
type Brush = CanvasRenderingContext2D;
type Draw = (
  t: number,
  w: number,
  h: number,
  p: { x: number; y: number; stamp: number },
) => void;
type Tone = (hz: number) => void;
const { sin, cos, exp, pow, min, max, PI } = Math,
  tau = PI * 2;
const random = (n: number) => {
  const v = sin(n * 57.72 + 11.91) * 43821.743;
  return v - Math.floor(v);
};
function glow(
  c: Brush,
  x: number,
  y: number,
  r: number,
  inner: string,
  outer: string,
) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function makeFruit() {
  const fruit = document.createElement("canvas");
  fruit.width = fruit.height = 440;
  const c = fruit.getContext("2d")!;
  c.translate(220, 248);
  const body = new Path2D(
    "M1 -130 C45 -136 89 -169 142 -110 C201 -42 143 118 74 141 C43 154 13 130 -7 137 C-69 164 -108 120 -138 55 C-174 -20 -177 -99 -112 -137 C-70 -160 -32 -129 1 -130Z",
  );
  c.save();
  c.clip(body);
  const red = c.createRadialGradient(-68, -64, 8, -27, -36, 195);
  for (const [i, color] of [
    "#ff8f5f",
    "#f83222",
    "#ba0716",
    "#720617",
    "#220411",
    "#650619",
  ].entries())
    red.addColorStop(i / 5, color);
  c.fillStyle = red;
  c.fillRect(-200, -200, 400, 400);
  for (let i = 0; i < 360; i++) {
    const x = random(i) * 380 - 190;
    c.strokeStyle = i % 2 ? "#ffb4540c" : "#1d01120c";
    c.lineWidth = random(i + 441) * 5;
    c.beginPath();
    c.moveTo(x * 0.36, -166);
    c.bezierCurveTo(x * 1.3, -140, x * 1.2, 88, x * 0.56, 160);
    c.stroke();
  }
  for (let i = 0; i < 2900; i++) {
    const x = random(i + 73) * 350 - 175,
      y = random(i + 513) * 320 - 160;
    c.fillStyle = i % 3 ? "#ffcd7945" : "#520b1845";
    c.beginPath();
    c.ellipse(
      x,
      y,
      0.18 + random(i) * 0.96,
      0.25 + random(i) * 1.08,
      0,
      0,
      tau,
    );
    c.fill();
  }
  c.save();
  c.translate(-83, -62);
  c.rotate(0.63);
  c.scale(0.52, 1);
  glow(c, 0, 0, 50, "#ffefe4e8", "#ffdfcb00");
  glow(c, 50, -40, 17, "#fff9", "#fff0");
  c.restore();
  c.save();
  c.scale(1, 0.33);
  glow(c, 0, -346, 78, "#310512", "#60041100");
  c.restore();
  c.strokeStyle = "#ffa18c70";
  c.lineWidth = 6;
  c.stroke(body);
  c.restore();
  const stem = new Path2D(
    "M-4 -114 Q-10 -163 26 -193 L37 -187 Q3 -155 4 -114Z",
  );
  c.fillStyle = "#321618";
  c.fill(stem);
  c.strokeStyle = "#bb7d47";
  c.lineWidth = 2;
  c.stroke(stem);
  const green = c.createLinearGradient(18, -169, 95, -208);
  green.addColorStop(0, "#152009");
  green.addColorStop(0.6, "#607527");
  green.addColorStop(1, "#b8ae54");
  c.fillStyle = green;
  c.fill(
    new Path2D("M15 -161 C28 -210 70 -210 122 -201 C76 -189 64 -146 15 -161"),
  );
  c.strokeStyle = "#d6ce786b";
  c.stroke(new Path2D("M16 -161 Q53 -188 110 -200"));
  return fruit;
}
export function apple(c: Brush, tone: Tone, sprite: HTMLImageElement): Draw {
  const fruit = makeFruit();
  const collect = visitor(c, fruit, tone, sprite);
  const backdrop = night(c);
  let hit = -1;
  return (t, w, h) => {
    const scale = min(0.69, w / 1290, h / 1860);
    const r = appleRadius * scale,
      ground = h - 103 * scale,
      floor = ground - 0.89 * r;
    const rest = w * 0.5 - 360 * scale;
    // Track the apple from the floor into a close-up, then pull back
    // to keep the full portal in view as the visitor recedes.
    const close = smooth((t - 4.16) / 1.16) - smooth((t - 7.29) / 0.84);
    const foreground = backdrop(t, w, h, close);
    if (t >= 1.65) {
      const portrait = min(1.55, w / 810, h / 940);
      const view = mix(scale, portrait, close);
      const anchor = mix(
        ground,
        h * 0.48 + 1190 * (t < 6 ? view : portrait),
        close,
      );
      c.save();
      c.translate(w / 2 - 360 * view, anchor);
      c.scale(view, view);
      collect(t);
      c.restore();
      foreground();
      return;
    }
    const g = (2 * (floor + r * 2)) / (0.94 * 0.94);
    let y = -r * 2 + 0.5 * g * t * t,
      bounces = 0,
      dt = t - 0.94,
      v = 0.94 * g * 0.255;
    if (dt >= 0) {
      while (dt > (2 * v) / g && bounces < 4) {
        dt -= (2 * v) / g;
        v *= 0.3;
        bounces++;
      }
      y = bounces === 4 ? floor : floor - v * dt + 0.5 * g * dt * dt;
      if (bounces !== hit) {
        hit = bounces;
        if (hit < 3) tone([146.83, 220, 293.66][hit]);
      }
    }
    const x = rest + r * 2.6 * (1 - t / 1.65) ** 2;
    const impact = t - 0.94;
    if (impact >= 0 && impact < 0.52) {
      const u = impact / 0.52;
      c.save();
      c.translate(rest + 0.48 * r, ground);
      c.scale(1, 0.145);
      c.globalAlpha = (1 - u) ** 2;
      c.strokeStyle = "#fe795a";
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, 0, r * (1 + 2.9 * (1 - (1 - u) ** 3)), 0, tau);
      c.stroke();
      c.restore();
    }
    const height = max(0, (floor - y) / h);
    c.save();
    c.translate(x, floor + 0.89 * r);
    c.scale(1, 0.13);
    c.globalAlpha = 0.88 * exp(-height * 7);
    glow(c, 0, 0, r * 1.35, "#11050ac9", "#18050400");
    c.restore();
    if (t > 0.94)
      for (let i = 0; i < 37; i++) {
        const a = random(i) * tau,
          p = t - 0.94,
          life = 0.23 + random(i + 10) * 0.46;
        if (p > life) continue;
        c.save();
        c.globalAlpha = 1 - p / life;
        c.translate(
          rest + 0.48 * r + cos(a) * p * r * 4,
          floor + 0.8 * r - r * p * (life - p) * 9 * random(i + 4),
        );
        c.rotate(a + p * 4);
        c.fillStyle = i % 2 ? "#b0041f" : "#f55734";
        c.beginPath();
        c.ellipse(0, 0, r * (0.04 + 0.055 * random(i)), r * 0.027, 0, 0, tau);
        c.fill();
        c.restore();
      }
    c.translate(x, y);
    const spin =
      t < 0.94
        ? 1.8 - 2 * t
        : -0.08 -
          0.48 *
            sin(8 * impact) *
            exp(-4 * impact) *
            (1 - smooth((t - 1.48) / 0.17));
    c.rotate(spin);
    const squash = dt < 0 ? 0 : (0.06 * exp(-dt * 36)) / (1 + bounces);
    c.scale(1 + squash, 1 - squash);
    c.drawImage(fruit, -1.35 * r, -1.52 * r, 2.7 * r, 2.7 * r);
  };
}

export function rain(c: Brush, tone: Tone): Draw {
  const chars =
    "0123456789アイウエオカキクケコサシスセソタチツテトナニヌネノ光雨夜星＋＊≡:<>@$%";
  const atlas = document.createElement("canvas");
  atlas.width = chars.length * 32;
  atlas.height = 32 * 4;
  const a = atlas.getContext("2d")!;
  a.textAlign = "center";
  a.font = "bold 25px monospace";
  ["#008357", "#0cf68a", "#b0ffdd", "#f3fff3"].forEach((col, j) => {
    a.fillStyle = col;
    Array.from(chars).forEach((ch, i) =>
      a.fillText(ch, i * 32 + 16, j * 32 + 25),
    );
  });
  tone(164.81);
  return (t, w, h, p) => {
    c.fillStyle = "rgba(1,12,10,.955)";
    c.fillRect(0, 0, w, h);
    glow(c, w * p.x, h * p.y, min(300, h * 0.47), "#00683d59", "#00271100");
    for (let layer = 0; layer < 3; layer++) {
      const size = [12, 17, 25][layer],
        step = size * 1.03;
      const speed = 105 + layer * 86;
      for (let j = 0; j < w / step + 1; j++) {
        const id = j + layer * 431,
          x = j * step;
        const length = 8 + Math.floor(random(id) * 24);
        const cycle = h + length * size;
        const head =
          (speed * t * (0.63 + random(id + 41) * 1.12) +
            random(id + 569) * cycle) %
          cycle;
        const row = Math.floor(head / size);
        const dx = x - p.x * w;
        for (let k = 0; k < length; k++) {
          const y = (row - k) * size;
          if (y < -size || y > h) continue;
          const d = Math.hypot(dx, y - p.y * h);
          const force = exp((-d * d) / 13000) * exp(-max(0, t - p.stamp) * 1.6);
          const glyph = Math.floor(
            random(
              id * 300 +
                (row - k) * 11 +
                Math.floor(t * (k < 3 ? 13 : 2) + random(j) * 4),
            ) * chars.length,
          );
          const band =
            k === 0 ? 3 : k < 3 || force > 0.4 ? 2 : k < length * 0.48 ? 1 : 0;
          c.globalAlpha = (0.28 + 0.31 * layer) * pow(1 - k / length, 1.13);
          c.drawImage(
            atlas,
            glyph * 32,
            band * 32,
            32,
            32,
            x + dx * force,
            y + force * (y - p.y * h),
            size,
            size,
          );
          if (k === 0 && layer === 2)
            glow(c, x + size / 2, y + size / 2, 30, "#72ffc34d", "#48ff9e00");
        }
      }
    }
  };
}

export function resonance(c: Brush, tone: Tone): Draw {
  let played = -1;
  return (t, w, h, p) => {
    const beat = Math.floor(t / 1.38);
    if (beat !== played) {
      played = beat;
      tone([220, 330, 440, 659, 880][beat % 5]);
    }
    const unit = min(w * 0.38, h * 0.35);
    const x = w * (0.5 + (p.x - 0.5) * 0.23),
      y = h * (0.5 + (p.y - 0.5) * 0.23);
    const open = 1 - exp(-t * 3.8),
      r = unit * open;
    const phase = t * 3.5;
    c.fillStyle = "rgba(6,10,19,.94)";
    c.fillRect(0, 0, w, h);
    c.translate(x, y);
    c.globalCompositeOperation = "lighter";
    glow(c, 0, 0, unit * 1.75, "#35597863", "#0a162400");
    const line = c.createLinearGradient(-r * 1.45, 0, r * 1.45, 0);
    [
      "#f3984100",
      "#ffa83e",
      "#fff8c4",
      "#d2faff",
      "#8ec8ff",
      "#589bff00",
    ].forEach((color, i) => line.addColorStop(i / 5, color));
    c.strokeStyle = line;
    for (let j = 0; j < 5; j++) {
      const age = (t + 0.58 * j) % 2.9;
      c.globalAlpha = 0.56 * pow(1 - age / 2.9, 2);
      c.lineWidth = j === 0 ? 1.7 : 0.8;
      c.beginPath();
      c.arc(0, 0, r * (0.8 + age * 0.73), 0, tau);
      c.stroke();
    }
    for (let i = 0; i < 420; i++) {
      const a = (i * tau) / 420;
      const power = pow(
        0.5 + 0.5 * sin(a * 7 - phase) * cos(a * 3 + phase * 0.52),
        4,
      );
      const len = r * (0.015 + 0.29 * power * random(i));
      c.globalAlpha = 0.32 + power * 0.6;
      c.lineWidth = i % 7 === 0 ? 1.8 : 0.7;
      c.beginPath();
      c.moveTo(r * cos(a), r * sin(a));
      c.lineTo((r + len) * cos(a), (r + len) * sin(a));
      c.stroke();
    }
    for (let n = 0; n < 22; n++) {
      c.beginPath();
      for (let j = 0; j <= 480; j++) {
        const a = (tau * j) / 480;
        const radial =
          r *
          (0.82 +
            0.08 * sin(a * 5 + phase + n * 0.09) +
            0.064 * cos(a * 3 - phase + n * 0.06) +
            0.012 * sin(21 * a + t * 5 + n * 0.26));
        c.lineTo(radial * cos(a), radial * sin(a));
      }
      c.closePath();
      c.globalAlpha = n === 0 ? 0.96 : 0.21;
      c.lineWidth = n === 0 ? 1.45 : 0.75;
      c.stroke();
    }
    for (let n = 0; n < 30; n++) {
      c.globalAlpha = n === 0 ? 1 : 0.14;
      c.lineWidth = n === 0 ? 1.8 : 0.7;
      c.beginPath();
      for (let j = -320; j <= 320; j++) {
        const q = j / 200;
        const envelope = exp(-q * q * 3.1);
        const wave =
          sin(19 * q - phase + n * 0.072) * cos(q * 5 + phase * 0.5) * 0.36 +
          0.08 * sin(37 * q + phase + n * 0.25);
        c.lineTo(q * r, r * wave * envelope);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 520; i++) {
      const a = random(i) * tau + 0.04 * t;
      const f = (random(i + 542) + t * (0.11 + 0.1 * random(i + 99))) % 1;
      const d = r * (0.16 + 1.88 * f * f);
      c.fillStyle = i % 2 ? "#ffe2a9" : "#b9ecff";
      c.globalAlpha = sin(f * PI) * random(i + 70);
      const s = 0.4 + random(i + 434) * 1.9;
      c.fillRect(d * cos(a), d * sin(a), s, s);
    }
    c.globalAlpha = 1;
    glow(c, 0, 0, r * 0.62, "#ffd89035", "#96611500");
    glow(c, 0, 0, r * 0.12, "#fffcd9", "#ffb82a00");
    c.scale(1, 0.016);
    glow(c, 0, 0, r * 1.4, "#fff4cb", "#ffb82a00");
  };
}
