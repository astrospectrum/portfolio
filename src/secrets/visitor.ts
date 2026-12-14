type Brush = CanvasRenderingContext2D;
const { PI, sin, cos, exp, min, max } = Math;
const smooth = (x: number) => {
  const u = min(1, max(0, x));
  return u * u * (3 - 2 * u);
};
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const ink = "#100f22",
  honey = "#ffca68";
type Paint = string | CanvasGradient;

// Each bite cuts a scalloped edge through the peel, leaving a sliver of flesh.
function bitten(fruit: HTMLCanvasElement, count: number) {
  const result = document.createElement("canvas");
  result.width = result.height = 440;
  const ctx = result.getContext("2d")!;
  ctx.drawImage(fruit, 0, 0);
  for (let bite = 0; bite < count; bite++) {
    const cut = new Path2D();
    const x = bite === 0 ? 342 : 116;
    for (let i = -1; i <= 1; i++) {
      cut.moveTo(x + 56 * i, 164);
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
  return result;
}

export function visitor(
  c: Brush,
  fruit: HTMLCanvasElement,
  tone: (hz: number) => void,
) {
  const stages = [fruit, bitten(fruit, 1), bitten(fruit, 2)];
  const bites = [5.12, 5.87, 6.49];
  let lastCue = -1;
  const cues = [
    [3.19, 261.63],
    [4.25, 392],
    [5.12, 329.63],
    [5.87, 392],
    [6.49, 493.88],
    [7.06, 659.25],
    [7.23, 783.99],
  ];
  const paths = new Map<string, Path2D>();
  function shape(d: string, fill: Paint, edge?: Paint, width = 1.5) {
    let path = paths.get(d);
    if (!path) {
      path = new Path2D(d);
      paths.set(d, path);
    }
    c.fillStyle = fill;
    c.fill(path);
    if (edge) {
      c.lineWidth = width;
      c.strokeStyle = edge;
      c.stroke(path);
    }
  }
  function oval(x: number, y: number, rx: number, ry: number, paint: Paint) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, 2 * PI);
    c.fillStyle = paint;
    c.fill();
  }
  function curve(
    color: Paint,
    width: number,
    ...p: [number, number, number, number, number, number]
  ) {
    c.beginPath();
    c.moveTo(p[0], p[1]);
    c.quadraticCurveTo(p[2], p[3], p[4], p[5]);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  function light(x: number, y: number, r: number, ...colors: string[]) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    colors.forEach((color, i) =>
      g.addColorStop(i / (colors.length - 1), color),
    );
    return g;
  }
  function star(x: number, y: number, r: number, color: string) {
    if (r <= 0) return;
    c.save();
    c.translate(x, y);
    c.scale(r, r);
    shape(
      "M0 -1 Q.1 -.12 .74 0 Q.1 .1 0 1 Q-.1 .1 -.74 0 Q-.1 -.1 0 -1",
      color,
    );
    c.restore();
  }
  function shadow(x: number, r: number, alpha: number) {
    c.save();
    c.translate(x, 0);
    c.scale(1, 0.14);
    c.globalAlpha = alpha;
    oval(0, 0, r, r, light(0, 0, r, "#0c0816cc", "#160c2812", "#10071900"));
    c.restore();
  }
  function wing(angle: number, scale: number) {
    c.save();
    c.rotate(angle);
    c.scale(scale, scale);
    const surface = light(50, -55, 123, "#674679", "#38305d", "#151633");
    shape(
      "M0 0 C8 -56 94 -121 136 -111 C161 -92 127 -42 100 -30 C115 -12 69 35 4 25Z",
      surface,
      "#ac88aa",
    );
    shape(
      "M11 -8 Q72 -109 136 -109 Q73 -82 11 -8 M8 3 Q83 -32 99 -30 Q59 -26 8 9 M6 10 Q62 16 90 -15 Q70 24 6 15",
      "#df9c7c",
    );
    for (let i = 0; i < 4; i++)
      oval(100 + i * 9, -42 - i * 11, 2.6, 3.5, honey);
    oval(90, -68, 17, 16, ink);
    oval(90, -68, 12, 12, "#e79950");
    oval(86, -71, 10, 11, "#321c41");
    star(90, -68, 6, "#fff1a0");
    c.restore();
  }
  function face(
    t: number,
    blink: number,
    look: number,
    jaw: number,
    happy: number,
    chew: number,
  ) {
    // The ear tufts lag behind the head on takeoff and landing.
    for (const side of [-1, 1]) {
      c.save();
      c.translate(42 * side, -32);
      c.scale(side, 1);
      c.rotate(0.1 * sin(4 * t + side) + 0.24 * happy + 0.13 * chew);
      shape(
        "M-21 -5 C-19 -45 5 -79 21 -92 Q20 -78 29 -70 Q37 -75 39 -78 C41 -60 43 -56 39 -45 L46 -50 Q53 -15 20 16Z",
        light(0, -70, 80, "#62577b", "#191832"),
        "#bc96aa",
      );
      shape(
        "M-6 -14 Q-3 -57 18 -73 Q23 -53 30 -49 Q34 -29 13 -11Z",
        light(14, -67, 52, "#ffc576", "#a95067", "#402640"),
      );
      c.restore();
    }
    const fur = light(-27, -46, 112, "#51496c", "#292341", "#121124");
    shape(
      "M-78 9 Q-86 -62 -24 -67 C38 -76 81 -47 79 4 L89 -1 Q87 18 74 24 L84 25 Q77 41 54 46 Q31 62 -18 58 Q-64 58 -77 33 L-84 34 Q-82 28 -80 22 Q-88 11 -87 5Z",
      fur,
      "#bf9bad",
    );
    shape(
      "M-72 2 Q-66 -42 -30 -27 Q-11 -18 4 -26 C43 -49 66 -19 61 13 Q52 53 -10 52 Q-70 55 -72 2",
      light(-10, 16, 74, "#1c172c", "#090a1a"),
    );
    star(-8, -44, 12, honey);
    for (const side of [-1, 1]) {
      const x = -9 + side * 37;
      oval(x, 24, 13 + chew * 5, 5 + chew * 5, "#ec6f5e55");
      for (let i = 0; i < 3; i++)
        oval(x + side * (i * 6 - 5), 22 + (i % 2) * 3, 1.25, 1.3, "#ffb87c");
      c.save();
      c.translate(x, -2);
      if (blink > 0.85) {
        curve(honey, 4, -12, 3, 0, happy > 0 || chew > 0 ? -9 : 11, 12, 3);
      } else {
        c.scale(1, max(0.08, 1 - blink));
        oval(0, 0, 29, 29, light(0, 0, 29, "#ffa51f66", "#f5881700"));
        oval(0, 0, 16, 18, light(1, 6, 26, "#fffcb9", "#ffc243", "#ee651b"));
        oval(-5 * look, 5 * look, 6, 11, ink);
        oval(-4, -7, 3.1, 3.1, "#fffffe");
      }
      c.restore();
    }
    const mouthY = 29;
    if (jaw > 0.015) {
      c.save();
      c.translate(-10, mouthY);
      c.scale(1, 0.12 + 0.88 * jaw);
      oval(0, 0, 9 + 26 * jaw, 26, "#040410");
      oval(0, 13, 5 + 15 * jaw, 8, "#c85c6a");
      for (const sign of [-1, 1]) {
        c.save();
        c.scale(sign, 1);
        c.translate(6 + 13 * jaw, -16);
        shape("M-4 -2 L0 7 L4 -2Z", "#ffeed3");
        c.restore();
      }
      c.restore();
    } else
      curve("#ffbd77", 2.7, -19, 26, -10, 28 + 8 * happy + 4 * chew, -1, 26);
    shape("M-15 14 Q-10 12 -5 14 Q-10 23 -15 14", "#ed9373");
  }
  function paw(x: number, y: number, side: number, size: number) {
    c.save();
    c.translate(x, y);
    c.rotate(side * 0.46);
    c.scale(size, size);
    oval(0, 0, 17, 15, light(-6, -10, 25, "#494263", "#151427"));
    for (let i = -1; i <= 1; i++) {
      oval(i * 9, -6 + Math.abs(i) * 3, 5.8, 9, "#282641");
      oval(i * 9, -12 + Math.abs(i) * 3, 2, 3, "#f7b379");
    }
    c.restore();
  }

  return (t: number, right: number) => {
    const ease = (a: number, b: number) => smooth((t - a) / (b - a));
    const peak = (at: number, width: number) => exp(-(((t - at) / width) ** 2));
    const cue = cues.filter(([time]) => time <= t).length - 1;
    if (cue > lastCue) {
      lastCue = cue;
      tone(cues[cue][1]);
    }
    c.lineCap = "round";
    c.lineJoin = "round";
    const arrive = ease(2.02, 3.21),
      leave = ease(7.68, 8.84);
    const fly = 1 - arrive + leave;
    const lean = ease(3.55, 4.15) - ease(4.29, 4.98);
    const reach = ease(3.63, 4.18),
      lift = ease(4.25, 4.98);
    const swallow = ease(6.39, 6.55);
    const happy = ease(6.55, 6.97) - ease(7.44, 7.67);
    const clap = peak(3.26, 0.1) + peak(7.64, 0.12);
    const peek = ease(1.67, 2.06) * (1 - arrive);
    const travel = right + 178;
    const x = mix(142, travel, fly) - peek * 218 - 17 * lean;
    const y = -fly * 145 - 55 * sin(PI * fly) + fly * 7 * sin(t * 12);
    const turn = ease(7.6, 7.97);
    const flip = 1 - 2 * turn;
    const bounce = 12 * clap + 2 * sin(t * 4) - 9 * happy;
    const nibble = bites.reduce((n, b) => n + peak(b, 0.108), 0);
    const chew = bites.reduce(
      (n, b) => n + peak(b + 0.12, 0.084) + 0.6 * peak(b + 0.29, 0.08),
      0,
    );
    const hx = x - 34 * lean - 7 * nibble,
      hy = y - 157 + 52 * lean + bounce + 7 * nibble - 3 * chew;
    const mouthX = hx - 10,
      mouthY = hy + 29;
    const last = ease(6.19, 6.5);
    const eat = mix(nibble, 1, last);
    // Use the same wrist targets for the fruit and the paws, including during each bite.
    const ax = lift * mix(mouthX - 23 - 21 * sin(lift * PI), mouthX, eat);
    const ay =
      mix(-0.89 * 43, mix(mouthY + 52, mouthY + 23, eat), lift) -
      24 * sin(lift * PI) -
      23 * swallow;
    const size = 1 - swallow;
    const taken = bites.filter((at) => t >= at).length;
    const angle = -0.08 + lift * (0.24 - 0.88 * ease(5.37, 5.75)) + 0.36 * eat;
    shadow(x, 118, 0.91 * (1 - fly));
    if (!lift) shadow(0, 58, 0.92);
    else shadow(ax, 58, 0.92 * (1 - lift));

    c.save();
    c.translate(x, y);
    c.scale(flip, 1);
    c.translate(-x, -y);
    c.save();
    c.translate(x, y - 102 + bounce);
    const flutter = sin(t * 19) * (0.09 + fly * 0.61);
    wing(-0.62 - flutter, 0.88);
    wing(0.31 + flutter, 1);
    c.restore();
    // Feet and a deep blue coat.
    for (const side of [-1, 1]) {
      c.save();
      c.translate(x + side * 29, y - 11 - fly * 9);
      c.rotate(side * (0.12 + fly * 0.61));
      oval(0, 0, 22, 12, light(-10, -9, 24, "#4a4160", ink));
      for (let i = -1; i <= 1; i++) oval(i * 9 - 6, 5, 2.1, 2.9, "#f3b07f");
      c.restore();
    }
    c.save();
    c.translate(x - 7 * lean, y - 72 + bounce);
    c.scale(1 + clap * 0.08 + 0.06 * happy, 1 - clap * 0.13);
    shape(
      "M-39 -60 C-43 -38 -75 26 -40 55 Q0 77 42 54 C75 30 50 -45 29 -67Z",
      light(-22, -3, 86, "#4c4362", "#2b2843", "#0d0c1b"),
      "#987888",
    );
    oval(-8, 18, 34, 37, light(-14, 25, 43, "#786583", "#3f3857"));
    for (let i = 0; i < 3; i++) star(-8, 4 + 15 * i, 5 - i * 0.6, "#e5ae74");
    c.restore();
    c.save();
    c.translate(hx, hy + 54);
    c.rotate(0.1 * sin(5 * t) - 0.4 * fly);
    shape(
      "M34 -4 Q94 10 117 46 L89 43 L90 59 Q55 27 26 21Z",
      "#ae3328",
      "#f87841",
    );
    c.restore();
    c.save();
    c.translate(hx, hy + 51);
    shape(
      "M-55 -13 Q-12 7 53 -10 Q69 1 48 16 Q-4 34 -54 13 Q-68 2 -55 -13Z",
      light(12, 3, 58, "#ff8547", "#bb3425", "#72201c"),
      "#ff9753",
    );
    oval(26, 13, 10, 10, "#73391c");
    oval(26, 13, 8, 8, honey);
    star(26, 13, 6, "#8c451f");
    c.restore();
    // Body leans into the pickup. Eyes follow the apple before the first bite.
    const blink = max(
      peak(2.23, 0.08),
      peak(3.26, 0.07),
      nibble,
      happy,
      peak(7.68, 0.07),
    );
    c.save();
    c.translate(hx, hy);
    c.rotate(
      -0.16 * lean +
        0.09 * peak(3.48, 0.18) -
        0.08 * happy +
        0.055 * fly * sin(8 * t),
    );
    const jaw = bites.reduce(
      (n, b) => n + ease(b - 0.24, b - 0.045) * (1 - ease(b, b + 0.105)),
      0,
    );
    face(t, blink, 1 - 0.7 * lift - 0.9 * happy, jaw, happy, chew);
    c.restore();

    const tuck = reach - ease(6.53, 6.98);
    const hands = [];
    for (const side of [-1, 1]) {
      const sx = x + side * 42 - 14 * lean,
        sy = y - 94 + 18 * lean + bounce;
      const tx = mix(
        x + side * (47 + 12 * fly),
        ax + side * (32 * size + 5),
        tuck,
      );
      const ty = mix(
        y - 49 + bounce - 36 * fly - 28 * happy,
        ay + 12 * size + 17 * swallow,
        tuck,
      );
      const elbowX = (sx + tx) * 0.5 + side * 22,
        elbowY = (sy + ty) * 0.5 + 21 + 22 * lift;
      curve("#0e0d20", 25, sx, sy, elbowX, elbowY, tx, ty);
      curve("#302c49", 18, sx, sy - 2, elbowX, elbowY - 4, tx, ty - 3);
      hands.push({ tx, ty, side });
    }
    if (size > 0 && t < 6.49) {
      c.save();
      c.translate(ax, ay);
      c.rotate(angle);
      c.scale(43 * size, 43 * size);
      c.drawImage(stages[taken], -1.35, -1.52, 2.7, 2.7);
      c.restore();
    }
    for (const hand of hands)
      paw(hand.tx, hand.ty, hand.side, 1 - 0.17 * swallow * tuck);
    c.restore();
    for (const at of bites) {
      const dt = t - at;
      if (dt < 0 || dt > 0.4) continue;
      for (let i = 0; i < 13; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        c.save();
        c.globalAlpha = 1 - dt / 0.4;
        c.translate(
          mouthX + side * (16 + dt * (104 + 92 * sin(i * 13))),
          mouthY + dt * (420 * dt - 130 - 70 * cos(i * 9)),
        );
        c.rotate(dt * 15 + i * 7);
        c.fillStyle = i % 3 ? "#ffec9f" : "#e33725";
        c.fillRect(-2, -1, 4 + (i % 3), 3);
        c.restore();
      }
    }
    // Glints and motes trace the motion of the wings.
    for (let i = 0; i < 15; i++) {
      const f = (t * 1.5 + i * 0.47) % 1;
      star(
        x + cos(i * 8) * 90 + 160 * f * (turn * 2 - 1) * -1,
        y - 94 + sin(i * 7) * 69 + f * 80,
        fly * (1 - f) * 6,
        "#ffcd7c",
      );
    }
    for (let i = 0; i < 5; i++)
      star(
        hx + cos(i * 2.65) * 109,
        hy - 53 + sin(i * 2.65) * 60 - 12 * happy,
        happy * (8 + 5 * sin(i + t * 12)),
        "#ffb53c",
      );
  };
}
