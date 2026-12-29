import { isolate } from "./isolate";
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
  let worker: Worker | undefined;
  let revision = 0;
  let failed = false;
  function fallback() {
    failed = true;
    worker?.terminate();
    worker = undefined;
    paint();
  }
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
    const hex = selected.dataset.hex!;
    const scale = Math.min(
      1,
      720 / Math.max(photo.naturalWidth, photo.naturalHeight),
    );
    const width = Math.round(photo.naturalWidth * scale);
    const height = Math.round(photo.naturalHeight * scale);
    if (
      !failed &&
      typeof OffscreenCanvas !== "undefined" &&
      typeof createImageBitmap === "function"
    ) {
      if (worker) {
        worker.postMessage({ hex, revision });
        return;
      }
      try {
        const task = new Worker(
          new URL("./isolate.worker.ts", import.meta.url),
          { type: "module" },
        );
        worker = task;
        task.onerror = (event) => {
          event.preventDefault();
          if (task === worker) fallback();
        };
        task.onmessage = ({ data }) => {
          if (task !== worker || revision !== data.revision || !selected)
            return;
          if (data.error) return fallback();
          if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
          }
          ctx.putImageData(data.mask, 0, 0);
          layer.classList.add("isolating");
        };
        void createImageBitmap(photo)
          .then((bitmap) => {
            if (worker !== task) return bitmap.close();
            task.postMessage(
              { bitmap, width, height, hex: selected?.dataset.hex, revision },
              [bitmap],
            );
          })
          .catch(() => {
            if (task === worker) fallback();
          });
        return;
      } catch {
        return fallback();
      }
    }
    if (!source) {
      canvas.width = width;
      canvas.height = height;
      ctx.drawImage(photo, 0, 0, width, height);
      source = ctx.getImageData(0, 0, width, height);
    }
    ctx.putImageData(isolate(source, hex), 0, 0);
    layer.classList.add("isolating");
  }
  function loaded() {
    position();
    paint();
  }
  function highlight(button?: HTMLButtonElement) {
    revision++;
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
    worker?.terminate();
    worker = undefined;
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
