import { read, save } from "./system";
import { compact } from "./windows";

// Store grid coordinates so the desktop can reflow on another display size.
export function arrange(area: HTMLElement) {
  const items = () => Array.from(area.querySelectorAll("button"));
  function dimensions() {
    const rect = area.getBoundingClientRect();
    return {
      left: rect.left,
      top: rect.top,
      cols: Math.max(1, Math.floor((innerWidth - rect.left) / 98)),
      rows: Math.max(1, Math.floor((innerHeight - rect.top - 103) / 96)),
    };
  }
  function layout() {
    if (compact.matches) return;
    const { cols, rows } = dimensions();
    const used = new Set<number>();
    items().forEach((el, i) => {
      const saved = read("icon-" + el.dataset.open, "0," + i)
        .split(",")
        .map(Number);
      let slot =
        Math.min(cols - 1, saved[0]) * rows + Math.min(rows - 1, saved[1]);
      while (used.has(slot)) slot = (slot + 1) % (rows * cols);
      used.add(slot);
      el.style.translate =
        Math.floor(slot / rows) * 98 + "px " + (slot % rows) * 96 + "px";
      el.dataset.slot = String(slot);
    });
  }
  layout();
  compact.addEventListener("change", layout);
  window.addEventListener("resize", layout);
  area.addEventListener("pointerdown", (e) => {
    if (compact.matches || e.button !== 0 || !e.isPrimary) return;
    const item = (e.target as Element).closest("button");
    if (!item) return;
    const { left, top, cols, rows } = dimensions();
    const rect = item.getBoundingClientRect();
    const x = rect.left - left,
      y = rect.top - top;
    let dx = 0,
      dy = 0,
      dragging = false;
    item.setPointerCapture(e.pointerId);
    item.onpointermove = (move) => {
      dx = move.clientX - e.clientX;
      dy = move.clientY - e.clientY;
      if (!dragging && Math.hypot(dx, dy) < 5) return;
      dragging = true;
      item.classList.add("moving");
      item.style.translate = x + dx + "px " + (y + dy) + "px";
    };
    item.onlostpointercapture = () => {
      item.onpointermove = null;
      if (!dragging) return;
      item.classList.remove("moving");
      const col = Math.min(cols - 1, Math.max(0, Math.round((x + dx) / 98)));
      const row = Math.min(rows - 1, Math.max(0, Math.round((y + dy) / 96)));
      const other = items().find(
        (b) => Number(b.dataset.slot) === col * rows + row,
      );
      if (other)
        save(
          "icon-" + other.dataset.open,
          Math.round(x / 98) + "," + Math.round(y / 96),
        );
      save("icon-" + item.dataset.open, col + "," + row);
      layout();
      const suppress = (event: MouseEvent) => event.stopPropagation();
      item.addEventListener("click", suppress, { once: true });
      setTimeout(() => item.removeEventListener("click", suppress), 200);
    };
  });
  return () => {
    items().forEach((el, i) => save("icon-" + el.dataset.open, "0," + i));
    layout();
  };
}
