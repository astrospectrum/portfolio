export const count = 15500;
export type GravityInput = {
  zoom: number;
  mouse: number[];
  knobs: number[];
  down: boolean;
  mode: boolean;
};
export function gravity() {
  const data = new Float32Array(count * 2),
    vel = new Float32Array(data.length);
  let seedValue = 98765;
  function random() {
    seedValue = (Math.imul(seedValue, 1664525) + 1013904223) >>> 0;
    return seedValue / 4294967296;
  }
  function seed(i: number) {
    const a = random() * 2 * Math.PI,
      r = 0.09 + 0.36 * random(),
      speed = Math.sqrt((0.026 * r * r) / Math.pow(r * r + 0.001, 1.5));
    data[i] = Math.cos(a) * r;
    data[i + 1] = Math.sin(a) * r;
    vel[i] = -Math.sin(a) * speed;
    vel[i + 1] = Math.cos(a) * speed;
  }
  for (let i = 0; i < data.length; i += 2) seed(i);
  let pending = 0;
  return (
    elapsed: number,
    w: number,
    h: number,
    state: GravityInput,
    packed: Float32Array<ArrayBuffer>,
  ) => {
    pending += elapsed;
    const dt = 1 / 120;
    const t = Math.min(1, Math.max(0, (h / w - 0.65) / 0.67));
    const unit =
      Math.min(w * (0.58 + 0.36 * t * t * (3 - 2 * t)), h * 0.95) * state.zoom;
    const mx = ((state.mouse[0] - 0.5) * w) / unit,
      my = ((state.mouse[1] - 0.55 - 0.045 * t * t * (3 - 2 * t)) * h) / unit;
    const [strength, friction, pull] = state.knobs;
    const drag = Math.exp(-friction * friction * dt * 0.17);
    // Fixed symplectic steps keep close passes stable on slower displays.
    while (pending >= dt) {
      pending -= dt;
      for (let i = 0; i < data.length; i += 2) {
        const x = data[i],
          y = data[i + 1],
          r2 = x * x + y * y + 0.001;
        const k = (dt * (0.004 + strength * 0.044)) / (r2 * Math.sqrt(r2));
        const dx = mx - x,
          dy = my - y,
          d = dx * dx + dy * dy + 0.005;
        const f = state.down
          ? ((state.mode ? -1 : 1) * dt * (0.02 + pull * 0.2)) /
            (d * Math.sqrt(d))
          : 0;

        data[i] += dt * (vel[i] = (vel[i] - x * k + dx * f) * drag);
        data[i + 1] += dt * (vel[i + 1] = (vel[i + 1] - y * k + dy * f) * drag);
        if (r2 > 1.1 || r2 < 0.00108) seed(i);
      }
    }
    for (let i = 0; i < data.length; i += 2) {
      packed[2 * i] = data[i];
      packed[2 * i + 1] = data[i + 1];
      packed[2 * i + 2] = vel[i];
      packed[2 * i + 3] = vel[i + 1];
    }
    return packed;
  };
}
