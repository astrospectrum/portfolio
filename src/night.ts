import { homeLayout } from "./home-layout";
export function nightSky(reduced: boolean) {
  const sky = document.querySelector<HTMLElement>(".night-view")!;
  const canvas = sky.querySelector("canvas")!;
  const wish = sky.querySelector<HTMLButtonElement>("#wish")!;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const c = ctx;
  let w = 0,
    h = 0,
    frame = 0,
    visible = false,
    last = 0;
  type Point = { x: number; y: number };
  const pointer = { x: -1000, y: -1000 };
  const target = { ...pointer };
  let touchUntil = 0;
  const stars: (Point & { size: number; light: number; phase: number })[] = [];
  const meteors: (Point & { start: number })[] = [];
  // A wish leaves the three strokes of Sardor’s mark in the sky.
  const signature = [
    [1, 0],
    [0.25, 0],
    [0.08, 0.24],
    [0.32, 0.5],
    [0.71, 0.5],
    [0.92, 0.76],
    [0.77, 1],
    [0, 1],
  ];
  let wished = -Infinity;
  const still = document.createElement("canvas");
  const field = still.getContext("2d")!;
  function resize() {
    if (!visible) return;
    w = sky.clientWidth;
    h = sky.clientHeight;
    const density = Math.min(devicePixelRatio, 2, Math.sqrt(2100000 / (w * h)));
    canvas.width = still.width = Math.round(w * density);
    canvas.height = still.height = Math.round(h * density);
    c.scale(density, density);
    field.scale(density, density);
    stars.length = 0;
    let seed = 1187;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // Cache faint stars. Only the brighter ones need individual animation.
    for (let i = 0; i < (w * h) / 310; i++) {
      const x = random(),
        y = random() * 0.74;
      const weight = 1 - Math.max(0, (y - 0.4) * 3);
      if ((y > 0.33 && x > 0.7) || weight <= 0) continue;
      const size = random() ** 4 * 1.12 + 0.32;
      const light = (0.28 + 0.64 * random()) * weight;
      if (size > 1.0) {
        stars.push({ x: x * w, y: y * h, size, light, phase: random() * 6.28 });
      } else {
        field.fillStyle = "rgba(214,231,255," + light + ")";
        field.beginPath();
        field.arc(x * w, y * h, size, 0, Math.PI * 2);
        field.fill();
      }
    }
    draw(performance.now());
  }
  const glow = document.createElement("canvas");
  glow.width = glow.height = 128;
  const brush = glow.getContext("2d")!;
  const halo = brush.createRadialGradient(64, 64, 0, 64, 64, 64);
  halo.addColorStop(0, "#fff6d8");
  halo.addColorStop(0.16, "#afd5ff8a");
  halo.addColorStop(1, "#77afff00");
  brush.fillStyle = halo;
  brush.fillRect(0, 0, 128, 128);
  function sparkle(x: number, y: number, r: number) {
    c.drawImage(glow, x - r * 8, y - r * 8, r * 16, r * 16);
    c.fillStyle = "white";
    c.fillRect(x - 0.45, y - r * 3, 0.9, r * 6);
    c.fillRect(x - r * 3, y - 0.45, r * 6, 0.9);
  }
  // The sky starts at the top of the contact chapter. Reuse the shared
  // layout snapshot for stars, taps and pointer tracking.
  const skyTop = () => homeLayout().bounds.get("contact")!.top - scrollY;
  function draw(now: number) {
    const reveal = reduced
      ? 1
      : Math.min(
          1,
          Math.max(0, 1 - skyTop() / innerHeight),
        );
    const time = now * 0.001;
    if (touchUntil && now > touchUntil) {
      target.x = target.y = -1000;
      touchUntil = 0;
    }
    pointer.x += (target.x - pointer.x) * 0.24;
    pointer.y += (target.y - pointer.y) * 0.24;
    c.clearRect(0, 0, w, h);
    c.save();
    c.globalAlpha = reveal;
    c.drawImage(still, 0, (reveal - 1) * h * 0.12, w, h);
    c.translate(0, (reveal - 1) * h * 0.22);
    let prev: Point | undefined;
    let connected = 0;
    for (const star of stars) {
      const { x, y, phase, size, light } = star;
      const distance = Math.hypot(x - pointer.x, y - pointer.y);
      const attraction = Math.max(0, 1 - distance / Math.min(w * 0.28, 156));
      const a = x + (pointer.x - x) * attraction * 0.19;
      const b = y + (pointer.y - y) * attraction * 0.19;
      const flicker = 0.72 + 0.28 * Math.sin(time * 1.5 + phase);
      c.globalAlpha = reveal * Math.min(1, light * flicker + attraction);
      if (attraction > 0.18 && connected++ < 8) {
        if (prev && Math.hypot(a - prev.x, b - prev.y) < 135) {
          c.strokeStyle = "#c5dfff77";
          c.lineWidth = 0.8;
          c.beginPath();
          c.moveTo(prev.x, prev.y);
          c.lineTo(a, b);
          c.stroke();
        }
        prev = { x: a, y: b };
      }
      c.fillStyle = phase < 1 ? "#ffcf9f" : "#e6f1ff";
      c.beginPath();
      c.arc(a, b, size * 0.8 + attraction, 0, Math.PI * 2);
      c.fill();
      if (attraction > 0.15 || (size > 1.35 && light > 0.6))
        sparkle(a, b, size + attraction * 1.4);
    }
    const age = (now - wished) / 1000;
    if (age > 0.55 && age < 4.5) {
      const size = Math.min(w * 0.14, h * 0.18, 128);
      const opacity = Math.min(1, (4.5 - age) / 1.4);
      c.save();
      c.translate(w * 0.56 - size / 2, h * 0.27 - size * 0.42);
      c.strokeStyle = "#f9cf9eaa";
      c.lineWidth = 1;
      for (const [i, [x, y]] of signature.entries()) {
        const progress = Math.min(1, (age - 0.55) * 6 - i);
        if (progress <= 0) break;
        c.globalAlpha = opacity * progress;
        const [px, py] = signature[Math.max(0, i - 1)];
        c.beginPath();
        c.moveTo(px * size, py * size * 0.84);
        c.lineTo(
          (px + (x - px) * progress) * size,
          (py + (y - py) * progress) * size * 0.84,
        );
        c.stroke();
        sparkle(x * size, y * size * 0.84, 1.9 + (1 - progress) * 1.5);
      }
      c.restore();
    }
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i],
        t = (now - m.start) / 1250;
      if (t > 1) {
        meteors.splice(i, 1);
        continue;
      }
      if (t < 0) continue;
      const travel = Math.min(w * 0.78, 800),
        x = m.x + travel * (0.5 - t),
        y = m.y + travel * (t - 0.5) * 0.31;
      const tail = travel * 0.38;
      c.globalAlpha = Math.sin(Math.PI * t) ** 2;
      const streak = c.createLinearGradient(x, y, x + tail, y - tail * 0.31);
      streak.addColorStop(0, "#fff8ca");
      streak.addColorStop(0.16, "#ff9f77");
      streak.addColorStop(1, "#ffc9cc00");
      c.strokeStyle = streak;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + tail, y - tail * 0.31);
      c.stroke();
      sparkle(x, y, 3.5);
    }
    c.restore();
  }
  function loop(t: number) {
    if (
      !visible ||
      document.hidden ||
      reduced ||
      document.querySelector("dialog:modal")
    ) {
      frame = 0;
      return;
    }
    if (t - last > 30 || meteors.length) {
      draw(t);
      last = t;
    }
    frame = requestAnimationFrame(loop);
  }
  function wake() {
    if (!frame && !reduced && visible) frame = requestAnimationFrame(loop);
  }
  new ResizeObserver(resize).observe(sky);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && (w !== sky.clientWidth || h !== sky.clientHeight)) resize();
    wake();
  }).observe(sky);
  document.addEventListener("visibilitychange", wake);
  document.addEventListener("close", wake, true);
  window.addEventListener("secret-resume", wake);
  if (reduced) return;
  wish.hidden = false;
  const shoot = (x: number, y: number) => {
    if (meteors.length >= 4) return;
    meteors.push({ x, y, start: performance.now() });
    wake();
  };
  wish.onclick = () => {
    wished = performance.now();
    shoot(w * 0.56, h * 0.27);
    wish
      .querySelector("svg")!
      .animate(
        [
          { rotate: "0deg" },
          { rotate: "180deg", scale: 1.45 },
          { rotate: "360deg" },
        ],
        { duration: 950 },
      );
  };
  function track(e: PointerEvent) {
    target.x = e.clientX;
    target.y = e.clientY - skyTop();
    if (pointer.x < 0) Object.assign(pointer, target);
    touchUntil = e.pointerType === "mouse" ? 0 : performance.now() + 1150;
  }
  sky.onpointerdown = sky.onpointermove = track;
  sky.onpointerleave = () => {
    if (!touchUntil) target.x = target.y = pointer.x = pointer.y = -1000;
  };
  sky.onclick = (e) => {
    if ((e.target as Element).closest("button,a")) return;
    wished = performance.now();
    shoot(
      e.clientX,
      Math.min(e.clientY - skyTop(), h * 0.47),
    );
  };
}
