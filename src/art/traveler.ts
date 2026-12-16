// All trails use the same scale in painting space. Each pair is a surveyed
// foothold on the ridge, road, pier, terrace or bridge, in normalized UVs.
const paths = [
  [
    [0.35, 0.786],
    [0.415, 0.75],
    [0.49, 0.699],
    [0.55, 0.69],
    [0.59, 0.69],
  ],
  [
    [0.45, 0.711],
    [0.5, 0.722],
    [0.56, 0.756],
    [0.65, 0.813],
    [0.71, 0.846],
  ],
  [
    [0.3, 0.677],
    [0.7, 0.677],
  ],
  [
    [0.35, 0.738],
    [0.44, 0.729],
    [0.54, 0.737],
    [0.63, 0.765],
  ],
  [
    [0.24, 0.817],
    [0.34, 0.79],
    [0.42, 0.775],
    [0.5, 0.77],
    [0.6, 0.775],
    [0.72, 0.794],
  ],
];
const start = [0.416, 0.549, 0.48, 0.457, 0.411];
const speed = 0.158;
const height = 0.101;
export function ground(scene: number, time: number) {
  const x = start[scene] + speed * time;
  const points = paths[scene];
  let i = 1;
  while (i < points.length - 1 && x > points[i][0]) i++;
  const [ax, ay] = points[i - 1],
    [bx, by] = points[i];
  const slope = (by - ay) / (bx - ax);
  return { x, y: ay + (x - ax) * slope, slope: slope / 1.5 };
}
export const bodyHeight = height;

// A stride is measured in world distance. The boot stays planted during
// stance and the knee is solved from two fixed-length segments on each leg.
export const spriteSize = 288;
export function traveler() {
  const sprite = document.createElement("canvas");
  sprite.width = spriteSize;
  sprite.height = spriteSize;
  const c = sprite.getContext("2d")!;
  c.setTransform(2, 0, 0, 2, 144, 238);
  c.lineJoin = "round";
  c.lineCap = "round";
  function path(
    d: string,
    fill: string | CanvasGradient,
    outline = "",
    width = 1,
  ) {
    const p = new Path2D(d);
    c.fillStyle = fill;
    c.fill(p);
    if (outline) {
      c.strokeStyle = outline;
      c.lineWidth = width;
      c.stroke(p);
    }
  }
  function stroke(d: string, color: string, w: number) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke(new Path2D(d));
  }
  const coat = c.createLinearGradient(-18, 0, 12, 0);
  coat.addColorStop(0, "#610f16");
  coat.addColorStop(0.36, "#b41c13");
  coat.addColorStop(0.76, "#ef3617");
  coat.addColorStop(1, "#ff8332");
  const ink = "#2a1820";
  return (distance: number, slope: number, time: number) => {
    c.clearRect(-72, -119, 144, 144);
    const cycle = (distance * speed * 1.5) / (height * 0.79) + 0.055;
    const beat = cycle * Math.PI * 2;
    const swing = Math.cos(beat),
      rise = Math.sin(beat) ** 2;
    const hip = -46 - rise * 2.65;
    const wind = Math.sin(time * 2.8 + beat * 0.5) * 3;
    function leg(far: boolean) {
      const t = (cycle + (far ? 0.5 : 0)) % 1;
      const u = Math.max(0, (t - 0.56) / 0.44);
      const lift = Math.sin(u * Math.PI);
      const ankleX = 79 * (0.28 - t + u * u * (3 - 2 * u));
      const ankleY = -4 + ankleX * slope - 11 * lift;
      const dx = ankleX,
        dy = ankleY - hip;
      const bend = Math.sqrt(
        Math.max(0, 24.6 ** 2 / (dx * dx + dy * dy) - 0.25),
      );
      const kneeX = dx * 0.5 + dy * bend,
        kneeY = hip + dy * 0.5 - dx * bend;
      const thigh = "M0 " + hip + "L" + kneeX + " " + kneeY;
      const shin = "M" + kneeX + " " + kneeY + "L" + ankleX + " " + ankleY;
      stroke(thigh, far ? "#201822" : "#352934", 9);
      stroke(shin, ink, 6.8);
      stroke(shin, far ? "#271c23" : "#58342b", 4);
      c.save();
      c.translate(ankleX, ankleY);
      c.rotate(Math.atan(slope) + lift * (1 - u) * 0.88);
      path("M-3 -8L3 -8L4 -1Q12 0 10 3L-4 4Z", "#21161a");
      stroke("M-3 3L9 2.5", "#b26a3d", 1);
      c.restore();
    }
    leg(true);
    leg(false);
    c.save();
    c.translate(0, hip);
    // Back arm, loose scarf, flared coat and near arm swing in opposite phase.
    const hand = 9 + 15 * swing;
    stroke("M5 -32 Q" + (hand * 0.7 + 8) + " -13 " + hand + " -2", ink, 7);
    stroke(
      "M5 -32 Q" + (hand * 0.7 + 8) + " -13 " + hand + " -5",
      "#a52818",
      6,
    );
    path(
      `M0 -34 Q-12 ${-40 + wind} -28 -33 T-61 ${-29 - wind} Q-48 -22 -32 -29 T0 -30`,
      "#cf2115",
      "#831a15",
      0.65,
    );
    path(
      `M-6 -34 Q3 -40 9 -30 L10 -10 L${15 + 4 * swing} 15 Q-4 ${22 + rise} -30 ${13 + wind} Q-15 4 -12 -10 Z`,
      coat,
      "#49151a",
      1.1,
    );
    path("M-12 -10L-24 14L-14 16L-4 -8L-9 15L0 17L3 -8Z", "#81121a99");
    stroke("M7 -16L11 11", "#ffaf57", 1.35);
    path("M-15 -29Q-11 -32 -4 -29L-8 -5Q-12 -3 -20 -7Z", "#532a22", ink, 1.6);
    stroke("M-17 -22L-8 -20M-16 -26L-18 -10", "#ad6836", 1.4);
    c.save();
    c.translate(-3, -29);
    c.rotate(swing * 0.47);
    stroke("M0 0L-2 16L3 31", ink, 8);
    stroke("M0 0L-2 16L3 27", "#b42114", 7);
    stroke("M2 0L0 16L4 24", "#fa4e1b", 2);
    c.restore();
    c.translate(4, -39);
    path("M-6 -7L6 -6L8 0L6 0L5 5L-4 5Z", "#a05b34", ink);
    path("M-9 -5Q-6 -13 4 -7L1 2L-5 6L-10 3Z", ink);
    path(
      "M-9 -7L-6 -13Q-2 -16 5 -13L8 -6L16 -4Q1 -1 -15 -5Z",
      "#81502f",
      ink,
      1.2,
    );
    stroke("M-6 -13Q-2 -15 5 -13L7 -8M6 -6L14 -4", "#ffbd6a", 1.5);
    stroke("M-8 -7L6 -6", "#351c21", 2.5);
    path("M-12 3Q-1 7 5 4L6 9L-9 11Z", "#ff4b1b", "#821816");
    c.restore();
    return sprite;
  };
}
