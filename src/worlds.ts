import {profile} from "./profile";

export function worlds(reduced: boolean, chime: (index: number) => void) {
  const screen = document.querySelector<HTMLElement>(".world-screen")!;
  profile();
  const updateLab = reduced ? undefined : livePreviews(screen);
  const frames = Array.from(screen.querySelectorAll("a"));
  const items = Array.from(
    document.querySelectorAll<HTMLElement>(".world-item"),
  );
  const count = screen.querySelector<HTMLElement>(".world-count")!;
  let visible = false;
  if (!reduced)
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updateLab?.(visible && frames[active].classList.contains("world-lab"));
      screen.style.setProperty(
        "--drift",
        entry.isIntersecting ? "running" : "paused",
      );
    }).observe(screen);
  let active = 0;
  function show(index: number) {
    const next = (index + frames.length) % frames.length;
    if (active === next) return;
    const previous = frames[active];
    const incoming = frames[next];
    for (const [i, frame] of frames.entries()) {
      frame.getAnimations().forEach((fx) => fx.cancel());
      frame.inert = i !== next;
      frame.classList.toggle("current", i === next);
      items[i].classList.toggle("current", i === next);
      items[i]
        .querySelector("button")!
        .setAttribute("aria-pressed", String(i === next));
    }
    count.textContent = "0" + (next + 1) + " / 0" + frames.length;
    if (!reduced) {
      const forward = next > active;
      const timing = { duration: 710, easing: "cubic-bezier(.19,.86,.23,1)" };
      previous.animate(
        [
          { opacity: 1, transform: "scale(1)" },
          { opacity: 0.3, transform: "scale(1.09)" },
        ],
        timing,
      );
      incoming.animate(
        [
          {
            clipPath: forward ? "inset(100% 0 0)" : "inset(0 0 100%)",
            filter: "brightness(1.35) blur(5px)",
            transform: "scale(1.15)",
          },
          {
            clipPath: "inset(0 0 0)",
            filter: "brightness(1) blur(0px)",
            transform: "scale(1)",
          },
        ],
        timing,
      );
      chime(next % 3);
    }
    active = next;
    updateLab?.(visible && incoming.classList.contains("world-lab"));
  }
  items.forEach((item, i) => {
    item.onpointerenter = (e) => {
      if (e.pointerType === "mouse") show(i);
    };
    item.addEventListener("focusin", () => show(i));
    const button = item.querySelector("button")!;
    let pointer = "";
    button.onpointerdown = (event) => {
      pointer = event.pointerType;
    };
    button.onpointerup = (event) => { if(event.pointerType === "touch") show(i); };
    button.onclick = (event) => {
      if (event.detail && pointer === "mouse") frames[i].click();
      else show(i);
    };
  });
  let start: PointerEvent | undefined;
  let dragged = false;
  screen.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    start = e;
    dragged = false;
    frames[active].setPointerCapture(e.pointerId);
  };
  screen.onpointercancel = () => (start = undefined);
  screen.onpointerup = (e) => {
    if (e.pointerId !== start?.pointerId) return;
    const dx = e.clientX - start.clientX;
    dragged =
      Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(e.clientY - start.clientY);
    if (dragged) show(active - Math.sign(dx));
    start = undefined;
  };
  screen.onclick = (e) => {
    if (dragged && e.detail) e.preventDefault();
  };
}

function livePreviews(screen: HTMLElement) {
  const desktop = screen.querySelector<HTMLElement>(".desk")!;
  desktop.onpointermove = (e) => {
    if (e.pointerType !== "mouse") return;
    const rect = desktop.getBoundingClientRect();
    desktop.style.setProperty(
      "--tx",
      ((e.clientX - rect.left) / rect.width - 0.5) * 22 + "%",
    );
    desktop.style.setProperty(
      "--ty",
      ((e.clientY - rect.top) / rect.height - 0.5) * 32 + "px",
    );
  };
  desktop.onpointerleave = () => {
    desktop.style.removeProperty("--tx");
    desktop.style.removeProperty("--ty");
  };
  const canvas = screen.querySelector("canvas")!;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const particles = Array.from(
    { length: matchMedia("(max-width:600px)").matches ? 280 : 420 },
    (_, i) => {
      const angle = i * 2.4,
        r = 0.065 + Math.random() * 0.42,
        speed = Math.sqrt(0.018 / r);
      return {
        x: r * Math.cos(angle),
        y: r * Math.sin(angle),
        vx: -speed * Math.sin(angle),
        vy: speed * Math.cos(angle),
        warm: i % 4 !== 0,
      };
    },
  );
  let aimX = 0,
    aimY = 0,
    x = 0,
    y = 0,
    last = 0,
    frame = 0;
  canvas.onpointermove = (e) => {
    const rect = canvas.getBoundingClientRect();
    aimX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.28;
    aimY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.22;
  };
  canvas.onpointerleave =
    canvas.onpointercancel =
    canvas.onpointerup =
      () => {
        aimX = aimY = 0;
      };
  function draw(now: number) {
    const c = ctx!;
    if (now - last < 1000 / 45) {
      frame = requestAnimationFrame(draw);
      return;
    }
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    const width = Math.min(
      1200,
      Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)),
    );
    if (!width) return;
    if (canvas.width !== width) {
      canvas.width = width;
      canvas.height = Math.round(width / 1.65);
    }
    const h = canvas.height;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "#090809";
    c.fillRect(0, 0, width, h);
    c.translate(width / 2, h / 2);
    c.rotate(-0.28);
    c.scale(width, width * 0.52);
    x += (aimX - x) * dt * 3;
    y += (aimY - y) * dt * 3;
    for (const p of particles) {
      const dx = x - p.x,
        dy = y - p.y,
        r = Math.hypot(dx, dy);
      const force = (0.018 * dt) / Math.pow(r * r + 0.0007, 1.5);
      p.vx += dx * force;
      p.vy += dy * force;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (r > 0.68 || r < 0.03) {
        const a = Math.random() * Math.PI * 2;
        p.x = 0.42 * Math.cos(a);
        p.y = 0.42 * Math.sin(a);
        p.vx = -0.21 * Math.sin(a);
        p.vy = 0.21 * Math.cos(a);
      }
      c.strokeStyle = p.warm ? "#ff884bd9" : "#fff6eddf";
      c.lineWidth = 0.0024;
      c.beginPath();
      c.moveTo(p.x, p.y);
      c.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04);
      c.stroke();
    }
    c.translate(x, y);
    c.scale(1, 1 / 0.52);
    const glow = c.createRadialGradient(0, 0, 0.026, 0, 0, 0.165);
    glow.addColorStop(0, "#fff3c6");
    glow.addColorStop(0.035, "#ff6014");
    glow.addColorStop(0.25, "#ff450044");
    glow.addColorStop(1, "#ff450000");
    c.fillStyle = glow;
    c.fillRect(-0.17, -0.17, 0.34, 0.34);
    c.fillStyle = "#090809";
    c.beginPath();
    c.arc(0, 0, 0.026, 0, Math.PI * 2);
    c.fill();
    frame = requestAnimationFrame(draw);
  }
  let active = false;
  function sync() {
    cancelAnimationFrame(frame);
    if (active && !document.hidden) frame = requestAnimationFrame(draw);
  }
  document.addEventListener("visibilitychange",sync);
  return (playing: boolean) => {
    active=playing;
    sync();
  };
}
