import { reduced } from "../preferences";
export function playground(dialog: HTMLDialogElement) {
  const deck = dialog.querySelector<HTMLElement>("#instruments")!,
    stage = dialog.querySelector<HTMLElement>("#installation")!;
  function control(label: string, action: () => void, parent = deck) {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = action;
    parent.append(b);
    return b;
  }
  function tabs(labels: string[], change: (n: number) => void) {
    const buttons = labels.map((label, n) =>
      control(label, () => {
        buttons.forEach((b, i) => (b.ariaPressed = String(i === n)));
        change(n);
      }),
    );
    buttons[0].click();
  }

  const canvas = document.createElement("canvas");
  stage.append(canvas);
  const c = canvas.getContext("2d")!;
  let x = 0.5,
    y = 0.5,
    mode = 0,
    down = false,
    frame = 0,
    time = 0,
    last = 0,
    paused = reduced;
  const dots = Array.from({ length: 1150 }, () => [
    Math.random(),
    Math.random(),
    0,
    0,
  ]);
  const mask = document.createElement("canvas");
  mask.width = 800;
  mask.height = 350;
  const brush = mask.getContext("2d")!;
  brush.font = "700 200px sans-serif";
  brush.fillText("LIGHT", 90, 246);
  const pixels = brush.getImageData(0, 0, 800, 350).data,
    points: number[][] = [];
  for (let i = 0; i < pixels.length; i += 4)
    if (pixels[i + 3] > 128)
      points.push([((i / 4) % 800) / 800, Math.floor(i / 3200) / 350]);
  function render(now: number) {
    frame = 0;
    if (!dialog.open || document.hidden) return;
    const delta = Math.min(2, (now - last) / 16.67);
    last = now;
    time += delta * 0.016;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== w * 2 || canvas.height !== h * 2) {
      canvas.width = w * 2;
      canvas.height = h * 2;
    }
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.fillStyle = mode === 2 ? "#11101224" : "#111012";
    c.fillRect(0, 0, w, h);
    dots.forEach((p, i) => {
      const a = i * 2.39996 + time * 0.22,
        r = Math.sqrt(i / dots.length) * 0.44;
      let [u, v] =
        mode === 0
          ? points[(i * 137) % points.length]
          : mode === 1
            ? [0.5 + (r * Math.cos(a) * h) / w, 0.5 + r * Math.sin(a)]
            : mode === 2
              ? [
                  i / 1150,
                  0.5 +
                    0.22 * Math.sin(i * 0.014 + time) +
                    0.12 * Math.cos(i * 0.047 - time * 2),
                ]
              : [
                  0.5 + 0.42 * Math.cos(a * 3 + time),
                  0.5 + 0.39 * Math.sin(a * 2),
                ];
      const dx = u - x,
        dy = v - y,
        k = (down ? 0.075 : -0.012) / (dx * dx + dy * dy + 0.024);
      u += dx * k;
      v += dy * k;
      if (paused) {
        p[0] = u;
        p[1] = v;
      } else
        for (const j of [0, 1]) {
          p[j + 2] =
            (p[j + 2] + ((j ? v : u) - p[j]) * 0.052 * delta) * 0.8 ** delta;
          p[j] += p[j + 2] * delta;
        }
      c.fillStyle = i % 4 ? "#fff2dc" : "#ff722d";
      c.fillRect(p[0] * w, p[1] * h, 1.85, 1.85);
    });
    if (!paused && !document.hidden) frame = requestAnimationFrame(render);
  }
  function update() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(render);
  }
  tabs(["Typography", "Gravity", "Flow", "Harmonics"], (i) => {
    mode = i;
    update();
  });
  const toggle = control(paused ? "Play" : "Pause", () => {
    paused = !paused;
    toggle.textContent = paused ? "Play" : "Pause";
    update();
  });
  canvas.onpointermove = (e) => {
    const r = canvas.getBoundingClientRect();
    x = (e.clientX - r.left) / r.width;
    y = (e.clientY - r.top) / r.height;
    if (paused) update();
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    down = true;
    update();
  };
  canvas.onlostpointercapture = () => {
    down = false;
    update();
  };
  document.addEventListener("visibilitychange", update);
  window.addEventListener("resize", update);

  dialog.onclose = () => {
    cancelAnimationFrame(frame);
    document.removeEventListener("visibilitychange", update);
    window.removeEventListener("resize", update);
    deck.replaceChildren();
    stage.replaceChildren();
  };
}
