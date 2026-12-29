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
  return (ms: number, active: boolean, target = 16.67) => {
    if (!active || ms <= 0 || ms > 220) {
      pressure = headroom = 0;
      return scale;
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
