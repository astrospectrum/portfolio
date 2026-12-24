import { shotOverlay } from "./shot-overlay";
import saved from "./shot-cache.json";
import "./shot.css";

type Analysis = {
  palette: string[];
  lighting: string;
  composition: string;
  technicalNote: string;
};
type Shot = {
  src: string;
  title: string;
  exifData?: Partial<
    Record<"aperture" | "shutterSpeed" | "iso" | "focalLength", string | number>
  >;
};
const prepared: Record<string, { analysis: Analysis }> = saved;
const requests = new Map<string, Promise<Analysis>>();
function valid(value: Analysis) {
  return (
    Array.isArray(value?.palette) &&
    [4, 5].includes(value.palette.length) &&
    value.palette.every((hex) => /^#[a-f0-9]{6}$/i.test(hex)) &&
    [value.lighting, value.composition, value.technicalNote].every(
      (v) => typeof v === "string" && v.trim(),
    )
  );
}
function analyze({ src, exifData = {} }: Shot): Promise<Analysis> {
  const key = "shot:v2:" + src + JSON.stringify(exifData);
  const pending = requests.get(key);
  if (pending) return pending;
  try {
    const cached = JSON.parse(sessionStorage.getItem(key) || "null");
    if (valid(cached)) return Promise.resolve(cached);
  } catch {
    /* Private browsing can disable storage. */
  }
  const request = fetch("/api/analyze-shot", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imageUrl: src, exifData }),
    signal: AbortSignal.timeout(16000),
  })
    .then(async (response) => {
      if (!response.ok) throw new Error(String(response.status));
      const data = await response.json();
      if (!valid(data)) throw new Error("Invalid analysis");
      try {
        sessionStorage.setItem(key, JSON.stringify(data));
      } catch {}
      return data;
    })
    .catch((error) => {
      requests.delete(key);
      throw error;
    });
  requests.set(key, request);
  return request;
}

export function shotAnalyzer(
  dialog: HTMLDialogElement,
  toolbar: HTMLElement,
  onOpen?: () => void,
) {
  const trigger = document.createElement("button");
  trigger.className = "shot-toggle";
  trigger.type = "button";
  trigger.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5"/><circle cx="12" cy="12" r="4"/></svg>Analyze Shot';
  trigger.title = "View the lighting, composition and palette";
  const panel = document.createElement("section");
  panel.id = "shot-analysis";
  panel.hidden = true;
  panel.setAttribute("aria-label", "AI shot analysis");
  panel.innerHTML = `<div class="shot-head"><div><small>Between Code &amp; Light　/　AI</small><h2></h2></div><button type="button" aria-label="Close analysis">×</button></div>
  <div class="shot-body" tabindex="0" role="region" aria-label="Analysis details">
    <div class="shot-status" role="status"></div>
    <button type="button" class="shot-retry">Try again</button>
    <div class="shot-result">
      <h3>Color palette</h3><div class="shot-colors"></div>
      <div class="shot-copy" role="status">Tap to highlight & copy a color</div>
      <h3 class="shot-geometry"><button type="button" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 20 20"><path d="M2 15 8 5l5 6 5-8"/><circle cx="8" cy="5" r="2"/></svg>Composition geometry<span aria-hidden="true">Trace</span></button><span>Composition geometry</span></h3><p></p>
      <h3>Lighting &amp; mood</h3><p></p>
      <h3>Technical note</h3><p></p>
    </div>
  </div>`;
  const scan = document.createElement("i");
  scan.className = "shot-scan";
  scan.setAttribute("aria-hidden", "true");
  scan.hidden = true;
  toolbar.append(trigger);
  dialog.append(scan, panel);
  trigger.setAttribute("aria-controls", panel.id);
  trigger.setAttribute("aria-expanded", "false");
  const close = panel.querySelector("button")!;
  const retry = panel.querySelector<HTMLButtonElement>(".shot-retry")!;
  const status = panel.querySelector<HTMLElement>(".shot-status")!;
  const result = panel.querySelector<HTMLElement>(".shot-result")!;
  const copy = panel.querySelector<HTMLElement>(".shot-copy")!;
  const colors = panel.querySelector<HTMLElement>(".shot-colors")!;
  const geometry = panel.querySelector<HTMLButtonElement>(
    ".shot-geometry button",
  )!;
  const overlay = shotOverlay(dialog, geometry);
  let photo: Shot;
  let generation = 0;
  function hide(restore = false) {
    generation++;
    overlay.clear();
    panel.hidden = scan.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (restore) trigger.focus({ preventScroll: true });
  }
  async function show() {
    const current = ++generation;
    onOpen?.();
    panel.querySelector("h2")!.textContent = photo.title;
    const ready = prepared[photo.src]?.analysis;
    panel.hidden = false;
    scan.hidden = !!ready;
    retry.hidden = result.hidden = true;
    status.classList.remove("shot-ready");
    status.textContent = ready ? "" : "Analyzing light and composition…";
    panel.querySelector(".shot-body")!.scrollTop = 0;
    trigger.setAttribute("aria-expanded", "true");
    close.focus({ preventScroll: true });
    try {
      const data = ready ?? (await analyze(photo));
      if (current !== generation) return;
      status.textContent = "Analysis ready for " + photo.title;
      status.classList.add("shot-ready");
      scan.hidden = true;
      result.hidden = false;
      overlay.open(photo.src);
      copy.textContent = "Tap to highlight & copy a color";
      colors.replaceChildren(
        ...data.palette.map((hex) => {
          const swatch = document.createElement("button");
          swatch.type = "button";
          swatch.style.backgroundColor = hex;
          overlay.bind(swatch, hex);
          swatch.title = hex;
          swatch.setAttribute("aria-label", "Highlight and copy " + hex);
          swatch.onclick = async () => {
            let message;
            try {
              await navigator.clipboard.writeText(hex);
              message = "Copied " + hex;
            } catch {
              message = "Select to copy · " + hex;
            }
            if (current === generation) copy.textContent = message;
          };
          return swatch;
        }),
      );
      const paragraphs = result.querySelectorAll("p");
      [data.composition, data.lighting, data.technicalNote].forEach(
        (text, i) => (paragraphs[i].textContent = text),
      );
    } catch (error) {
      if (current !== generation) return;
      scan.hidden = true;
      retry.hidden = false;
      status.textContent =
        error instanceof Error && error.message === "429"
          ? "Analysis is busy. Try again in a minute."
          : "Couldn't analyze this shot. Please try again.";
    }
  }
  trigger.onclick = () => (panel.hidden ? void show() : hide(true));
  close.onclick = () => hide(true);
  retry.onclick = show;
  dialog.addEventListener("close", () => hide());
  dialog.addEventListener("cancel", (event) => {
    if (panel.hidden) return;
    event.preventDefault();
    hide(true);
  });
  return {
    select(next: Shot) {
      if (panel.contains(document.activeElement))
        trigger.focus({ preventScroll: true });
      hide();
      photo = next;
    },
    hide,
  };
}
