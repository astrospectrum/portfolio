import "./worlds.css";

export function worlds(reduced: boolean, chime: (index: number) => void) {
  const screen = document.querySelector<HTMLElement>(".world-screen")!;
  const frames = Array.from(screen.querySelectorAll("a"));
  const items = Array.from(
    document.querySelectorAll<HTMLElement>(".world-item"),
  );
  const count = screen.querySelector<HTMLElement>(".world-count")!;
  if (!reduced)
    new IntersectionObserver(([entry]) => {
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
