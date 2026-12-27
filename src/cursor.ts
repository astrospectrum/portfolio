import { magnets } from "./magnet";
import "./cursor.css";

// The browser draws the pin at the exact hotspot, even if WebGL drops a frame.
// Only the surrounding lens has inertia.
export function mountCursor() {
  const magnet = magnets();
  let pendingAim = false;
  const lens = document.createElement("div");
  lens.id = "light-cursor";
  lens.setAttribute("aria-hidden", "true");
  lens.innerHTML = `<div class="cursor-glass">
    <svg viewBox="0 0 80 80" fill="none" aria-hidden="true">
      <circle cx="40" cy="40" r="37" stroke="currentColor" stroke-width="1.8"/>
      <circle cx="40" cy="40" r="37" pathLength="100" stroke="#ff6528" stroke-width="4" stroke-dasharray="9 41" stroke-linecap="round"/>
    </svg>
    <div class="cursor-action"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path/></svg><span></span></div>
  </div>`;
  lens.popover = "manual";
  document.body.append(lens);
  const glyph = lens.querySelector("path")!;
  const label = lens.querySelector("span")!;
  const events = new AbortController();
  const options = { capture: true, passive: true, signal: events.signal };
  const cues = {
    view: [
      "View",
      "M2 12Q12 -2 22 12Q12 26 2 12ZM15 12A3 3 0 1 0 9 12A3 3 0 1 0 15 12",
    ],
    enter: ["Enter", "M5 19 19 5M6 5H19V18"],
    explore: ["Explore", "M12 2v20M2 12h20"],
    open: ["Open", "M5 19 19 5M6 5H19V18"],
    drag: ["Drag", "M2 12H22M7 7 2 12 7 17M17 7 22 12 17 17"],
    link: ["", "M5 19 19 5M6 5H19V18"],
    save: ["", "M12 3V16M6 10 12 16 18 10M4 21H20"],
    hold: ["", "M7 12H17"],
  };
  type Mode = keyof typeof cues | "idle" | "control";
  let x = 0,
    y = 0,
    tx = 0,
    ty = 0,
    last = 0,
    frame = 0;
  let target: Element | null = null;
  let mode: Mode = "idle";
  let modal: Element | null = null;
  let flipX = false,
    flipY = false;

  function hide() {
    cancelAnimationFrame(frame);
    frame = 0;
    target = null;
    pendingAim = false;
    magnet.reset();
    lens.removeAttribute("data-pressed");
    lens.classList.remove("visible");
  }
  function setMode(next: Mode) {
    if (lens.dataset.mode === next) return;
    mode = next;
    lens.dataset.mode = mode;
    const [text, d] =
      mode === "idle" || mode === "control" ? ["", ""] : cues[mode];
    glyph.setAttribute("d", d);
    label.textContent = text;
  }
  function identify(el: Element) {
    if (
      el.closest(
        "input,textarea,select,iframe,video,[contenteditable=true],:disabled,.grip,.full-photo img,body:not(.work) #print img",
      )
    ) {
      hide();
      return;
    }
    target = el;
    const dialog = el.closest("dialog[open]");
    // Re-enter the top layer above a newly opened modal without taking focus.
    if (modal !== dialog || !lens.matches(":popover-open")) {
      modal = dialog;
      if (lens.matches(":popover-open")) lens.hidePopover();
      lens.showPopover();
    }
    if (el.closest(".bookmark,button.circle,[data-cursor]")) setMode("control");
    else if (el.closest(".menu-primary a,.photo-modes button:first-child"))
      setMode("enter");
    else if (el.closest(".sky-tools button"))
      setMode("explore");
    else if (el.closest(".proof-tile,.exhibit,#shelf li,.sheet-frames button"))
      setMode("view");
    else if (el.closest(".world-screen a,.project-link")) setMode("open");
    else if (
      el.closest(
        "#stage,#desktop .window .title,.hall,.lightdesk,.stars-pan,.table-print",
      ) &&
      !el.closest("button")
    )
      setMode("drag");
    else if (el.closest("a[download]")) setMode("save");
    else if (el.closest("a[href]")) setMode("link");
    else if (el.closest("button,summary,[role=button]")) setMode("control");
    else setMode("idle");
  }
  function draw(now: number) {
    const dt = Math.max(1, Math.min(48, now - last));
    last = now;
    let settling = false;
    // Freeze the control between down and up so clicks cannot slip off an edge.
    if (target && !lens.hasAttribute("data-pressed")) {
      if (pendingAim) magnet.aim(tx, ty, target);
      pendingAim = false;
      settling = magnet.step(dt);
    }
    const factor = 1 - Math.exp(-dt / 48);
    x += (tx - x) * factor;
    y += (ty - y) * factor;
    const dx = tx - x,
      dy = ty - y;
    const distance = Math.hypot(dx, dy);
    const stretch = Math.min(0.32, distance / 290);
    const angle = Math.atan2(dy, dx);
    // Stretch along the travel vector, then undo the rotation for the type.
    lens.style.transform = `translate3d(${x}px,${y}px,0) rotate(${angle}rad) scale(${1 + stretch},${1 - stretch * 0.65}) rotate(${-angle}rad)`;
    frame = settling || distance > 0.15 ? requestAnimationFrame(draw) : 0;
  }
  function schedule() {
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(draw);
    }
  }
  function move(event: PointerEvent) {
    if (event.pointerType !== "mouse" || !(event.target instanceof Element))
      return hide();
    const entering = !target;
    if (event.target !== target) identify(event.target);
    if (!target) return;
    pendingAim = true;
    tx = event.clientX;
    ty = event.clientY;
    // Keep the action badge inside the viewport without moving the hotspot.
    const nearRight = tx > innerWidth - 78;
    const nearBottom = ty > innerHeight - 78;
    if (flipX !== nearRight) {
      flipX = nearRight;
      lens.style.setProperty("--sx", flipX ? "-1" : "1");
    }
    if (flipY !== nearBottom) {
      flipY = nearBottom;
      lens.style.setProperty("--sy", flipY ? "-1" : "1");
    }
    if (entering) {
      x = tx;
      y = ty;
      draw(performance.now());
      lens.classList.add("visible");
    }
    schedule();
  }
  function press(event: PointerEvent) {
    move(event);
    if (!target || event.button !== 0) return;
    lens.setAttribute("data-pressed", "");
    if (mode === "drag") setMode("hold");
  }
  function release() {
    lens.removeAttribute("data-pressed");
    if (mode === "hold") setMode("drag");
    if (target) {
      pendingAim = true;
      schedule();
    }
  }
  function reposition() {
    if (!target) return;
    pendingAim = true;
    schedule();
  }
  document.addEventListener("scroll", reposition, options);
  window.addEventListener("resize", reposition, options);
  document.addEventListener("pointermove", move, options);
  document.addEventListener("pointerover", move, options);
  document.addEventListener("pointerdown", press, options);
  window.addEventListener("pointerup", release, options);
  window.addEventListener("pointercancel", hide, options);
  document.addEventListener(
    "pointerout",
    (e) => {
      if (!e.relatedTarget) hide();
    },
    options,
  );
  document.addEventListener("keydown", hide, options);
  document.addEventListener("visibilitychange", hide, options);
  window.addEventListener("blur", hide, options);
  window.addEventListener("pagehide", hide, options);
  return () => {
    hide();
    events.abort();
    magnet.dispose();
    lens.remove();
  };
}
