import { changeFrame } from "./frame-motion";
import { reduced } from "./preferences";
export function portraits() {
  const gallery = document.querySelector<HTMLElement>(".portraits")!;
  const area = gallery.querySelector<HTMLElement>(".portrait-frame")!;
  const photos = Array.from(area.querySelectorAll("img"));
  const label = gallery.querySelector("figcaption span")!;
  const strip = gallery.querySelectorAll<HTMLButtonElement>(
    ".portrait-strip button",
  );
  let index = 0;
  let wanted = 0;

  function updateBackdrop() {
    const thumb = strip[index].querySelector("img")!;
    if (thumb.currentSrc)
      area.style.setProperty(
        "--portrait-backdrop",
        `url("${thumb.currentSrc}")`,
      );
  }
  strip.forEach((button) => {
    button.querySelector("img")!.addEventListener("load", updateBackdrop);
  });
  updateBackdrop();

  function show(i: number, direction: number) {
    if (i === index) return;
    const old = photos[index];
    photos.forEach((photo) => photo.getAnimations().forEach((a) => a.cancel()));
    old.style.removeProperty("transform");
    old.hidden = true;
    strip[index].removeAttribute("aria-current");
    index = i;
    updateBackdrop();
    strip[index].setAttribute("aria-current", "true");
    const image = photos[index];
    image.hidden = false;
    if (!reduced) changeFrame(old, image, direction);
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
    if (next === wanted) show(next, Math.sign(step));
  }
  gallery
    .querySelectorAll<HTMLButtonElement>("button.circle")
    .forEach((b, i) => (b.onclick = () => advance(i ? 1 : -1)));
  strip.forEach((button, i) => (button.onclick = () => advance(i - wanted)));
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
    const drag = Math.tanh(x / 140);
    photos[index].style.transform =
      `translateX(${drag * 4}%) scale(${1 - Math.abs(drag) * 0.08})`;
  };
  function release(e: PointerEvent) {
    if (!start) return;
    const x = e.clientX - start.clientX,
      y = e.clientY - start.clientY;
    if (e.type === "pointerup" && Math.abs(x) > Math.max(36, Math.abs(y) * 1.3))
      void advance(x > 0 ? -1 : 1);
    const photo = photos[index];
    if (photo.style.transform) {
      photo.animate(
        [{ transform: photo.style.transform }, { transform: "none" }],
        {
          duration: 360,
          easing: "cubic-bezier(.19,1,.22,1)",
        },
      );
      photo.style.removeProperty("transform");
    }
    start = undefined;
  }
  area.onpointerup = area.onpointercancel = release;
}
