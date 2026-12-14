export function study(
  images: HTMLImageElement[],
  reduced: boolean,
  initial = 0,
) {
  const canvas = document.querySelector<HTMLCanvasElement>(".study canvas")!;
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const slider = document.querySelector("input")!;
  const names = ["01 / Fault line", "02 / Solstice", "03 / Gravity"];
  let index = initial,
    visible = false,
    raf = 0,
    x = -1,
    y = -1;
  let points: Float32Array = new Float32Array();
  let pixels: ImageData;
  function sample() {
    const image = images[index];
    if (!image.naturalWidth) return;
    const w = (canvas.width = Math.min(
      1600,
      Math.floor(canvas.clientWidth * 1.5),
    ));
    const h = (canvas.height = Math.round(
      (w * canvas.clientHeight) / canvas.clientWidth,
    ));
    const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
    ctx.drawImage(
      image,
      w - image.naturalWidth * scale,
      h - image.naturalHeight * scale,
      image.naturalWidth * scale,
      image.naturalHeight * scale,
    );
    pixels = ctx.getImageData(0, 0, w, h);
    const data = [];
    for (let j = 0; j < h; j += 2)
      for (let i = 0; i < w; i += 2) {
        const k = (i + j * w) * 4,
          r = pixels.data[k],
          g = pixels.data[k + 1],
          b = pixels.data[k + 2];
        const edge = Math.abs(r - pixels.data[Math.max(0, k - 12)]);
        if (Math.random() > 0.13 + edge / 80 + (r - g) / 135 + (240 - r) / 460)
          continue;
        data.push(i, j, r, g, b, Math.random() - 0.5, Math.random() - 0.5);
      }
    points = new Float32Array(data);
    request();
  }
  function request() {
    if (visible && !raf) raf = requestAnimationFrame(draw);
  }
  function draw(t: number) {
    raf = 0;
    if (!visible || !pixels) return;
    const { width: w, height: h, data } = pixels;
    const background = new Uint32Array(data.buffer);
    background.fill(0xff100f0e);
    const strength = Number(slider.value) ** 2 * 0.00006 * h;
    const time = reduced ? 0 : t * 0.001;
    for (let i = 0; i < points.length; i += 7) {
      const px = points[i],
        py = points[i + 1],
        dx = px - x * w,
        dy = py - y * h;
      const force =
        Math.max(0, 1 - (dx * dx + dy * dy) / (0.045 * h * h)) ** 2 * 2;
      const drift =
        strength * (0.55 + 0.42 * Math.sin(time + px * 0.01 + py * 0.008));
      const a = Math.round(px + dx * force + points[i + 5] * drift);
      const b = Math.round(py + dy * force + points[i + 6] * drift);
      if (a < 0 || a >= w - 1 || b < 0 || b >= h - 1) continue;
      const k = b * w + a;
      const color =
        0xff000000 |
        (points[i + 4] << 16) |
        (points[i + 3] << 8) |
        points[i + 2];
      background[k] = color;
      if (points[i + 2] - points[i + 3] > 50 || points[i + 6] > 0.36)
        background[k + 1] = background[k + w] = background[k + w + 1] = color;
    }
    ctx.putImageData(pixels, 0, 0);
    if (!reduced && strength) request();
  }
  canvas.onpointermove = (e) => {
    x = e.offsetX / canvas.clientWidth;
    y = e.offsetY / canvas.clientHeight;
    request();
  };
  canvas.onpointerleave = () => {
    x = y = -1;
    request();
  };
  slider.oninput = request;
  document.querySelectorAll<HTMLButtonElement>(".study button").forEach(
    (button, i) =>
      (button.onclick = () => {
        index = (index + (i ? 1 : 2)) % 3;
        document.querySelector("#title")!.textContent = names[index];
        sample();
      }),
  );
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) sample();
  }).observe(canvas);
  new ResizeObserver(() => {
    if (visible) sample();
  }).observe(canvas);
  images.forEach((img) =>
    img.addEventListener("load", () => {
      if (visible) sample();
    }),
  );
}
