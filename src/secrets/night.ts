type Brush = CanvasRenderingContext2D;
const { sin, cos, min, max, PI } = Math;
const tau = 2 * PI;
export const mix = (a: number, b: number, u: number) => a + (b - a) * u;
export function smooth(x: number) {
  const u = min(1, max(0, x));
  return u * u * (3 - 2 * u);
}
export function halo(c: Brush, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "transparent");
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

// Bake the lunar surface and corona once. Overlapping scales of noise
// give the disc a mottled, ink-washed texture without a per-frame filter.
function bloodMoon() {
  const sky = document.createElement("canvas");
  sky.width = sky.height = 1280;
  const c = sky.getContext("2d")!;
  c.translate(640, 640);
  const corona = c.createRadialGradient(0, 0, 280, 0, 0, 640);
  corona.addColorStop(0, "#b01630");
  corona.addColorStop(0.18, "#8e0d2ba1");
  corona.addColorStop(0.45, "#750d2a42");
  corona.addColorStop(1, "#650b2800");
  c.fillStyle = corona;
  c.fillRect(-640, -640, 1280, 1280);
  c.beginPath();
  c.arc(0, 0, 320, 0, tau);
  c.clip();
  const red = c.createLinearGradient(0, -320, 0, 320);
  red.addColorStop(0, "#ff7756");
  red.addColorStop(0.28, "#ed2931");
  red.addColorStop(0.64, "#9b0d24");
  red.addColorStop(1, "#19091a");
  c.fillStyle = red;
  c.fill();
  const noise = document.createElement("canvas");
  const n = noise.getContext("2d")!;
  let seed = 610;
  for (let size = 8; size <= 512; size *= 2) {
    noise.width = noise.height = size;
    const pixels = n.createImageData(size, size);
    const data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = data[i + 1] = data[i + 2] = seed >>> 24;
      data[i + 3] = 255;
    }
    n.putImageData(pixels, 0, 0);
    c.globalAlpha = 0.55 / Math.log2(size);
    c.globalCompositeOperation = "overlay";
    c.drawImage(noise, -320, -320, 640, 640);
    c.globalCompositeOperation = "multiply";
    c.drawImage(noise, -320, -320, 640, 640);
  }
  c.globalCompositeOperation = "source-over";
  c.globalAlpha = 1;
  c.strokeStyle = "#ffab8280";
  c.lineWidth = 3;
  c.stroke();
  return sky;
}

// A feather tumbles about its spine. The bright edge changes sides
// as it turns, and light catches the notches in the vanes.
function flock(c: Brush) {
  const vane = new Path2D(
    "M0 64 Q-23 37 -18 9 L-8 18 L-17 3 Q-12 -27 20 -65 Q11 -46 18 -27 L9 -15 L18 -20 Q23 1 14 23 L8 25 L13 26 Q11 47 0 64Z",
  );
  const spine = new Path2D("M1 78 Q-7 17 12 -44");
  return (t: number, w: number, h: number, close: number, front: boolean) => {
    const pull = smooth((t - 7.55) / 1.45);
    const size = min(w, h);
    for (let i = 0; i < 32; i++) {
      if ((i % 4 === 0) !== front) continue;
      const departing = i >= 23;
      const u = departing
        ? (t - 7.05 - (i - 23) * 0.074) / 1.78
        : (t - 1.85 - i * 0.104) / (4.1 + 1.1 * sin(i * 7.8));
      if (u <= 0 || u >= 1) continue;
      const z = departing ? 0.72 : front ? 1.25 : 0.6;
      const drift = sin(u * 5 + i * 35);
      const side = i % 2 ? 1 : -1;
      const radius =
        (0.21 + 0.32 * sin(u * PI) + 0.12 * drift + 0.12 * close) * size;
      const x = w * 0.5 + side * radius * (1 - pull * 0.98);
      const y =
        h *
        (1.05 -
          (1 - pull) *
            (departing ? 0.56 : 0.3 + 0.65 * cos(i * 22.6) ** 2) *
            sin(u * PI));
      c.save();
      c.globalAlpha *= sin(PI * u) ** 0.5;
      c.translate(x, y);
      c.rotate(side * (0.75 + u * 4.1 + sin(i + t * 2) * 1.3));
      const scale = (size / 850) * z * (0.65 + 0.38 * cos(i * 8));
      c.scale(scale * cos(i + 5 * t), scale);
      c.fillStyle = "#070813";
      c.fill(vane);
      c.strokeStyle = "#ea414654";
      c.lineWidth = 2;
      c.stroke(vane);
      c.strokeStyle = "#7480a670";
      c.stroke(spine);
      c.restore();
    }
  };
}

export function night(c: Brush) {
  const moon = bloodMoon();
  const feathers = flock(c);
  return (t: number, w: number, h: number, close: number) => {
    const dark = smooth((t - 0.26) / 1.68) - smooth((t - 8.92) / 0.7);
    const rise = smooth((t - 1.54) / 1.86) - smooth((t - 7.86) / 1.46);
    c.save();
    c.globalAlpha *= dark * 0.974;
    c.fillStyle = "#090912";
    c.fillRect(0, 0, w, h);
    c.restore();
    if (rise > 0) {
      const r = min(h * 0.37, w * 0.4) * (0.64 + 0.36 * rise + 0.52 * close);
      const y = h * (1.18 - 0.75 * rise - 0.035 * close);
      c.save();
      c.globalAlpha *= rise;
      c.drawImage(moon, w / 2 - 2 * r, y - 2 * r, 4 * r, 4 * r);
      for (let i = 0; i < 86; i++) {
        const a = i * 7.23;
        const u = (i * 0.736 + t * (0.05 + 0.03 * cos(i))) % 1;
        const x = w * (0.5 + 0.48 * sin(a) + 0.025 * cos(6 * u + i));
        const s = (0.45 + (i % 4) * 0.28) * (1 + close);
        c.globalAlpha = rise * sin(PI * u) * 0.78;
        c.fillStyle = i % 3 ? "#f34045" : "#ffad72";
        c.beginPath();
        c.ellipse(x, h * (1 - u), s, s * (1.1 + sin(a) * 0.45), a, 0, tau);
        c.fill();
      }
      c.restore();
      feathers(t, w, h, close, false);
    }
    return () => feathers(t, w, h, close, true);
  };
}

// Draw the two halves of the rift on opposite sides of the character.
export function portal(c: Brush, t: number, open: number, front: boolean) {
  if (open <= 0) return;
  c.save();
  c.translate(490, -27);
  c.scale(open, open);
  c.globalAlpha *= open;
  c.save();
  c.scale(1, 0.12);
  if (!front) {
    halo(c, 0, 0, 740, "#f00a26bc");
    const well = c.createRadialGradient(0, 0, 0, 0, 0, 487);
    well.addColorStop(0, "#03030b");
    well.addColorStop(0.76, "#0c0412");
    well.addColorStop(0.94, "#aa092a");
    well.addColorStop(0.98, "#ff514a");
    well.addColorStop(1, "#d9173100");
    c.fillStyle = well;
    c.fillRect(-487, -487, 974, 974);
  }
  c.restore();
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 7; i++) {
    c.beginPath();
    for (let j = 0; j <= 80; j++) {
      const a = (front ? 0 : PI) + (PI * j) / 80;
      const wave =
        sin(a * 5 + t * 4 + i * 8) * 12 + sin(a * 13 - t * 3 + i) * 5;
      const r = 452 + 11 * i + wave;
      const x = r * cos(a),
        y = r * 0.116 * sin(a) + wave * 0.49;
      c.lineTo(x, y);
    }
    c.strokeStyle = i === 2 ? "#ff9a74ad" : "#ef102b65";
    c.lineWidth = i === 2 ? 3 : 1.8;
    c.stroke();
  }
  for (let i = 0; i < 84; i++) {
    const a = i * 2.39 + t * 0.5;
    if (sin(a) > 0 !== front) continue;
    const u = (i * 0.39 + t * (0.51 + 0.24 * sin(i))) % 1;
    const x = cos(a) * (443 + 40 * sin(i) + u * 92);
    const y = sin(a) * 53 - u * u * (240 + 195 * cos(i));
    c.globalAlpha = open * sin(PI * u);
    c.fillStyle = i % 3 ? "#dd112d" : "#ffb070";
    c.beginPath();
    c.ellipse(x, y, 1 + (i % 3), 2 + u * 8, 0.3 * sin(a), 0, tau);
    c.fill();
  }
  c.restore();
}
