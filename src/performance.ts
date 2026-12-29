// Keep speculative traffic off metered or slow links.
const connection = (
  navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }
).connection;
export function canWarm() {
  return (
    !document.hidden &&
    navigator.onLine &&
    !connection?.saveData &&
    !/2g|3g/.test(connection?.effectiveType ?? "")
  );
}

// Retain one decoded destination. Rapid changes cancel pending work.
export function imageAhead() {
  let timer = 0;
  let image: HTMLImageElement | undefined;
  function clear() {
    clearTimeout(timer);
    if (image && !image.complete) image.removeAttribute("src");
    image = undefined;
  }
  function warm(url: string, delay: number) {
    clearTimeout(timer);
    if (!canWarm() || image?.getAttribute("src") === url) return;
    timer = window.setTimeout(() => {
      if (!canWarm()) return;
      image = new Image();
      image.fetchPriority = "low";
      image.decoding = "async";
      image.src = url;
      void image.decode().catch(() => {});
    }, delay);
  }
  window.addEventListener("pagehide", clear);
  return { warm, clear };
}

// Adapt only after sustained pressure. Ignore background gaps, intentional
// pauses and isolated slow frames. Recovery is slower to avoid resize churn.
export function qualityController(minimum: number, ceiling = 1) {
  let scale = ceiling,
    pressure = 0,
    headroom = 0;
  // Detect fast panels from consecutive native frame intervals. A single
  // short frame after a stall must never switch the quality budget.
  let fastFrames = 0,
    cadence = 16.67,
    atSixty = 0;
  return (ms: number, active: boolean, target = 16.67) => {
    if (!active || ms <= 0 || ms > 220) {
      pressure = headroom = fastFrames = 0;
      return scale;
    }
    if (target <= 16.67) {
      if (ms >= 5 && ms < 13) {
        atSixty = 0;
        if (++fastFrames >= 18) cadence = ms < 9.7 ? 8.33 : 11.11;
      } else {
        fastFrames = 0;
        // A browser may switch to 60 Hz for power saving.
        if (ms >= 14 && ms < 19 && ++atSixty >= 24) cadence = 16.67;
        else if (ms < 14 || ms >= 19) atSixty = 0;
      }
      target = cadence;
    }
    pressure = Math.max(0, pressure + (ms > target * 1.55 ? ms : -ms));
    headroom = ms < target * 1.16 ? headroom + ms : 0;
    if (pressure > 740 || headroom > 4300) {
      scale =
        pressure > 740
          ? Math.max(minimum, scale * 0.88)
          : Math.min(ceiling, scale * 1.09);
      pressure = headroom = 0;
    }
    return scale;
  };
}
