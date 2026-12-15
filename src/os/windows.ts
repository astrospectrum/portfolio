import { mount } from "./apps";
import { glyph, icon, type App } from "./icons";
import { names, type System } from "./system";
import { stopTape } from "./music";
export const compact = matchMedia("(max-width: 700px), (max-height: 520px)");
export function windows(system: System) {
  const area = document.querySelector<HTMLElement>("#windows")!;
  const opened = new Map<App, HTMLElement>();
  let order = 1;
  const top = () =>
    Array.from(opened.entries())
      .filter(([, w]) => !w.hidden)
      .sort((a, b) => Number(b[1].style.zIndex) - Number(a[1].style.zIndex))[0];
  function sync() {
    const front = top()?.[1];
    for (const w of opened.values()) {
      if (w !== front && w.classList.contains("front")) {
        w.dispatchEvent(new Event("deactivate"));
      }
      w.classList.toggle("front", w === front);
      w.inert = compact.matches && w !== front;
    }
    document.body.classList.toggle("in-app", !!front);
    document
      .querySelectorAll<HTMLElement>("#dock button")
      .forEach((b) =>
        b.classList.toggle("running", opened.has(b.dataset.open as App)),
      );
  }
  function raise(w: HTMLElement) {
    w.hidden = false;
    if (top()?.[1] !== w || !w.classList.contains("front"))
      w.style.zIndex = String(++order);
    sync();
  }
  function animate(w: HTMLElement, reverse = false) {
    if (document.body.classList.contains("still")) return;
    const dest = document
      .querySelector<HTMLElement>('#dock [data-open="' + w.dataset.id + '"]')
      ?.getBoundingClientRect();
    const b = w.getBoundingClientRect();
    const x =
      (dest?.width ? dest.x + dest.width / 2 : innerWidth / 2) -
      b.x -
      b.width / 2;
    const frames = [
      {
        opacity: 0,
        transform:
          "translate(" +
          x +
          "px," +
          (innerHeight - b.y - b.height / 2 - 50) +
          "px) scale(.12)",
      },
      { opacity: 1, transform: "none" },
    ];
    w.getAnimations().forEach((a) => a.cancel());
    return w.animate(reverse ? frames.reverse() : frames, {
      duration: reverse ? 180 : 370,
      easing: reverse ? "ease-in" : "cubic-bezier(.17,.87,.24,1)",
    });
  }
  function hide(id: App, remove = false) {
    const w = opened.get(id);
    if (!w) return;
    w.dispatchEvent(new Event("deactivate"));
    if (remove && id === "music") stopTape();
    const finish = () => {
      w.hidden = true;
      if (remove) {
        w.dispatchEvent(new Event("dispose"));
        opened.delete(id);
        w.remove();
      }
      sync();
      if (!top())
        document
          .querySelector<HTMLElement>('[data-open="' + id + '"]')
          ?.focus({ preventScroll: true });
    };
    const fx = w.hidden ? null : animate(w, true);
    if (fx) fx.onfinish = finish;
    else finish();
  }
  function place(w: HTMLElement, left: number, top: number) {
    w.style.left =
      Math.max(0, Math.min(left, area.clientWidth - w.offsetWidth)) + "px";
    w.style.top =
      Math.max(0, Math.min(top, area.clientHeight - w.offsetHeight)) + "px";
  }
  function create(id: App) {
    const w = document.createElement("section");
    w.className = "window";
    w.dataset.id = id;
    w.setAttribute("aria-label", names[id]);
    w.tabIndex = -1;
    w.innerHTML =
      '<div class="title">' +
      icon(id) +
      "<strong>" +
      names[id] +
      "</strong>" +
      ["minimize", "maximize", "close"]
        .map(
          (key) =>
            '<button data-action="' +
            key +
            '" aria-label="' +
            key +
            '">' +
            glyph(key) +
            "</button>",
        )
        .join("") +
      '</div><div class="content"></div><div class="grip"></div>';
    area.append(w);
    opened.set(id, w);
    const shift = ((opened.size - 1) % 5) * 24;
    place(
      w,
      (area.clientWidth - w.offsetWidth) / 2 + shift,
      (area.clientHeight - w.offsetHeight) * 0.42 + shift,
    );
    const title = w.querySelector<HTMLElement>(".title")!;
    const maximize = () => {
      if (compact.matches) return;
      w.classList.toggle("max");
      if (!w.classList.contains("max")) place(w, w.offsetLeft, w.offsetTop);
    };
    title.ondblclick = (e) => {
      if (!(e.target as Element).closest("button")) maximize();
    };
    title.onclick = (e) => {
      const action = (e.target as Element).closest("button")?.dataset.action;
      if (action === "maximize") maximize();
      if (action === "close" || action === "minimize")
        hide(id, action === "close");
    };
    w.onpointerdown = (e) => {
      raise(w);
      if (compact.matches || w.classList.contains("max") || e.button !== 0)
        return;
      const target = e.target as Element;
      if (target.closest("button")) return;
      const resize = target.closest(".grip");
      if (!resize && !target.closest(".title")) return;
      e.preventDefault();
      w.getAnimations().forEach((a) => a.cancel());
      w.setPointerCapture(e.pointerId);
      const {
        offsetTop: y,
        offsetLeft: x,
        offsetWidth: width,
        offsetHeight: height,
      } = w;
      w.onpointermove = (move) => {
        const dx = move.clientX - e.clientX,
          dy = move.clientY - e.clientY;
        if (resize) {
          w.style.width =
            Math.min(area.clientWidth - x, Math.max(335, width + dx)) + "px";
          w.style.height =
            Math.min(area.clientHeight - y, Math.max(230, height + dy)) + "px";
        } else place(w, x + dx, y + dy);
      };
      w.onlostpointercapture = () => (w.onpointermove = null);
    };
    w.addEventListener("focusin", () => {
      if (!w.hidden) raise(w);
    });
    return w;
  }
  function open(id: App, arg?: number) {
    const existing = opened.get(id);
    const w = existing ?? create(id);
    const show = !existing || w.hidden;
    w.getAnimations().forEach((a) => a.cancel());
    if (!existing || arg !== undefined || id === "help" || id === "settings")
      mount(w.querySelector(".content")!, id, system, arg);
    raise(w);
    if (!compact.matches && !w.classList.contains("max"))
      place(w, w.offsetLeft, w.offsetTop);
    if (show) animate(w);
    const input = w.querySelector<HTMLElement>("#cmd,textarea");
    if (input && (!compact.matches || id === "terminal"))
      input.focus({ preventScroll: true });
    else w.focus({ preventScroll: true });
  }
  new ResizeObserver(() => {
    sync();
    if (!compact.matches)
      for (const w of opened.values())
        if (!w.hidden && !w.classList.contains("max"))
          place(w, w.offsetLeft, w.offsetTop);
  }).observe(area);
  return {
    open,
    close: (id: App) => hide(id, true),
    minimize: () => {
      const active = top();
      if (active) hide(active[0]);
    },
    desktop: () => {
      for (const w of opened.values()) {
        w.getAnimations().forEach((a) => a.cancel());
        w.hidden = true;
      }
      sync();
    },
    opened,
  };
}
