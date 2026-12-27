import { terminal } from "./terminal";
import { scenes, type Launch, type Sound } from "./archive";
import { scene, prints } from "./scenes";
import ryukUrl from "./ryuk.png";
import "./secrets.css";
import { apple, rain, resonance } from "./visuals";
type Tone = (hz: number) => void;
let dispose = () => {};
export async function reveal(
  name: string,
  tone: Tone,
  launch: Launch,
  sound: Sound,
  origin: { x: number; y: number },
) {
  dispose();
  const calm =
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.classList.contains("lite");
  const events = new AbortController(),
    signal = events.signal;
  const box = document.createElement("dialog");
  box.id = "secret-dialog";
  box.dataset.secret = name;
  const close = document.createElement("button");
  close.className = "secret-close";
  close.textContent = "×";
  close.ariaLabel = "Close";
  let frame = 0;
  let timer = 0;
  dispose = () => {
    events.abort();
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    if (box.open) box.close();
    dispose = () => {};
    box.remove();
    window.dispatchEvent(new Event("secret-resume"));
  };
  window.addEventListener("secret-stop", dispose, { signal });
  close.onclick = dispose;

  window.addEventListener("pagehide", dispose, { signal });
  if (name === "polaroid") {
    prints(box, close, calm, signal, dispose);
    return;
  }
  if (name === "sudo" || name === "sardor") {
    box.ariaLabel =
      name === "sudo" ? "Portfolio terminal" : "A note from Sardor";
    box.addEventListener("close", dispose, { signal });
    box.onclick = (e) => {
      if (e.target === box) dispose();
    };

    function leave() {
      if (calm || name !== "sudo") return dispose();
      if (signal.aborted || box.dataset.leaving) return;
      box.dataset.leaving = "true";
      box.animate(
        [
          { opacity: 1, transform: "none" },
          { opacity: 0, transform: "scale(.7)" },
        ],
        {
          duration: 200,
          fill: "forwards",
          easing: "cubic-bezier(.5,0,.85,.45)",
        },
      ).onfinish = stopModal;
    }
    const stopModal = dispose;
    if (name === "sudo") {
      terminal(box, tone, leave, launch, sound, signal);
      close.onclick = leave;
      box.oncancel = (e) => {
        e.preventDefault();
        leave();
      };
      box.onclick = (e) => {
        if (e.target === box) leave();
      };
    } else
      box.innerHTML = `<div class="postcard"><img src="/lens/still-water.webp" alt="A shaft of light over the lake at Renessans oromgohi"><div class="paper"><div class="stamp">Renessans oromgohi &nbsp; / &nbsp; UZ</div><h2>Hey, you found this.</h2>
  <p>There’s a moment in this photo when the sun gets through the clouds and touches just one patch of water.</p>
  <p>I wanted to keep that little piece of light. Now you’ve seen it too.</p>
  <p>Thanks for taking the long way through my site.</p><div class="signed">Sardor<span>✳</span></div></div></div>`;
    box.append(close);
    document.body.append(box);
    box.showModal();
    if (name === "sudo") {
      const r = box.getBoundingClientRect();
      box.style.transformOrigin =
        origin.x * innerWidth -
        r.left +
        "px " +
        (origin.y * innerHeight - r.top) +
        "px";
    }
    box.querySelector("input")?.focus();
    tone(name === "sudo" ? 310 : 554);
    if (!calm)
      box.animate(
        [
          {
            opacity: 0,
            transform:
              name === "sudo" ? "scale(.67)" : "translateY(16px) scale(.97)",
          },
          { opacity: 1, transform: "none" },
        ],
        { duration: 380, easing: "cubic-bezier(.2,.8,.18,1)" },
      );
    return;
  }
  // A non-modal overlay lets scrolling and navigation continue underneath.
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return dispose();
  const ctx = context;
  box.className = "secret-visual";
  box.ariaLabel =
    name === "ryuk"
      ? "Ryuk rises from a portal, picks up the apple, eats it and disappears."
      : name === "matrix"
        ? "Digital rain"
        : "Resonance";
  box.append(canvas, close);
  document.body.append(box);
  box.setAttribute("open", "");
  const stop = dispose;
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        stop();
      }
    },
    { signal, capture: true },
  );
  const sprite = new Image();
  if (name === "ryuk") {
    // The moon fills the viewport. A tap dismisses it without activating
    // links hidden underneath the scene.
    canvas.onclick = stop;
    sprite.src = ryukUrl;
    try {
      await sprite.decode();
    } catch {
      stop();
      return;
    }
    if (signal.aborted) return;
  }
  if (scenes.includes(name) || name === "afterglow") {
    scene(name, box, ctx, calm, signal, stop, sound, tone);
    return;
  }
  const draw =
    name === "ryuk"
      ? apple(ctx, tone, sprite)
      : name === "matrix"
        ? rain(ctx, tone)
        : resonance(ctx, tone);
  const duration = calm
    ? 4
    : name === "ryuk"
      ? 9.7
      : name === "matrix"
        ? 12
        : 6.4;
  const pointer = { x: 0.5, y: 0.5, stamp: -20 };
  const start = performance.now();
  window.addEventListener(
    "pointermove",
    (e) => {
      pointer.x = e.clientX / innerWidth;
      pointer.y = e.clientY / innerHeight;
      pointer.stamp = (performance.now() - start) / 1000;
    },
    { signal, passive: true },
  );

  let last = -1;
  function tick(now: number) {
    const t = Math.max(0, (now - start) / 1000);
    if (t >= duration) return stop();
    if (!calm) frame = requestAnimationFrame(tick);
    if (name !== "ryuk" && t - last < 1 / 65) return;
    last = t;
    const w = innerWidth,
      h = innerHeight,
      d = Math.min(devicePixelRatio, 1.7, 2100 / Math.max(w, h));
    if (
      canvas.width !== Math.round(w * d) ||
      canvas.height !== Math.round(h * d)
    ) {
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
    }
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    box.style.opacity = calm
      ? "1"
      : String(Math.min(1, t * 8, (duration - t) * 1.5));
    draw(calm ? (name === "ryuk" ? 5.15 : 2) : t, w, h, pointer);
    ctx.restore();
  }
  tick(start);
  if (calm) {
    timer = window.setTimeout(stop, duration * 1000);
    window.addEventListener(
      "resize",
      () => {
        last = -1;
        tick(start);
      },
      { signal },
    );
  }
}
