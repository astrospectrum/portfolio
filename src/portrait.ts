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
    label.textContent =
      "Frame " +
      String(index + 1).padStart(2, "0") +
      " / " +
      String(photos.length).padStart(2, "0");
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
  let start: Touch | undefined;
  area.ontouchstart = (e) => {
    start = e.touches.length === 1 ? e.touches[0] : undefined;
  };
  area.ontouchend = (e) => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.clientX,
      dy = e.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.35))
      advance(dx > 0 ? -1 : 1);
    start = undefined;
  };
}
