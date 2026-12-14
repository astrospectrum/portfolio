// Elliptic orbits in display units. The semi-major axes are compressed to fit
// the viewport. Each orbit follows the same central force in those units.
export function orbits(clock: number) {
  const data = new Float32Array(32);
  const eccentricity = [0.206, 0.007, 0.017, 0.093, 0.049, 0.057, 0.046, 0.009];
  for (let i = 0; i < 8; i++) {
    const a = 0.129 + 0.071 * i,
      e = eccentricity[i];
    const mean =
      (2.36 * (i + 1) + (clock * 0.061) / Math.pow(a, 1.5)) % (2 * Math.PI);
    let E = mean;
    for (let n = 0; n < 4; n++)
      E -= (E - e * Math.sin(E) - mean) / (1 - e * Math.cos(E));
    const b = a * Math.sqrt(1 - e * e);
    data.set([a * (Math.cos(E) - e), b * Math.sin(E), a, e], 4 * i);
  }
  return data;
}

// Semi-Lagrangian advection and a pressure projection on a coarse velocity
// grid. The GPU carries the much finer pigment texture along this field.
export function fluid(aspect: number) {
  const w = Math.max(24, Math.round(110 * Math.min(1, aspect))),
    h = Math.max(24, Math.round(110 * Math.min(1, 1 / aspect)));
  const field = () => new Float32Array(w * h);
  let u = field(),
    v = field(),
    nextU = field(),
    nextV = field();
  const pressure = field(),
    div = field(),
    curl = field();
  const pixels = new Uint8Array(w * h * 4);
  function sample(a: Float32Array, x: number, y: number) {
    x = Math.max(0, Math.min(w - 1.001, x));
    y = Math.max(0, Math.min(h - 1.001, y));
    const k = Math.floor(x) + w * Math.floor(y),
      dx = x % 1,
      dy = y % 1;
    return (
      (a[k] * (1 - dx) + a[k + 1] * dx) * (1 - dy) +
      (a[k + w] * (1 - dx) + a[k + w + 1] * dx) * dy
    );
  }
  function step(
    dt: number,
    time: number,
    point: number[],
    motion: number[],
    down: boolean,
    swirl: number,
    flow: number,
  ) {
    const damping = Math.exp(-dt * 0.65);
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const k = x + y * w;
        const px = x - u[k] * dt * h,
          py = y - v[k] * dt * h;
        nextU[k] = sample(u, px, py) * damping;
        nextV[k] = sample(v, px, py) * damping;
      }
    [u, nextU] = [nextU, u];
    [v, nextV] = [nextV, v];
    function jet(x: number, y: number, dx: number, dy: number, r: number) {
      const radius = Math.ceil(2 * r * h);
      for (
        let j = Math.max(1, Math.floor(y * h) - radius);
        j < Math.min(h - 1, y * h + radius);
        j++
      )
        for (
          let i = Math.max(1, Math.floor(x * w) - radius);
          i < Math.min(w - 1, x * w + radius);
          i++
        ) {
          const weight = Math.exp(
            -((i - x * w) ** 2 + (j - y * h) ** 2) / (r * h) ** 2,
          );
          u[i + j * w] += dx * weight;
          v[i + j * w] += dy * weight;
        }
    }
    for (let i = 0; i < 3; i++) {
      const a = time * 0.59 + i * 2.094;
      const r = Math.min(0.23, aspect * 0.29);
      jet(
        0.5 + (r * Math.cos(a)) / aspect,
        0.5 + r * Math.sin(a),
        -Math.sin(a) * dt * flow,
        Math.cos(a) * dt * flow,
        0.085,
      );
    }
    if (down) {
      const dx = motion[0] * aspect,
        dy = motion[1];
      const impulse = Math.min(13, 0.85 / Math.max(0.001, Math.hypot(dx, dy)));
      jet(point[0], point[1], dx * impulse, dy * impulse, 0.065);
    }
    for (let k = w; k < w * (h - 1); k++)
      curl[k] = 0.5 * (v[k + 1] - v[k - 1] - u[k + w] + u[k - w]);
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const k = x + y * w;
        const dx = Math.abs(curl[k + 1]) - Math.abs(curl[k - 1]),
          dy = Math.abs(curl[k + w]) - Math.abs(curl[k - w]);
        const force =
          (dt * swirl * 14 * curl[k]) / (Math.hypot(dx, dy) + 0.00001);
        u[k] += dy * force;
        v[k] -= dx * force;
        if (x === 1 || x === w - 2) u[k] = 0;
        if (y === 1 || y === h - 2) v[k] = 0;
      }
    for (let k = w; k < w * (h - 1); k++)
      div[k] = 0.5 * (u[k + 1] - u[k - 1] + v[k + w] - v[k - w]);
    pressure.fill(0);
    for (let pass = 0; pass < 12; pass++) {
      for (let y = 1; y < h - 1; y++)
        for (let x = 1; x < w - 1; x++) {
          const k = x + y * w;
          pressure[k] =
            0.25 *
            (pressure[k + 1] +
              pressure[k - 1] +
              pressure[k + w] +
              pressure[k - w] -
              div[k]);
        }
    }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const k = x + y * w;
        if (x && y && x < w - 1 && y < h - 1) {
          u[k] = Math.max(
            -1,
            Math.min(1, u[k] - 0.5 * (pressure[k + 1] - pressure[k - 1])),
          );
          v[k] = Math.max(
            -1,
            Math.min(1, v[k] - 0.5 * (pressure[k + w] - pressure[k - w])),
          );
        }
        pixels[4 * k] = 128 + Math.round(127 * u[k]);
        pixels[4 * k + 1] = 128 + Math.round(127 * v[k]);
        pixels[4 * k + 2] = Math.min(255, Math.abs(curl[k]) * 1800);
        pixels[4 * k + 3] = 255;
      }
    return pixels;
  }
  return { w, h, step };
}
