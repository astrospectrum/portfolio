// Coordinates refer to the uncropped image at 540px wide. The viewBox scales
// them to the actual photograph, independently of the surrounding letterbox.
import annotations from "./series-guides.json";
type Guide = {
  lines: string[];
  points: number[][];
};
const guides: Record<string, Guide> = {
  ...annotations,
  "/lens/still-water.webp": {
    lines: [
      "M0 168 L35 170 110 204 173 231 211 206 252 200 323 217 420 218 540 225",
      "M0 274 Q270 265 540 279",
      "M328 405 Q338 345 336 274 L328 161",
    ],
    points: [
      [336, 274],
      [328, 161],
    ],
  },
  "/lens/bloom.webp": {
    lines: [
      "M293 720 Q296 516 275 441 L284 355",
      "M56 292 Q138 278 173 349 L284 355",
      "M299 178 L284 355 430 318",
      "M190 202 L284 355 375 461",
      "M182 412 Q149 379 173 349 Q154 317 150 288",
    ],
    points: [
      [173, 349],
      [284, 355],
    ],
  },
  "/lens/long-shadows.webp": {
    lines: [
      "M202 44 L202 315 12 405",
      "M351 87 L356 323 430 405",
      "M154 405 L284 323 299 183",
      "M300 183 L481 405",
      "M265 405 L289 321",
    ],
    points: [
      [300, 183],
      [284, 323],
    ],
  },
  "/lens/blue-hour.webp": {
    lines: [
      "M0 101 Q128 177 196 182 L225 199",
      "M540 124 L469 143 440 177 396 202 378 205",
      "M194 210 L300 194 341 197",
      "M239 302 L239 231 278 231 278 170",
      "M335 343 L345 0",
    ],
    points: [
      [278, 198],
      [339, 198],
    ],
  },
  "/lens/silhouette.webp": {
    lines: [
      "M0 273 L40 264 76 230 127 202 167 171 216 161 303 184 351 151",
      "M169 338 L169 252 302 252",
      "M159 225 Q160 181 183 180 L248 172 C285 171 292 243 251 248 L172 248 Q159 247 159 225",
      "M393 345 L418 0",
      "M279 207 L351 207",
    ],
    points: [
      [219, 211],
      [315, 207],
      [403, 207],
    ],
  },
};

// Retain the original pixels around the selected tone. Fade other tones into
// a contrasting monochrome print. The nearest few percent set the feather radius,
// so a small patch of blue remains visible even in a mostly neutral shot.
function isolate(
  source: ImageData,
  hex: string,
  context: CanvasRenderingContext2D,
) {
  const rgb = parseInt(hex.slice(1), 16);
  const r = rgb >> 16,
    g = (rgb >> 8) & 255,
    b = rgb & 255;
  const pixels = source.data;
  const output = context.createImageData(source.width, source.height);
  const dst = output.data;
  const histogram = new Uint32Array(256);
  for (let i = 0; i < pixels.length; i += 4) {
    const dr = pixels[i] - r,
      dg = pixels[i + 1] - g,
      db = pixels[i + 2] - b;
    const distance = Math.sqrt(0.3 * dr * dr + 0.5 * dg * dg + 0.2 * db * db);
    dst[i + 3] = distance;
    histogram[dst[i + 3]]++;
  }
  let radius = 0,
    count = 0;
  while (count < (pixels.length / 4) * 0.035) count += histogram[radius++];
  // Lift the surrounding print for shadow selections instead of burying
  // the silhouette against a second dark surface.
  const dark = 0.21 * r + 0.72 * g + 0.07 * b < 88;
  // Keep deep blacks and clipped whites together with their near-neutral
  // swatch so silhouettes and highlights read as shapes, not outlines.
  const neutral = Math.max(r, g, b) - Math.min(r, g, b) < 16;
  const extreme = Math.min(Math.max(r, g, b), 255 - Math.min(r, g, b));
  const inner = Math.max(8, radius, neutral && extreme <= 32 ? extreme : 0),
    feather = Math.max(12, inner * 0.6);
  for (let i = 0; i < pixels.length; i += 4) {
    const t = Math.max(0, Math.min(1, (dst[i + 3] - inner) / feather));
    const fade = t * t * (3 - 2 * t);
    const gray =
      (pixels[i] * 0.21 + pixels[i + 1] * 0.72 + pixels[i + 2] * 0.07) * 0.24;
    dst[i] = gray + (dark ? 131 : 5);
    dst[i + 1] = gray + (dark ? 128 : 5);
    dst[i + 2] = gray + (dark ? 123 : 6);
    dst[i + 3] = 255 * fade;
  }
  context.putImageData(output, 0, 0);
}

export function shotOverlay(
  dialog: HTMLDialogElement,
  toggle: HTMLButtonElement,
) {
  const photo = dialog.querySelector("img")!;
  const layer = document.createElement("figure");
  layer.className = "shot-overlay";
  layer.setAttribute("aria-hidden", "true");
  const canvas = document.createElement("canvas");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  layer.append(canvas, svg);
  photo.after(layer);
  let source: ImageData | undefined;
  let selected: HTMLButtonElement | undefined;
  let frame = 0;
  function position() {
    if (!photo.naturalWidth) return;
    const style = getComputedStyle(photo);
    const left = parseFloat(style.paddingLeft),
      top = parseFloat(style.paddingTop);
    const w = photo.clientWidth - left - parseFloat(style.paddingRight);
    const h = photo.clientHeight - top - parseFloat(style.paddingBottom);
    const scale = Math.min(w / photo.naturalWidth, h / photo.naturalHeight);
    const width = photo.naturalWidth * scale,
      height = photo.naturalHeight * scale;
    Object.assign(layer.style, {
      left: photo.offsetLeft + left + (w - width) / 2 + "px",
      top: photo.offsetTop + top + (h - height) / 2 + "px",
      width: width + "px",
      height: height + "px",
    });
    svg.setAttribute(
      "viewBox",
      "0 0 540 " + (540 * photo.naturalHeight) / photo.naturalWidth,
    );
  }
  const resize = new ResizeObserver(position);
  function paint() {
    if (!selected || !photo.complete || !photo.naturalWidth) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    if (!source) {
      const scale = Math.min(
        1,
        720 / Math.max(photo.naturalWidth, photo.naturalHeight),
      );
      canvas.width = Math.round(photo.naturalWidth * scale);
      canvas.height = Math.round(photo.naturalHeight * scale);
      ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
      source = ctx.getImageData(0, 0, canvas.width, canvas.height);
    }
    isolate(source, selected.dataset.hex!, ctx);
    layer.classList.add("isolating");
  }
  function loaded() {
    position();
    paint();
  }
  function highlight(button?: HTMLButtonElement) {
    cancelAnimationFrame(frame);
    selected?.classList.remove("previewing");
    selected = button;
    if (selected) {
      selected.classList.add("previewing");
      frame = requestAnimationFrame(paint);
    } else layer.classList.remove("isolating");
  }
  function trace(active: boolean) {
    toggle.setAttribute("aria-pressed", String(active));
    toggle.querySelector("span")!.textContent = active ? "Hide" : "Trace";
    layer.classList.toggle("tracing", active);
  }
  toggle.onclick = () => {
    highlight();
    trace(!layer.classList.contains("tracing"));
  };
  function clear() {
    resize.disconnect();
    photo.removeEventListener("load", loaded);
    highlight();
    trace(false);
    source = undefined;
    canvas.width = canvas.height = 0;
    layer.hidden = true;
  }
  clear();
  return {
    clear,
    open(src: string) {
      const guide = guides[src];
      toggle.hidden = !guide;
      layer.hidden = false;
      svg.replaceChildren();
      if (guide) {
        // All paths are local annotations, never model-generated markup.
        svg.innerHTML =
          guide.lines
            .map(
              (line, i) =>
                `<path pathLength="1" d="${line}" style="--delay:${i * 85}ms"/>`,
            )
            .join("") +
          guide.points
            .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6"/>`)
            .join("");
      }
      resize.observe(photo);
      resize.observe(dialog);
      photo.addEventListener("load", loaded);
      position();
    },
    bind(button: HTMLButtonElement, hex: string) {
      button.dataset.hex = hex;
      // Some mobile browsers dispatch a MouseEvent for touch-generated clicks.
      let touch = false;
      button.onpointerdown = (e) => {
        touch = e.pointerType !== "mouse";
      };
      button.onpointercancel = () => {
        touch = false;
      };
      button.onpointerenter = (e) => {
        if (e.pointerType === "mouse") highlight(button);
      };
      button.onpointerleave = (e) => {
        if (e.pointerType === "mouse" && selected === button) highlight();
      };
      button.onfocus = () => {
        if (!touch && button.matches(":focus-visible")) highlight(button);
      };
      button.onblur = () => {
        if (selected === button) highlight();
      };
      button.addEventListener("click", (event) => {
        if (touch && event.detail > 0)
          highlight(selected === button ? undefined : button);
        touch = false;
      });
    },
  };
}
