type Brush = CanvasRenderingContext2D;
const { PI, sin, cos, exp, min, max } = Math;
const smooth = (x: number) => {
  const u = min(1, max(0, x));
  return u * u * (3 - 2 * u);
};
export const appleRadius = 92;
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

// Each bite cuts a scalloped edge through the peel, leaving a sliver of flesh.
function bitten(fruit: HTMLCanvasElement, count: number) {
  const result = document.createElement("canvas");
  result.width = result.height = 440;
  const ctx = result.getContext("2d")!;
  ctx.drawImage(fruit, 0, 0);
  for (let bite = 0; bite < count; bite++) {
    const cut = new Path2D();
    const x = bite === 0 ? 314 : 131;
    for (let i = -1; i <= 1; i++) {
      cut.moveTo(x + 56 * i + 80, 164 - 16 * i * i);
      cut.arc(x + 56 * i, 164 - 16 * i * i, 80, 0, PI * 2);
    }
    ctx.globalCompositeOperation = "source-atop";
    ctx.lineWidth = 42;
    ctx.strokeStyle = "#ffda89";
    ctx.stroke(cut);
    ctx.lineWidth = 28;
    ctx.strokeStyle = "#fff3bf";
    ctx.stroke(cut);
    ctx.globalCompositeOperation = "destination-out";
    ctx.fill(cut);
  }
  ctx.clearRect(0, 0, 440, 99);
  return result;
}

// Rig coordinates refer to the original 979 × 1600 illustration. Rasterize
// each cutout once so the frame loop only transforms textured joints.
function rig(source: HTMLImageElement) {
  function cut(x: number, y: number, w: number, h: number, outline: string) {
    const piece = document.createElement("canvas");
    piece.width = w;
    piece.height = h;
    const ctx = piece.getContext("2d")!;
    ctx.translate(-x, -y);
    ctx.clip(new Path2D(outline));
    ctx.drawImage(source, 0, 0);
    return (c: Brush) => c.drawImage(piece, x, y);
  }
  return {
    body: cut(
      210,
      150,
      769,
      1450,
      "M240 330 L380 233 L405 320 L454 389 L527 330 L550 225 L600 198 L710 148 L978 150 L978 1600 L211 1600 L302 1213 L282 1122 L301 1061 L288 1001 L270 962 L247 947 L247 901 L218 806 L218 685 L331 421 Z",
    ),
    mantle: cut(
      0,
      102,
      375,
      425,
      "M0 102 H314 L373 216 L336 304 L350 380 L327 438 L264 474 L275 408 L215 392 L157 524 L0 525 Z",
    ),
    head: cut(
      318,
      0,
      325,
      465,
      "M322 0 H642 V178 L586 219 L556 286 L534 335 L504 385 L465 390 L417 351 L378 305 L355 214 L318 150 Z",
    ),
    chin: cut(
      408,
      338,
      128,
      110,
      "M409 340 L431 369 Q468 424 517 360 L531 340 L503 422 L480 442 L448 432 L425 396Z",
    ),
    upper: cut(
      92,
      323,
      232,
      304,
      "M212 347 L307 333 L316 385 L282 460 L174 615 L123 619 L104 594 L145 495Z",
    ),
    lower: cut(
      50,
      535,
      196,
      389,
      "M132 544 L194 556 L222 602 L249 900 L219 920 L151 898 L64 690 L60 616 Z",
    ),
    hand: cut(
      134,
      853,
      176,
      385,
      "M130 900 L182 879 L240 885 L249 943 L257 982 L293 1041 L254 1015 L233 1022 L239 1052 L234 1119 L292 1180 L310 1212 L246 1235 L136 1159 Z",
    ),
  };
}

export function visitor(
  c: Brush,
  fruit: HTMLCanvasElement,
  tone: (hz: number) => void,
  sprite: HTMLImageElement,
) {
  const parts = rig(sprite);
  const fruitRadius = appleRadius,
    restX = 130,
    restY = -fruitRadius * 0.89;
  const stages = [fruit, bitten(fruit, 1), bitten(fruit, 2)];
  const bites = [5.41, 6.09, 6.73];
  const cues = [
    [1.93, 98],
    [4.16, 196],
    [5.41, 164.81],
    [6.09, 220],
    [6.73, 130.81],
    [7.45, 98],
    [8.65, 82.41],
  ];
  let nextCue = 0;
  function halo(x: number, y: number, r: number, color: string) {
    const gradient = c.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, "transparent");
    c.fillStyle = gradient;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function portal(t: number, openness: number, front: boolean) {
    if (openness < 0.001) return;
    c.save();
    c.translate(500, -29);
    c.scale(openness, 0.115 * openness);
    c.globalAlpha = openness;
    if (!front) {
      halo(0, 0, 710, "#07010afc");
      const well = c.createRadialGradient(0, 0, 0, 0, 0, 487);
      well.addColorStop(0, "#000");
      well.addColorStop(0.84, "#0b0914");
      well.addColorStop(0.96, "#59172d");
      well.addColorStop(1, "#10081700");
      c.fillStyle = well;
      c.beginPath();
      c.arc(0, 0, 487, 0, 2 * PI);
      c.fill();
    }
    for (let i = 0; i < 29; i++) {
      const angle =
        (((i * 2.41 + t * (i % 2 ? 2 : -1.6)) % (PI * 2)) + PI * 2) % (PI * 2);
      if (sin(angle) > 0 !== front) continue;
      const r = 470 + 26 * sin(i * 1.2 + t * 3) + 42 * cos(i * 73);
      c.beginPath();
      c.arc(0, 0, r, angle - 0.2, angle + 0.2);
      c.strokeStyle = i % 4 ? "#ff302d9c" : "#ffd3a6f2";
      c.lineWidth = 4 + (i % 7);
      c.stroke();
    }
    c.restore();
    c.save();
    c.globalAlpha = openness;
    for (let i = 0; i < 64; i++) {
      const u = (i * 0.713 + t * (0.5 + 0.24 * sin(i))) % 1;
      const x =
        500 + openness * (450 * cos(i * 2.37) + 57 * sin(i + t * 3) * u);
      if ((i % 3 === 0) !== front) continue;
      const y = -25 - u * u * (200 + 178 * sin(i + 2));
      c.globalAlpha = openness * sin(u * PI);
      c.fillStyle = i % 3 ? "#cb2039" : "#ffa36b";
      c.fillRect(x, y, 2 + (i % 4), 5 + (i % 9));
    }
    c.restore();
  }
  function limb(
    draw: (ctx: Brush) => void,
    x: number,
    y: number,
    endX: number,
    endY: number,
    a: number,
    b: number,
    dx: number,
    dy: number,
  ) {
    const angle = Math.atan2(dy, dx);
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan2(endY - y, endX - x));
    const factor = Math.hypot(endX - x, endY - y) / Math.hypot(dx, dy);
    c.scale(factor, 1);
    c.rotate(-angle);
    c.translate(-a, -b);
    draw(c);
    c.restore();
  }
  function joint(x: number, y: number, r: number) {
    c.fillStyle = "#060612";
    c.beginPath();
    c.arc(x, y, r, 0, PI * 2);
    c.fill();
  }
  function arm(x: number, y: number, angle: number) {
    // The palm stays locked to the apple. Solve the two bone lengths
    // backward from the wrist, keeping the elbow on the outside.
    const wx = x + 172 * sin(angle),
      wy = y - 172 * cos(angle);
    const sx = 256,
      sy = 390,
      dx = wx - sx,
      dy = wy - sy;
    const d = max(1, Math.hypot(dx, dy)),
      a = 246,
      b = mix(188, 318, smooth((d - 180) / 310));
    const along = (a * a - b * b + d * d) / (2 * d);
    const side = Math.sqrt(max(0, a * a - along * along));
    // As the elbow swings toward the camera, foreshorten the forearm.
    const fold = smooth((415 - d) / 225);
    const ex = mix(
        sx + (dx * along - dy * side) / d,
        109 + 0.13 * (wx - 250),
        fold,
      ),
      ey = mix(
        sy + (dy * along + dx * side) / d,
        578 + 0.12 * (wy - 580),
        fold,
      );
    joint(sx, sy, 42);
    joint(ex, ey, 42);
    limb(parts.upper, sx, sy, ex, ey, 256, 390, -103, 211);
    limb(parts.lower, ex, ey, wx, wy, 153, 601, 44, 308);
    joint(wx, wy, 32);
    return () => {
      c.save();
      c.translate(wx, wy);
      c.rotate(angle);
      c.translate(-200, -923);
      parts.hand(c);
      c.restore();
    };
  }
  function drawFruit(
    x: number,
    y: number,
    angle: number,
    scale: number,
    bite: number,
  ) {
    if (scale < 0.015 || bite >= 3) return;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(fruitRadius * scale, fruitRadius * scale);
    c.drawImage(stages[bite], -1.35, -1.52, 2.7, 2.7);
    c.restore();
  }
  return (t: number) => {
    const ease = (a: number, b: number) => smooth((t - a) / (b - a));
    const peak = (at: number, w: number) => exp(-(((t - at) / w) ** 2));
    while (nextCue < cues.length && cues[nextCue][0] <= t) {
      if (t - cues[nextCue][0] < 0.14) tone(cues[nextCue][1]);
      nextCue++;
    }
    const rise = ease(1.99, 3.27),
      sink = ease(7.78, 9.05);
    const presence = rise - sink;
    const gate = ease(1.65, 2.28) - ease(8.81, 9.51);
    const lean = ease(3.28, 4.06) - ease(4.29, 5.1);
    const grab = ease(3.34, 4.08),
      lift = ease(4.24, 5.13),
      release = ease(6.82, 7.72);
    const swallow = ease(6.57, 6.78);
    const chomp = bites.reduce((n, b) => n + peak(b, 0.116), 0);
    const jaw = bites.reduce(
      (n, b) =>
        n +
        ease(b - 0.25, b - 0.03) * (1 - ease(b, b + 0.105)) +
        0.34 * peak(b + 0.22, 0.092),
      0,
    );
    const bite = bites.filter((b) => t >= b).length;
    const turn =
      0.19 * lean -
      0.063 * peak(5.07, 0.28) +
      0.022 * sin(4 * t) -
      0.084 * peak(7.59, 0.23);
    const breath = sin(t * 4) * 11;
    const dip = breath + 10 * chomp + 22 * peak(7.12, 0.22);
    const altitude = 1370 * presence + 232 * lift - 260 * lean + dip;
    // The contact point stays in world space until the wrist closes on it.
    c.translate(-restX, 0);
    c.save();
    c.translate(restX, 0);
    c.scale(1, 0.13);
    c.globalAlpha = 1 - lift;
    halo(0, 0, 125, "#100315be");
    c.restore();
    portal(t, gate, false);
    c.save();
    c.beginPath();
    c.rect(-1600, -2600, 4100, 2600);
    c.clip();
    c.translate(490 - 38 * lean, 620 - altitude);
    c.rotate(turn);
    c.translate(-490, -620);
    const ground = new DOMPoint(restX, restY).matrixTransform(
      new DOMMatrix()
        .translate(490, 620)
        .rotate((-turn * 180) / PI)
        .translate(-490 + 38 * lean, altitude - 620),
    );
    c.globalAlpha = ease(1.99, 2.4) - ease(8.72, 9.05);
    c.save();
    c.translate(494, 690);
    c.scale(1, 1.42);
    halo(0, 0, 850, "#140716aa");
    c.restore();
    // Fill the part of the thigh obscured by the fingers in the source.
    c.fillStyle = "#080813";
    c.fill(
      new Path2D(
        "M297 790 Q234 881 220 964 L264 1129 L299 1212 L307 1065 L286 992 L330 868Z",
      ),
    );
    c.fillStyle = "#283b51";
    c.fill(
      new Path2D(
        "M269 862 Q232 935 239 999 L287 1109 Q258 1004 272 990 L254 943Z",
      ),
    );
    parts.body(c);
    const hold = grab - release;
    const contact = mix(chomp, 1, ease(6.48, 6.7));
    const targetX = mix(360, 464, contact);
    const targetY = mix(524, 429, contact) - 37 * swallow;
    const ax = mix(ground.x, targetX, lift) - 98 * sin(PI * lift);
    const ay = mix(ground.y, targetY, lift) - 22 * sin(PI * lift);
    const palmX = mix(
      199 + 43 * (1 - presence) + 18 * sin(t * 4),
      ax - 32 * lift,
      hold,
    );
    const palmY = mix(
      1093 + 10 * sin(t * 4),
      ay + lift * (46 + 48 * swallow),
      hold,
    );
    const wristAngle =
      0.11 * (1 - hold) - 1.98 * (lift - release) - 0.08 * chomp;
    const hand = arm(palmX, palmY, wristAngle);
    c.save();
    c.translate(333, 318);
    c.rotate(0.038 * sin(t * 4.7) - 0.075 * lean + 0.07 * sink);
    c.translate(-333, -318);
    parts.mantle(c);
    c.restore();

    // The jaw pivots under the upper row of teeth, independent of the head tilt.
    c.save();
    c.translate(470, 390 + 12 * chomp + 9 * lean);
    c.rotate(-0.15 * lean + 0.07 * sin(t * 3) + 0.14 * peak(7.29, 0.22));
    c.translate(-470, -390);
    joint(465, 345, 79);
    c.save();
    c.translate(466, 367);
    c.scale(1, 1 + 1.03 * jaw);
    c.translate(-466, -367);
    parts.chin(c);
    c.restore();
    parts.head(c);
    c.globalCompositeOperation = "lighter";
    for (const eye of [431, 504]) {
      halo(eye, 308, 42 + 32 * chomp + 22 * peak(7.47, 0.26), "#ff2600a6");
      halo(eye - 2 - 5 * lean, 308 + 5 * (1 - lift), 10, "#ffe76c");
    }
    c.restore();

    const eatScale =
      1 -
      0.17 * lift -
      0.11 * ease(5.42, 5.6) -
      0.12 * ease(6.1, 6.3) -
      0.6 * swallow;
    const spin =
      -0.08 - turn + lift * (0.15 - 0.66 * ease(5.49, 5.99)) + 0.34 * chomp;
    c.save();
    c.globalAlpha = 1;
    drawFruit(ax, ay, spin, eatScale, bite);
    c.restore();
    hand();
    if (hold > 0 && bite < 3) {
      // Curl the claws underneath the fruit as the palm turns up.
      c.save();
      c.globalAlpha = hold;
      c.beginPath();
      c.arc(ax, ay - 21 * lift, 90 * eatScale, 0, 2 * PI);
      c.clip();
      drawFruit(ax, ay, spin, eatScale, bite);
      c.restore();
    }
    for (const at of bites) {
      const age = t - at;
      if (age < 0 || age > 0.42) continue;
      c.save();
      for (let i = 0; i < 20; i++) {
        c.save();
        c.translate(
          468 + (i % 2 ? 1 : -1) * (24 + age * (180 + 100 * cos(i * 11))),
          400 + age * (700 * age - 228 + 173 * sin(i)),
        );
        c.rotate(i + age * 20);
        c.globalAlpha = 1 - age / 0.42;
        c.fillStyle = i % 3 ? "#ffe394" : "#ec2d21";
        c.fillRect(-3, -2, 6 + (i % 5), 5);
        c.restore();
      }
      c.restore();
    }
    c.restore();
    portal(t, gate, true);
  };
}
