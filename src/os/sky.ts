import { timeZone } from "./system";
// Each digit has five rows of three cells. Draw joined vertical strokes for
// a crisp, slightly condensed station clock.
const patterns = [
  "75557",
  "26227",
  "71747",
  "71717",
  "55711",
  "74717",
  "74757",
  "71111",
  "75757",
  "75717",
];
function clockFace(value: string) {
  const paths = [...value]
    .map((c, i) => {
      const x = i * 8 - (i > 2 ? 4 : 0);
      if (c === ":") return "M" + x + " 3h2v2h-2zM" + x + " 7h2v2h-2z";
      return [...patterns[Number(c)]]
        .map((r, row) =>
          [4, 2, 1]
            .map((bit, col) => {
              if (!(Number(r) & bit)) return "";
              const h = row % 2 === 1 ? 3 : 2;
              const y = [0, 2, 5, 7, 10][row];
              return "M" + (x + col * 2) + " " + y + "h2v" + h + "h-2z";
            })
            .join(""),
        )
        .join("");
    })
    .join("");
  return (
    '<svg viewBox="0 0 34 12" fill="currentColor" aria-hidden="true"><path d="' +
    paths +
    '"/></svg>'
  );
}
export function updateTime(local: boolean) {
  const options = { timeZone: local ? undefined : timeZone };
  const now = new Date();
  const time = now.toLocaleTimeString("en-GB", {
    ...options,
    hour: "2-digit",
    minute: "2-digit",
  });
  const digits = document.querySelector("time")!;
  if (digits.dateTime !== time) {
    digits.dateTime = time;
    digits.innerHTML = clockFace(time) + `<span class="sr-only">${time}</span>`;
  }
  document.querySelector("#date")!.textContent = now.toLocaleDateString(
    "en-US",
    { ...options, weekday: "long", month: "long", day: "numeric" },
  );
  document.querySelector("#zone")!.textContent =
    (local ? "Local" : "Tashkent") + "  " + time;
}

export function sky(canvas: HTMLCanvasElement) {
  const g = canvas.getContext("2d")!;
  const stars = Array.from({ length: 96 }, () => ({
    x: Math.random(),
    y: Math.random(),
    s: Math.random(),
    phase: Math.random() * 6.28,
  }));
  let frame = 0,
    burst = 0;
  const resize = () => {
    canvas.width = Math.ceil(innerWidth / 2);
    canvas.height = Math.ceil(innerHeight / 2);
  };
  resize();
  window.addEventListener("resize", resize);
  let timer = 0;
  function paint(now: number) {
    // Match the original 40ms minimum without polling on every refresh.
    timer = window.setTimeout(() => {
      frame = requestAnimationFrame(paint);
    }, 38);
    const w = canvas.width,
      h = canvas.height,
      t = now / 1000;
    g.clearRect(0, 0, w, h);
    g.fillStyle = "#fffade";
    for (const s of stars) {
      const x = Math.floor(s.x * w),
        y = Math.floor(s.y * h * 0.44);
      g.globalAlpha =
        (0.54 + 0.42 * Math.cos(s.phase + t * 1.6)) * (1 - s.y * 0.86);
      g.fillRect(x, y, 1, 1);
      if (s.s > 0.9 && g.globalAlpha > 0.51) {
        g.fillRect(x - 1, y, 3, 1);
        g.fillRect(x, y - 1, 1, 3);
      }
    }
    // A moving, tapered meteor trail drawn on the same pixel grid.
    for (let i = 0; i < (now < burst ? 20 : 1); i++) {
      const v = i ? (t + i * 1.37) % 2.3 : t % 11;
      if (v > 1) continue;
      for (let n = 0; n < 42; n++) {
        const k = v - n * 0.005;
        g.globalAlpha = Math.max(0, Math.sin(k * Math.PI)) * (1 - n / 42);
        g.fillRect(
          Math.floor(w * (i ? (i * 0.58) % 1.2 : 0.82) - k * 109),
          Math.floor(h * (i ? (i * 0.23) % 1 : 0.08) + k * 46),
          2,
          1,
        );
      }
    }
    g.globalAlpha = 1;
  }
  let enabled = false;
  function sync() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    if (enabled && !document.hidden) frame = requestAnimationFrame(paint);
  }
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pageshow", sync);
  return {
    animate(on: boolean) {
      enabled = on;
      sync();
      g.clearRect(0, 0, canvas.width, canvas.height);
    },
    shower() {
      burst = performance.now() + 8200;
    },
  };
}
