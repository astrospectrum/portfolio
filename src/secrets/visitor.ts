type Brush = CanvasRenderingContext2D;
const { PI, sin, cos, exp, min, max } = Math;
import { halo, mix, portal, smooth } from "./night";
export const appleRadius = 92;

// Each bite cuts a scalloped edge through the peel, leaving a sliver of flesh.
function bitten(fruit: HTMLCanvasElement, count: number) {
  const result = document.createElement("canvas");
  result.width = result.height = 440;
  const ctx = result.getContext("2d")!;
  ctx.drawImage(fruit, 0, 0);
  for (let bite = 0; bite < count; bite++) {
    const cut = new Path2D();
    const side = bite === 0 ? 1 : -1;
    // Leave one continuous piece in the palm, even when the fruit turns.
    cut.moveTo(220 + side * 210, 20);
    cut.lineTo(220 + side * 210, 218);
    for (let i = 0; i < 4; i++) {
      const x = 220 + side * (178 - i * 53);
      const y = 228 + 26 * sin(i * 0.95) - 10 * i + 36 * bite;
      cut.quadraticCurveTo(x, y + 42, x - side * 30, y);
    }
    cut.lineTo(220 - side * 40, 20);
    cut.closePath();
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
  ctx.clearRect(0, 0, 440, 100);
  return result;
}

// Rig coordinates refer to the original 979 × 1600 illustration. Rasterize
// each cutout once so the frame loop only transforms textured joints.
function rig(source: HTMLImageElement) {
  // Mask the white sticker backing between individual spikes. Keep the
  // painted highlights on the face, collar, belt and wrist jewellery.
  const ink = document.createElement("canvas");
  ink.width = source.naturalWidth;
  ink.height = source.naturalHeight;
  const mask = ink.getContext("2d", { willReadFrequently: true })!;
  mask.drawImage(source, 0, 0);
  const frame = mask.getImageData(0, 0, ink.width, ink.height);
  const rgba = frame.data;
  for (let y = 0; y < ink.height; y++) {
    for (let x = 0; x < ink.width; x++) {
      const i = (y * ink.width + x) * 4;
      if (!rgba[i + 3] || rgba[i] < 134) continue;
      if (
        (y > 200 && y < 253 && x > 398 && x < 524) ||
        (y >= 253 &&
          y < 445 &&
          x > 310 &&
          x < 650 &&
          (y < 365 || (x > 339 && x < 601)) &&
          (y < 401 || (x > 389 && x < 546))) ||
        (y > 596 && y < 810 && x > 368 && x < 682 && (x < 621 || y > 647)) ||
        (y > 889 && y < 963 && x > 157 && x < 232) ||
        (y > 1093 && y < 1130 && ((x > 174 && x < 216) || (x > 810 && x < 856)))
      )
        continue;
      const light = min(rgba[i], rgba[i + 1], rgba[i + 2]);
      rgba[i + 3] *= 1 - smooth((light - 133) / 102);
    }
  }
  mask.putImageData(frame, 0, 0);
  // A thin rim light follows the actual silhouette as the shoulders move.
  const light = document.createElement("canvas");
  light.width = ink.width;
  light.height = ink.height;
  const edge = light.getContext("2d")!;
  edge.fillStyle = "#fe6d61";
  edge.fillRect(0, 0, light.width, light.height);
  edge.globalCompositeOperation = "destination-out";
  edge.drawImage(ink, 2, 3);
  mask.globalCompositeOperation = "source-atop";
  mask.globalAlpha = 0.48;
  mask.drawImage(light, 0, 0);
  function cut(x: number, y: number, w: number, h: number, outline: string) {
    const piece = document.createElement("canvas");
    piece.width = w;
    piece.height = h;
    const ctx = piece.getContext("2d")!;
    ctx.translate(-x, -y);
    ctx.clip(new Path2D(outline));
    ctx.drawImage(ink, 0, 0);
    return (c: Brush) => c.drawImage(piece, x, y);
  }
  return {
    body: cut(
      210,
      150,
      573,
      1450,
      "M240 330 L380 233 L405 320 L454 389 L527 330 L550 225 L603 200 L756 287 L722 393 L648 471 L584 509 L583 569 L666 694 L760 844 L782 1600 L211 1600 L302 1213 L282 1122 L301 1061 L288 1001 L270 962 L247 947 L247 901 L218 806 L218 685 L331 421 Z",
    ),
    rightMantle: cut(
      560,
      140,
      419,
      352,
      "M562 229 L663 141 H979 V492 L813 468 L765 384 L698 391 L616 325 L605 290Z",
    ),
    rightArm: cut(
      670,
      316,
      260,
      926,
      "M677 344 L793 317 L832 466 L929 548 V1239 H739 L742 1093 L778 970 L782 663 L760 566 L704 432Z",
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
      "M322 0 H642 V178 L586 219 L556 286 L534 335 L495 379 L448 379 L417 351 L378 305 L355 214 L318 150 Z",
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
    return (grip: number) => {
      c.save();
      c.translate(wx, wy);
      c.rotate(angle);
      c.translate(-200, -923);
      c.beginPath();
      c.rect(120, 850, 200, 390 - 150 * grip);
      c.clip();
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
  const palm = new Path2D(
    "M-44 -57 Q-64 -29 -53 23 Q-45 66 -13 85 L33 68 Q52 45 44 -20 L16 -40Z",
  );
  const palmShade = new Path2D(
    "M-38 -44 Q-56 -25 -39 30 L-17 60 Q-25 16 -12 2 L-17 25 Q-3 6 -2 -34 L-10 -50Z",
  );
  const claw = new Path2D(
    "M-21 -31 Q-36 -7 -16 13 L9 28 Q28 33 47 15 L21 17 L1 2 L-4 -24 Z",
  );
  const knuckle = new Path2D(
    "M-21 -26 L-12 -22 L-12 -5 L9 22 L-17 9 Q-28 -4 -21 -26Z",
  );
  return (t: number) => {
    const ease = (a: number, b: number) => smooth((t - a) / (b - a));
    const peak = (at: number, w: number) => exp(-(((t - at) / w) ** 2));
    while (nextCue < cues.length && cues[nextCue][0] <= t) {
      if (t - cues[nextCue][0] < 0.14) tone(cues[nextCue][1]);
      nextCue++;
    }
    const rise = ease(1.94, 3.29),
      sink = ease(7.84, 9.1);
    const presence = rise - sink;
    const gate = ease(1.65, 2.36) - ease(8.86, 9.54);
    const lean = ease(3.22, 4.08) - ease(4.33, 5.14);
    const grab = ease(3.34, 4.02),
      lift = ease(4.27, 5.13);
    const grip = ease(4.01, 4.24) - ease(6.8, 7.32);
    const release = ease(6.9, 7.78);
    const swallow = ease(6.58, 6.76);
    const chomp = bites.reduce((n, b) => n + peak(b, 0.116), 0);
    const jaw = bites.reduce(
      (n, b) =>
        n +
        ease(b - 0.23, b - 0.04) * (1 - ease(b - 0.016, b + 0.07)) +
        0.38 * peak(b + 0.2, 0.078),
      0,
    );
    const bite = bites.filter((b) => t >= b).length;
    const recoil = bites.reduce((n, b) => n + peak(b + 0.09, 0.084), 0);
    const look = peak(7.46, 0.23);
    const burst = peak(2.69, 0.44) - peak(8.51, 0.38);
    const turn =
      -0.15 * lean -
      0.08 * peak(4.92, 0.27) +
      0.023 * sin(t * 4) +
      0.06 * burst +
      0.083 * peak(7.72, 0.34);
    const dip =
      11 * sin(t * 3.6) - 9 * chomp + 13 * recoil + 29 * peak(7.1, 0.18);
    const altitude =
      presence *
      (1372 +
        232 * lift -
        260 * lean +
        dip +
        68 * peak(3.18, 0.23) +
        53 * peak(7.92, 0.23));
    const depth = 0.53 + 0.47 * presence;
    c.translate(-restX, 0);
    const world = c.getTransform();
    portal(c, t, gate, false);
    c.save();
    c.translate(restX, 0);
    c.scale(1, 0.13);
    c.globalAlpha *= 1 - lift;
    halo(c, 0, 0, 125, "#100315be");
    c.restore();
    c.save();
    // The near lip hides the feet while the body rises and recedes.
    c.beginPath();
    c.rect(-1600, -2600, 4100, 2600 - 27 * gate);
    if (gate > 0) c.ellipse(490, -27, 457 * gate, 52 * gate, 0, 0, PI * 2);
    c.clip();
    c.translate(490 - 50 * lean + 72 * burst, 620 * depth - altitude);
    c.scale(depth, depth);
    c.rotate(turn);
    c.translate(-490, -620);
    // Convert the stationary apple back to the moving skeleton's coordinates.
    const ground = new DOMPoint(restX, restY).matrixTransform(
      c.getTransform().inverse().multiply(world),
    );
    c.globalAlpha *= ease(1.96, 2.39) - ease(8.73, 9.11);
    // The free arm drifts behind the shoulders and balances the reach.
    c.save();
    c.translate(731, 381);
    c.rotate(
      0.036 * sin(t * 3.5) -
        0.17 * lean +
        0.16 * burst -
        0.09 * peak(4.83, 0.33),
    );
    c.translate(-731, -381);
    parts.rightArm(c);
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
    // A small overlap keeps the collar closed while the head turns.
    joint(464, 310, 113);
    parts.body(c);
    const hold = grab - release;
    const contact = mix(chomp, 1, ease(6.51, 6.72));
    const targetX = mix(332 + 35 * sin((t - 5.09) * 4.7), 464, contact);
    const targetY = mix(535 + 35 * recoil, 428, contact) - 38 * swallow;
    const arc = sin(PI * lift);
    const ax = mix(ground.x, targetX, lift) - 108 * arc;
    const ay = mix(ground.y, targetY, lift) - 26 * arc;
    const palmX = mix(195 + 18 * sin(t * 4) - 42 * burst, ax - 43 * lift, hold);
    const palmY = mix(
      1093 + 13 * sin(t * 4),
      ay + lift * (46 + 54 * swallow),
      hold,
    );
    const wristAngle =
      0.11 * (1 - hold) - 2.01 * (lift - release) - 0.08 * chomp + 0.19 * arc;
    const hand = arm(palmX, palmY, wristAngle);

    for (const side of [-1, 1]) {
      const x = side < 0 ? 333 : 638;
      c.save();
      c.translate(x, 317);
      c.rotate(
        side *
          (0.04 * sin(t * 4.7 + side * 0.4) +
            0.09 * lean +
            0.18 * burst -
            0.055 * recoil),
      );
      c.translate(-x, -317);
      (side < 0 ? parts.mantle : parts.rightMantle)(c);
      c.restore();
    }
    // Tilt toward the apple, then meet the viewer's eye before leaving.
    c.save();
    c.translate(470 - 6 * chomp, 390 + 14 * chomp + 10 * lean - 9 * recoil);
    c.rotate(
      0.12 * lean +
        0.052 * sin(t * 3) -
        0.07 * chomp +
        0.19 * peak(7.21, 0.23) -
        0.056 * look,
    );
    c.translate(-470, -390);
    joint(465, 363, 44);
    c.fillStyle = "#210918";
    c.beginPath();
    c.ellipse(468, 380 + 19 * jaw, 39, 16 + 24 * jaw, 0, 0, 2 * PI);
    c.fill();
    c.save();
    c.translate(0, 31 * jaw);
    parts.chin(c);
    c.restore();
    parts.head(c);
    c.globalCompositeOperation = "lighter";
    for (const eye of [431, 504]) {
      halo(c, eye, 308, 38 + 29 * chomp + 43 * look, "#ff2600a6");
      const gaze =
        (1 - lift) * ease(2.55, 3.29) + lift * (1 - contact) * (1 - swallow);
      halo(c, eye - 5 * gaze, 308 + 5 * gaze, 11, "#fff599");
      if (look > 0.01) {
        c.save();
        c.translate(eye, 308);
        c.scale(1, 0.045);
        c.globalAlpha *= look;
        halo(c, 0, 0, 127, "#ff411abf");
        c.restore();
      }
    }
    c.restore();

    const eatScale =
      1 -
      0.16 * lift -
      0.1 * ease(5.42, 5.6) -
      0.12 * ease(6.1, 6.3) -
      0.62 * swallow;
    const spin =
      -0.08 - turn + lift * (-0.24 + 0.94 * ease(5.52, 5.98)) + 0.18 * chomp;
    hand(grip);
    if (grip > 0) {
      c.save();
      c.translate(palmX, palmY);
      c.rotate(wristAngle);
      c.globalAlpha *= grip;
      c.fillStyle = "#050711";
      c.fill(palm);
      c.fillStyle = "#455c72";
      c.fill(palmShade);
      c.restore();
    }
    c.save();
    c.globalAlpha = 1;
    // Cancel the body's perspective until the fingers carry the apple away.
    drawFruit(ax, ay, spin, eatScale / depth, bite);
    c.restore();
    if (grip > 0) {
      c.save();
      c.translate(palmX, palmY);
      c.rotate(wristAngle);
      c.globalAlpha *= grip;
      for (let i = 0; i < 3; i++) {
        c.save();
        c.translate(-44 + 12 * i, 6 + 22 * i);
        c.rotate(-0.32 + 0.23 * i + 0.5 * (1 - grip) - 0.24 * swallow);
        c.scale(1 - i * 0.1, 1);
        c.fillStyle = "#060812";
        c.fill(claw);
        c.strokeStyle = "#30465c";
        c.lineWidth = 2;
        c.stroke(claw);
        c.fillStyle = "#425974";
        c.fill(knuckle);
        c.restore();
      }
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
        c.beginPath();
        c.ellipse(0, 0, 3 + (i % 4), 2 + (i % 2), 0, 0, 2 * PI);
        c.fill();
        c.restore();
      }
      c.restore();
    }
    c.restore();
    portal(c, t, gate, true);
  };
}
