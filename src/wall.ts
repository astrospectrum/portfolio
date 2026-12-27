import { reviews } from "./collection";
import { optics } from "./optics";
import { cover, originals } from "./library";
import { reduced } from "./preferences";

type Item = { title: string; category: string; rating?: number };
const wrap = (v: number, n: number) => v - n * Math.floor(v / n + 0.5);
const clamp = (v: number, n: number) => Math.max(-n, Math.min(n, v));
export function posterWall(list: HTMLOListElement) {
  const hud = document.querySelector<HTMLElement>(".wall-hud")!;
  const fx = optics(list);
  const cells = new Map(
    [...originals.keys()].map((id, i) => ["/posters/" + id + ".webp", i]),
  );
  const span = Math.ceil(Math.sqrt(cells.size));
  const sheet = new Image();
  sheet.fetchPriority = "low";
  let failed = false;
  sheet.onerror = () => {
    failed = true;
    schedule();
  };
  const dock = document.createElement("div");
  dock.className = "zoom-dock";
  dock.innerHTML =
    '<button aria-label="Zoom out">−</button><button title="Overview / reset zoom" aria-label="Toggle overview"></button><button aria-label="Zoom in">+</button>';
  const [minus, level, plus] = dock.querySelectorAll("button");
  hud.prepend(dock);
  const guide = hud.querySelector(".wall-guide span")!;
  guide.textContent = matchMedia("(pointer: coarse)").matches
    ? "Drag · Pinch to zoom"
    : "Drag · Scroll to zoom";

  let zoom = 1,
    target = 1,
    minimum = 0.25,
    saved: number | null = null;
  const touches = new Map<number, PointerEvent>();
  let pinch = 0,
    baseline = 1;
  let pinchX = 0,
    pinchY = 0;
  function midpoint() {
    const [a, b] = touches.values();
    return [
      (a.clientX + b.clientX - width) / 2 / step,
      ((a.clientY + b.clientY) / 2 - height * 0.49) / pitch,
    ];
  }
  function distance() {
    const [a, b] = touches.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  }
  function magnify(value: number) {
    target = Math.max(minimum, Math.min(2.2, value));
    level.textContent =
      target <= minimum + 0.001 ? "All" : Math.round(target * 100) + "%";
    minus.disabled = target <= minimum;
    plus.disabled = target >= 2.2;
    schedule();
  }
  minus.onclick = () => magnify(target / 1.45);
  plus.onclick = () => magnify(target * 1.45);
  level.onclick = () => magnify(Math.abs(target - 1) < 0.01 ? minimum : 1);
  const open = hud.querySelector<HTMLButtonElement>(".wall-open")!;
  const map = hud.querySelector("canvas")!.getContext("2d")!;

  const mapControl = document.createElement("div");
  mapControl.className = "wall-map";
  mapControl.tabIndex = 0;
  mapControl.setAttribute("role", "slider");
  mapControl.setAttribute("aria-label", "Jump to a poster");
  mapControl.setAttribute("aria-valuemin", "1");
  map.canvas.before(mapControl);
  mapControl.append(map.canvas);
  let points: { left: number; top: number }[] = [];
  function jump(e: PointerEvent) {
    const rect = map.canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) * map.canvas.width) / rect.width;
    const my = ((e.clientY - rect.top) * map.canvas.height) / rect.height;
    let nearest = Infinity,
      index = 0;
    points.forEach(({ left, top }, i) => {
      const distance = (mx - left) ** 2 + (my - top) ** 2;
      if (distance < nearest) {
        nearest = distance;
        index = i;
      }
    });
    center(index);
  }
  mapControl.onpointerdown = (e) => {
    if (e.button !== 0) return;
    mapControl.setPointerCapture(e.pointerId);
    jump(e);
  };
  mapControl.onpointermove = (e) => {
    if (mapControl.hasPointerCapture(e.pointerId)) jump(e);
  };
  mapControl.onkeydown = (e) => {
    const direction = ["ArrowRight", "ArrowUp"].includes(e.key)
      ? 1
      : ["ArrowLeft", "ArrowDown"].includes(e.key)
        ? -1
        : 0;
    if (!direction && e.key !== "Home" && e.key !== "End") return;
    e.stopPropagation();
    e.preventDefault();
    center(
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? items.length - 1
          : Math.min(items.length - 1, Math.max(0, selected + direction)),
    );
  };

  const viewer = document.querySelector<HTMLDialogElement>("#viewer")!;
  let items: Item[] = [],
    nodes: HTMLLIElement[] = [],
    cols: number[] = [],
    rows = 0;
  let x = 0,
    y = 0,
    tx = 0,
    ty = 0,
    dx = 0,
    dy = 0,
    width = 0,
    height = 0,
    step = 0,
    pitch = 0;
  let frame = 0,
    last = 0,
    selected = -1,
    pointer = -1,
    dragging = false,
    blocked = false;
  let startX = 0,
    startY = 0,
    originX = 0,
    originY = 0,
    time = 0,
    px = 0,
    py = 0;
  let active = false;
  let vx = 0,
    vy = 0,
    lightTimer = 0;
  const lights = document.createElement("div");
  lights.className = "wall-light";
  lights.setAttribute("aria-hidden", "true");
  list.before(lights);
  const title = open.querySelector("strong")!;
  const meta = open.querySelector("small")!;
  const ease = "cubic-bezier(.2,.78,.2,1)";

  // Wait for a passing poster to settle before tinting the room.
  function illuminate(image: HTMLImageElement) {
    clearTimeout(lightTimer);
    lightTimer = window.setTimeout(
      async () => {
        try {
          await image.decode();
        } catch {
          return;
        }
        if (!active || image.parentElement !== nodes[selected]) return;
        fx.tint(image);
        const layer = document.createElement("div");
        layer.style.backgroundImage = "url(" + JSON.stringify(image.src) + ")";
        const old = lights.lastElementChild;
        lights.replaceChildren(layer);
        if (!reduced && old) {
          lights.prepend(old);
          layer.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: 520,
            easing: ease,
          }).onfinish = () => old.remove();
        }
      },
      reduced ? 0 : 95,
    );
  }

  // Exact critically damped spring, using elapsed seconds at any refresh rate.
  function follow(
    position: number,
    target: number,
    velocity: number,
    dt: number,
  ) {
    const frequency = 16;
    const offset = position - target;
    const slope = velocity + frequency * offset;
    const decay = Math.exp(-frequency * dt);
    return [
      target + (offset + slope * dt) * decay,
      (velocity - frequency * slope * dt) * decay,
    ];
  }
  const pad = (n: number) => String(n).padStart(3, "0");
  function size() {
    width = list.clientWidth;
    height = list.clientHeight;
    step = Math.min(
      height * 0.425,
      Math.max(width * 0.212, Math.min(250, width * 0.58)),
    );
    pitch = step * 1.43;
    const fitting = target === minimum;
    minimum = Math.min(
      0.58,
      (width * 0.96) / ((Math.max(...cols) + 1) * step),
      (height * 0.6) / ((rows + 1) * pitch),
    );
    magnify(fitting ? minimum : target);
    list.style.setProperty("--poster-width", step * 0.88 + "px");
    list.style.setProperty("--poster-height", step * 1.32 + "px");
  }
  function locate(index: number) {
    const row = Math.round((index * rows) / items.length);
    return { row, col: index - Math.round((row * items.length) / rows) };
  }
  function center(i: number) {
    if (!items.length) return;
    const { row, col } = locate(i);
    ty += wrap(row - ty, rows);
    tx += wrap(col - tx, cols[(row + rows) % rows]);
    snap();
  }
  function paint() {
    if (!active || !items.length || !step) return;
    const cy = height * 0.49;
    const curve = Math.max(0, Math.min(1, (zoom - minimum) / (1 - minimum)));
    const speed = reduced
      ? 0
      : Math.min(
          1,
          dragging ? Math.hypot(dx, dy) / 2 : Math.hypot(vx, vy) / 12,
        );
    const wide = zoom < 0.69;
    list.classList.toggle("star-field", zoom < 0.36);
    list.classList.toggle("close-reading", zoom > 1.48);
    list.classList.toggle("atlas", wide);
    document.body.classList.toggle("overview", wide);
    if (target === minimum && zoom < minimum + 0.012) fx.earn("Overview");
    let nearest = Infinity,
      focus = 0;
    // Each band wraps at its own length so an incomplete last row leaves no gap.
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i],
        { row, col } = locate(i);
      const u = items.length === 1 ? 0 : wrap(col - x, cols[row % rows]),
        v = rows === 1 ? 0 : wrap(row - y, rows);
      const dist = u * u + v * v;
      if (dist < nearest) {
        nearest = dist;
        focus = i;
      }
      const abs = Math.abs(u),
        far = Math.abs(v);
      const horizontal =
        zoom * step * u * (1 - curve * 0.075 * Math.min(2.7, abs));
      const vertical =
        zoom *
        (v * pitch * (1 - curve * 0.042 * Math.min(abs, 3)) -
          curve * 0.044 * step * u * u);
      const visible =
        Math.abs(horizontal) < width * 0.5 + step * zoom * 0.74 &&
        Math.abs(vertical) < height * 0.55 + pitch * zoom * 0.6;
      if (!visible) {
        if (!node.hidden) node.hidden = true;
        continue;
      }
      if (node.hidden) node.hidden = false;
      const image = node.firstElementChild as HTMLImageElement;
      if (
        !image.hasAttribute("src") &&
        ((!wide && target >= 0.69) ||
          failed ||
          !node.classList.contains("thumbnail") ||
          dist < 0.5)
      ) {
        image.src = cover(items[i].title);
      }
      const scale =
        zoom *
        (1 +
          curve *
            (-0.102 * Math.min(abs, 3) -
              0.078 * Math.min(far, 2) +
              0.048 * Math.exp(-dist * 4) -
              speed * 0.045));
      const tilt = curve * clamp(u * 11, 34);
      const opacity = Math.max(0.24, 1 - curve * (0.135 * abs + 0.22 * far));
      node.classList.toggle("distant", !reduced && !wide && dist > 3.65);
      node.style.transform =
        "translate3d(" +
        (width / 2 + horizontal) +
        "px," +
        (cy + vertical) +
        "px,0) translate(-50%,-50%) perspective(" +
        step * 4 +
        "px) rotateY(" +
        tilt +
        "deg) rotateZ(" +
        curve * (-u * 2.6 + clamp(vx * 0.16, 2)) +
        "deg) scale(" +
        scale +
        ")";
      node.style.opacity = String(opacity);
      node.style.zIndex = String(Math.max(1, 100 - Math.round(dist * 5)));
    }
    fx.motion(nodes[focus], wide ? 0 : speed, dragging ? dx : vx);
    if (focus !== selected) {
      if (selected >= 0) fx.tick();
      const old = nodes[selected];
      old?.classList.remove("centered");
      if (old) for (const b of old.querySelectorAll("button")) b.tabIndex = -1;
      const node = nodes[focus];
      node.classList.add("centered");
      for (const b of node.querySelectorAll("button")) b.tabIndex = 0;
      selected = focus;
      const item = items[focus];
      title.textContent = item.title;
      if (!node.querySelector(".wall-comment")) {
        const note = document.createElement("span");
        note.className = "wall-comment";
        note.textContent =
          reviews[item.title] ||
          item.title + " · " + (item.rating ?? "Unrated");
        node.append(note);
      }
      title.classList.toggle("long", item.title.length > 24);
      meta.replaceChildren();
      for (const value of [
        item.category,
        item.rating != null ? item.rating + " / 10" : "Unrated",
        pad(focus + 1) + " / " + pad(items.length),
      ]) {
        const field = document.createElement("span");
        field.textContent = value;
        meta.append(field);
      }
      if (!reduced) {
        title.getAnimations().forEach((a) => a.cancel());
        title.animate(
          [
            { opacity: 0.45, transform: "translateY(9px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 310, easing: ease },
        );
      }
      illuminate(node.querySelector("img")!);
      mapControl.setAttribute("aria-valuenow", String(focus + 1));
      mapControl.setAttribute("aria-valuetext", item.title);
      map.clearRect(0, 0, 174, 90);
      for (let j = 0; j < items.length; j++) {
        const { left, top } = points[j];
        map.fillStyle = j === focus ? "#ff7236" : "#fffc";
        const r = j === focus ? 4.6 : 1.4;
        map.fillRect(left - r, top - r, 2 * r, 2 * r);
      }
    }
  }
  function tick(now: number) {
    frame = 0;
    const dt = Math.max(0, Math.min(48, now - last)) / 1000;
    last = now;
    if (reduced || pointer >= 0) {
      x = tx;
      y = ty;
      vx = vy = 0;
    } else {
      [x, vx] = follow(x, tx, vx, dt);
      [y, vy] = follow(y, ty, vy, dt);
    }
    zoom += (target - zoom) * (reduced || pinch ? 1 : 1 - Math.exp(-dt * 12));
    const settled =
      Math.abs(target - zoom) < 0.0008 &&
      Math.abs(tx - x) + Math.abs(ty - y) < 0.0006 &&
      Math.abs(vx) + Math.abs(vy) < 0.01;
    if (settled) {
      vx = vy = 0;
      x = tx;
      y = ty;
      zoom = target;
    }
    paint();
    if (!settled) frame = requestAnimationFrame(tick);
  }
  function schedule() {
    if (!frame) {
      last = performance.now() - 12;
      frame = requestAnimationFrame(tick);
    }
  }
  function snap() {
    tx = Math.round(tx);
    ty = rows > 1 ? Math.round(ty) : 0;
    schedule();
  }
  const resize = new ResizeObserver(() => {
    if (active && items.length) {
      size();
      paint();
    }
  });
  resize.observe(list);
  list.addEventListener("pointerdown", (e) => {
    if (!active || !items.length || e.button !== 0 || fx.comparing()) return;
    if (e.pointerType === "touch") {
      touches.set(e.pointerId, e);
      if (touches.size === 2) {
        pinch = distance() || 1;
        baseline = zoom;
        const [mx, my] = midpoint();
        pinchX = x + mx / zoom;
        pinchY = y + my / zoom;
        blocked = true;
        pointer = -1;
        dragging = false;
        list.classList.remove("dragging");
        tx = x;
        ty = y;
        vx = vy = 0;
        return;
      }
    }
    if (items.length === 1) {
      blocked = false;
      return;
    }
    if (pointer !== -1 || pinch) return;
    clearTimeout(wheelTimer);
    blocked = dragging = false;
    pointer = e.pointerId;
    px = startX = e.clientX;
    py = startY = e.clientY;
    originX = tx = x;
    originY = ty = y;
    time = e.timeStamp;
    vx = vy = dx = dy = 0;
  });
  list.addEventListener("pointermove", (e) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, e);
    if (pinch && touches.size === 2) {
      magnify((baseline * distance()) / pinch);
      const [mx, my] = midpoint();
      // Keep the same point on the wall under the midpoint of both fingers.
      if (items.length > 1) x = tx = pinchX - mx / target;
      if (rows > 1) y = ty = pinchY - my / target;
      return;
    }
    if (e.pointerId !== pointer) return;
    if (!dragging && Math.hypot(e.clientX - startX, e.clientY - startY) < 6)
      return;
    if (!dragging) {
      dragging = true;
      list.setPointerCapture(pointer);
      list.classList.add("dragging");
    }
    const dt = Math.max(8, e.timeStamp - time);
    dx = 0.5 * dx + (0.5 * (px - e.clientX)) / dt;
    dy = 0.5 * dy + (0.5 * (py - e.clientY)) / dt;
    px = e.clientX;
    py = e.clientY;
    time = e.timeStamp;
    const verticalStrip =
      rows === 1 && Math.abs(startY - py) > Math.abs(startX - px);
    tx = originX + (verticalStrip ? startY - py : startX - px) / (step * zoom);
    ty = rows === 1 ? 0 : originY + (startY - py) / (pitch * zoom);
    schedule();
  });
  function end(e: PointerEvent) {
    touches.delete(e.pointerId);
    if (pinch && touches.size < 2) {
      pinch = 0;
      snap();
      return;
    }
    if (e.pointerId !== pointer) return;
    pointer = -1;
    list.classList.remove("dragging");
    if (dragging) {
      blocked = true;
      if (!reduced && e.type === "pointerup" && e.timeStamp - time < 85) {
        const verticalStrip =
          rows === 1 && Math.abs(startY - py) > Math.abs(startX - px);
        const decay = Math.exp(-(e.timeStamp - time) / 48);
        vx = clamp(((verticalStrip ? dy : dx) * 1000 * decay) / step, 15);
        vy = rows === 1 ? 0 : clamp((dy * 1000 * decay) / pitch, 11);
        tx += vx * 0.18;
        ty += vy * 0.18;
      }
    }
    snap();
    dragging = false;
  }
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
  list.addEventListener("lostpointercapture", (event) => {
    // A touch starts with implicit capture on the poster. Its release
    // bubbles through the wall when the wall takes over the drag.
    if (event.target === list) end(event);
  });
  list.addEventListener(
    "click",
    (e) => {
      if (!active) return;
      if (fx.consume(e)) return;
      if (blocked && e.detail) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      const row = (e.target as Element).closest("li");
      if (row && !(e.target as Element).closest(".bookmark")) {
        center(nodes.indexOf(row));
        if (zoom < 0.69 && e.detail) {
          e.stopImmediatePropagation();
          saved = null;
          magnify(1);
          return;
        }
        fx.expand(row);
      }
    },
    true,
  );
  let wheelTimer = 0,
    lastWheel = -Infinity;
  list.addEventListener(
    "wheel",
    (e) => {
      if (!active || !items.length) return;
      e.preventDefault();
      if (!e.shiftKey && Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
        const amount = e.deltaY * (e.deltaMode ? 24 : 1);
        // Lock the zoom-in to the chosen poster for the entire wheel gesture.
        if (amount < 0 && zoom < 0.69 && e.timeStamp - lastWheel > 180) {
          const row = (e.target as Element).closest("li");
          if (row) center(nodes.indexOf(row));
        }
        lastWheel = e.timeStamp;
        magnify(
          target *
            Math.exp(-clamp(amount * (e.ctrlKey ? 0.012 : 0.0026), 0.47)),
        );
        return;
      }
      tx += clamp(e.deltaX || e.deltaY, 150) / (step * zoom);
      schedule();
      clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(snap, 125);
    },
    { passive: false },
  );
  function move(a: number, b: number) {
    if (!active || !items.length) return;
    tx += a + (rows === 1 ? b : 0);
    if (rows > 1) ty += b;
    snap();
  }
  window.addEventListener("keydown", (e) => {
    if (
      !active ||
      !items.length ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey ||
      viewer.open ||
      document.querySelector("dialog[open],details[open]") ||
      (e.target as Element)?.closest?.("input,select,textarea")
    )
      return;
    if (
      e.code === "Space" &&
      !(e.target as Element).closest("button,summary,a,[role=slider]")
    ) {
      e.preventDefault();
      if (saved === null) {
        saved = target;
        magnify(minimum);
      }
      return;
    }
    if (e.key === "+" || e.key === "=") plus.click();
    if (e.key === "-") minus.click();
    if (e.key === "0") magnify(1);
    if (e.key.toLowerCase() === "f" && !e.repeat) fx.fullscreen();
    if (e.key.toLowerCase() === "n" && !e.repeat) fx.noir();
    const directions: Record<string, [number, number]> = {
      ArrowRight: [1, 0],
      ArrowLeft: [-1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    if (Object.hasOwn(directions, e.key)) {
      e.preventDefault();
      move(...directions[e.key]);
      if (list.contains(document.activeElement))
        open.focus({ preventScroll: true });
    }
    if (e.key === "Enter" && e.target === document.body) open.click();
  });
  function release() {
    if (saved !== null) {
      magnify(saved);
      saved = null;
    }
  }
  window.addEventListener("keyup", (e) => {
    if (e.code === "Space") release();
  });
  window.addEventListener("blur", release);
  hud.querySelector<HTMLButtonElement>(".wall-home")!.onclick = () => {
    magnify(1);
    center(0);
  };
  hud.querySelector<HTMLButtonElement>(".wall-prev")!.onclick = () =>
    move(-1, 0);
  hud.querySelector<HTMLButtonElement>(".wall-next")!.onclick = () =>
    move(1, 0);
  open.onclick = () => nodes[selected]?.click();
  // Align behind the opaque viewer before the returning artwork starts moving.
  function prepareReturn() {
    if (!active || !items.length) return;
    const caption = viewer.querySelector("#caption")?.textContent;
    const i = items.findIndex((t) => t.title === caption);
    if (i < 0) return;
    center(i);
    x = tx;
    y = ty;
    vx = vy = 0;
    paint();
  }
  viewer.addEventListener("cancel", prepareReturn);
  viewer
    .querySelector(".dismiss")!
    .addEventListener("click", prepareReturn, true);
  viewer.addEventListener("close", () => {
    if (!active || !items.length) return;
    const title = viewer.querySelector("#caption")?.textContent;
    const index = items.findIndex((item) => item.title === title);
    if (index >= 0) center(index);
    open.focus({ preventScroll: true });
  });
  return {
    center,
    fx,
    get selected() {
      return selected;
    },
    update(data: Item[] | null) {
      const entering = !active && data !== null;
      active = data !== null;
      document.body.classList.remove("overview");
      touches.clear();
      pinch = 0;
      saved = null;
      fx.reset();
      if (!data?.length) zoom = target = 1;
      if (!active) list.classList.remove("atlas");
      cancelAnimationFrame(frame);
      frame = 0;
      clearTimeout(wheelTimer);
      pointer = -1;
      blocked = dragging = false;
      list.classList.remove("dragging");
      const keep =
        data?.length === items.length &&
        items.every((t, i) => t.title === data[i].title);
      items = data || [];
      nodes = Array.from(list.children) as HTMLLIElement[];
      hud.hidden = !items.length;
      hud.classList.toggle("one", items.length === 1);
      clearTimeout(lightTimer);
      vx = vy = 0;
      if (!items.length) lights.replaceChildren();
      if (!items.length) return;
      selected = -1;
      if (!keep) x = y = tx = ty = 0;
      rows =
        items.length < 21
          ? 1
          : Math.max(
              3,
              Math.round(
                Math.sqrt(items.length * (innerWidth < 650 ? 1.75 : 0.6)),
              ),
            );
      // Center each row on a real poster, including the row straddling index zero.
      cols = Array.from(
        { length: rows },
        (_, r) =>
          Math.ceil(((r + 0.5) * items.length) / rows) -
          Math.ceil(((r - 0.5) * items.length) / rows),
      );
      mapControl.setAttribute("aria-valuemax", String(items.length));
      const spacing = 148 / Math.max(...cols);
      points = items.map((_, i) => {
        const { col, row } = locate(i);
        return {
          left: 87 + col * spacing,
          top: 45 + wrap(row, rows) * (78 / rows),
        };
      });
      if (rows === 1) y = ty = 0;
      list.classList.toggle("strip", rows === 1);

      if (!sheet.src) {
        sheet.src = "/wall-preview.webp";
        list.style.setProperty("--preview-sheet", 'url("/wall-preview.webp")');
      }
      nodes.forEach((node, i) => {
        const cell = cells.get(cover(items[i].title));
        if (cell != null) {
          node.classList.add("thumbnail");
          const percent = 100 / Math.max(1, span - 1);
          node.style.backgroundPosition =
            (cell % span) * percent +
            "% " +
            Math.floor(cell / span) * percent +
            "%";
          node.style.backgroundSize = span * 100 + "% " + span * 100 + "%";
        }
        node.hidden = true;
        for (const b of node.querySelectorAll("button")) b.tabIndex = -1;
        const art = new Image();
        art.alt = "";
        art.draggable = false;
        art.decoding = "async";
        art.onerror = () => {
          art.onerror = null;
          art.src = "/lens/northbound.webp";
        };
        node.prepend(art);
      });
      size();
      paint();
      if (entering && !reduced) {
        nodes.forEach((node, i) => {
          if (node.hidden) return;
          const { row, col } = locate(i);
          const distance = Math.hypot(wrap(row, rows), col);
          node.animate(
            [
              { opacity: 0, translate: "0 42px", scale: 0.91 },
              { opacity: node.style.opacity, translate: "0 0", scale: 1 },
            ],
            {
              duration: 570,
              delay: distance * 42,
              fill: "backwards",
              easing: ease,
            },
          );
        });
      }
    },
  };
}
