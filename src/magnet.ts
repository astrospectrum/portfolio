// Keep image surfaces, drag handles and tightly packed palette controls fixed.
const selector = "button, a[href]";
const excluded = [
  ":disabled",
  "[aria-disabled=true]",
  "[inert]",
  ".proof-tile",
  ".exhibit",
  ".open-exhibit",
  ".shot-colors",
  ".sheet-frames",
  ".proofs",
  ".world-screen",
  ".product",
  ".guest-sky",
  ".guest-chart",
  ".skip-content",
  "#shelf li",
  "#desktop .title",
  "#icons",
  ".grip",
  "[draggable=true]",
].join(",");

type Motion = { x: number; y: number; vx: number; vy: number };

export function magnets() {
  const visible = new Set<HTMLElement>();
  const moving = new Map<HTMLElement, Motion>();
  let active: HTMLElement | undefined;
  let goalX = 0,
    goalY = 0;

  // Track only onscreen controls. Search results and dialogs can arrive later.
  const visibility = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const el = entry.target as HTMLElement;
      if (entry.isIntersecting && el.isConnected) visible.add(el);
      else visible.delete(el);
    }
  });
  function track(node: Node, added: boolean) {
    if (!(node instanceof Element)) return;
    function update(el: HTMLElement) {
      if (added) visibility.observe(el);
      else {
        visibility.unobserve(el);
        visible.delete(el);
      }
    }
    if (node instanceof HTMLElement && node.matches(selector)) update(node);
    node.querySelectorAll<HTMLElement>(selector).forEach(update);
  }
  track(document.body, true);
  const changes = new MutationObserver((records) => {
    for (const record of records) {
      record.removedNodes.forEach((node) => track(node, false));
      record.addedNodes.forEach((node) => track(node, true));
    }
  });
  changes.observe(document.body, { childList: true, subtree: true });

  function aim(x: number, y: number, target: Element) {
    active = undefined;
    const direct = target.closest<HTMLElement>(selector);
    if (direct?.closest(excluded)) return;
    const dialog = target.closest("dialog");
    let nearest = 52;
    // Read unshifted bounds so the spring never chases its own movement.
    for (const el of direct ? [direct] : visible) {
      if (el.closest("dialog") !== dialog || el.closest(excluded)) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || r.height > 170 || r.width > 680) continue;
      const current = moving.get(el);
      const dx = x - r.left - r.width / 2 + (current?.x ?? 0);
      const dy = y - r.top - r.height / 2 + (current?.y ?? 0);
      const gap = Math.hypot(
        Math.max(0, Math.abs(dx) - r.width / 2),
        Math.max(0, Math.abs(dy) - r.height / 2),
      );
      if (gap >= nearest) continue;
      const style = getComputedStyle(el);
      if (
        style.visibility !== "visible" ||
        style.pointerEvents === "none" ||
        style.opacity === "0" ||
        (!current && style.translate !== "none")
      )
        continue;
      if (!direct) {
        // Ignore covered controls (including those behind a sticky header).
        const hit = document.elementFromPoint(
          Math.max(r.left + 1, Math.min(x, r.right - 1)),
          Math.max(r.top + 1, Math.min(y, r.bottom - 1)),
        );
        if (!el.contains(hit)) continue;
      }
      nearest = gap;
      active = el;
      const t = 1 - gap / 52;
      const strength = t * t * (3 - 2 * t);
      const limit = Math.min(8, Math.min(r.width, r.height) * 0.15);
      const gain = (strength * limit) / Math.max(36, Math.hypot(dx, dy));
      goalX = dx * gain;
      goalY = dy * gain;
    }
    if (active && !moving.has(active))
      moving.set(active, { x: 0, y: 0, vx: 0, vy: 0 });
  }

  // Exact damped spring step. A slower release gives the control a soft landing.
  function step(ms: number) {
    let unsettled = false;
    for (const [el, m] of moving) {
      const pulling = el === active && visible.has(el);
      const x = pulling ? goalX : 0,
        y = pulling ? goalY : 0;
      const rate = pulling ? 0.033 : 0.023;
      const decay = Math.exp(-rate * ms);
      const ax = m.vx + rate * (m.x - x),
        ay = m.vy + rate * (m.y - y);
      m.x = x + (m.x - x + ax * ms) * decay;
      m.y = y + (m.y - y + ay * ms) * decay;
      m.vx = (m.vx - rate * ax * ms) * decay;
      m.vy = (m.vy - rate * ay * ms) * decay;
      if (
        Math.abs(m.x - x) +
          Math.abs(m.y - y) +
          30 * (Math.abs(m.vx) + Math.abs(m.vy)) <
        0.025
      ) {
        if (!pulling) {
          el.style.removeProperty("translate");
          moving.delete(el);
          continue;
        }
        m.x = x;
        m.y = y;
        m.vx = m.vy = 0;
      } else unsettled = true;
      el.style.translate = m.x.toFixed(2) + "px " + m.y.toFixed(2) + "px";
    }
    return unsettled;
  }
  function reset() {
    active = undefined;
    for (const el of moving.keys()) el.style.removeProperty("translate");
    moving.clear();
  }
  return {
    aim,
    step,
    reset,
    dispose() {
      reset();
      changes.disconnect();
      visibility.disconnect();
    },
  };
}
