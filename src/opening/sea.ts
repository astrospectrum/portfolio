// Project rows of broken crests onto a shallow plane. The bright strip
// follows the viewer, while the distant edge stays fixed to the sun.
export function sea(dialog: HTMLDialogElement, reduced: boolean) {
  const canvas = dialog.querySelector("canvas")!;
  const context = canvas.getContext("2d");
  if (!context) return;
  const ctx = context;
  const start = Number(dialog.dataset.revealStart) || performance.now();
  let width = 0,
    height = 0,
    frame = 0,
    previous = -100,
    aim = 0,
    offset = 0;
  // Stable phases keep the individual glints continuous across frames.
  const glints = Array.from({ length: 640 }, () => ({
    x: Math.random() - 0.5,
    depth: Math.random(),
    phase: Math.random() * Math.PI * 2,
  }));
  function draw(now: number) {
    if (!reduced) frame = requestAnimationFrame(draw);
    // The glints are behind an opaque veil at the start of the mountain
    // reveal, and behind the ridge once its fade finishes.
    if (dialog.classList.contains("mountain-opening") && !reduced) {
      const elapsed = now - start;
      if (elapsed < 360) return;
      if (elapsed > 2400) {
        cancelAnimationFrame(frame);
        return;
      }
    }
    const follow = 1 - Math.exp(-Math.min(now - previous, 64) / 525);
    previous = now;
    const t = now * 0.00065;
    offset += (aim - offset) * follow;
    // Only the reflection band changes between frames.
    ctx.clearRect(0, height * 0.54 - 5, width, height * 0.17 + 10);
    const radius = Math.min(
      width * (width > height ? 0.07 : 0.17),
      height * (width > height ? 0.115 : 0.1),
    );
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = "#ff9d52";
    for (const { x, depth, phase } of glints) {
      const d = depth * depth;
      const shimmer = Math.sin(t * 2 + phase);
      const center = width * 0.5 + offset * radius * d * 0.6;
      const spread = radius * (2.1 + depth);
      const length = (1 + shimmer * 0.65) * radius * (0.03 + 0.18 * depth);
      ctx.globalAlpha =
        (0.45 + shimmer * 0.32) * (1 - d) ** 2 * (1 - Math.abs(x) * 2);
      ctx.fillRect(
        center + x * spread - length * 0.5,
        height * (0.54 + 0.17 * d) + shimmer * d * 3,
        length,
        0.65,
      );
    }
    ctx.globalCompositeOperation = "source-over";
  }
  const observer = new ResizeObserver(() => {
    const ratio = Math.min(1.5, devicePixelRatio);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    cancelAnimationFrame(frame);
    previous = -100;
    draw(0);
  });
  observer.observe(canvas);
  dialog.onpointermove = (e) => (aim = e.clientX / width - 0.5);
  dialog.addEventListener(
    "close",
    () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      dialog.onpointermove = null;
      canvas.width = canvas.height = 0;
    },
    { once: true },
  );
}
