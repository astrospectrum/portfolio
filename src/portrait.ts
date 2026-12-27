import { reduced } from "./preferences";
export function portraits() {
  const gallery = document.querySelector<HTMLElement>(".portraits")!;
  const area = gallery.querySelector<HTMLElement>(".portrait-frame")!;
  const photos = Array.from(area.querySelectorAll("img"));
  const label = gallery.querySelector("figcaption span")!;
  let index = 0;
  let wanted = 0;

  function show(i: number) {
    photos[index].hidden = true;
    index = i;
    photos[index].hidden = false;
    if (!reduced)
      photos[index].animate(
        [
          { opacity: 0.52, scale: 1.04 },
          { opacity: 1, scale: 1 },
        ],
        { duration: 360, easing: "ease-out" },
      );
    label.textContent = `Portrait ${index + 1} of ${photos.length}`;
  }
  async function advance(step: number) {
    wanted = (wanted + step + photos.length) % photos.length;
    const next = wanted;
    const img = photos[next];
    if (!img.hasAttribute("src") && img.dataset.src) img.src = img.dataset.src;
    img.loading = "eager";
    try {
      await img.decode();
    } catch {
      if (next === wanted) wanted = index;
      return;
    }
    if (next === wanted) show(next);
  }
  gallery
    .querySelectorAll<HTMLButtonElement>("button.circle")
    .forEach((b, i) => (b.onclick = () => advance(i ? 1 : -1)));
  gallery.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      advance(e.key === "ArrowLeft" ? -1 : 1);
    }
  };
  let start: PointerEvent | undefined;
  area.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    start = e;
    area.setPointerCapture(e.pointerId);
  };
  area.onpointermove = (e) => {
    if (!start || reduced) return;
    const x = e.clientX - start.clientX;
    area.style.transform =
      "translateX(" +
      Math.tanh(x / 270) * 48 +
      "px) rotate(" +
      Math.tanh(x / 160) * 6 +
      "deg)";
  };
  function release(e: PointerEvent) {
    if (!start) return;
    const x = e.clientX - start.clientX,
      y = e.clientY - start.clientY;
    if (e.type === "pointerup" && Math.abs(x) > Math.max(36, Math.abs(y) * 1.3))
      void advance(x > 0 ? -1 : 1);
    area.style.removeProperty("transform");
    start = undefined;
  }
  area.onpointerup = area.onpointercancel = release;
}
