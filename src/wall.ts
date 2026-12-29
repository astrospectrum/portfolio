import { reviews } from "./collection";
import { optics } from "./optics";
import { cover, originals } from "./library";
import { reduced } from "./preferences";

type Item = { title: string; category: string; rating?: number };
const overviewZoom = 0.69;
const wrap = (v: number, n: number) => v - n * Math.floor(v / n + 0.5);
const clamp = (v: number, n: number) => Math.max(-n, Math.min(n, v));
export function posterWall(
  list: HTMLOListElement,
  ensureBookmark: (row: HTMLLIElement, title: string) => void,
) {
  const hud = document.querySelector<HTMLElement>(".wall-hud")!;
  const cells = new Map(
    [...originals.keys()].map((id, i) => ["/posters/" + id + ".webp", i]),
  );
  const span = Math.ceil(Math.sqrt(cells.size));
  const sheet = new Image();
  const fx = optics(list, sheet, span);
  sheet.fetchPriority = "low";
  sheet.onload = () => list.classList.add("previews-ready");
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
  type Anchor = { u: number; v: number; mx: number; my: number; even: boolean };
  let anchor: Anchor | null = null;
  const curvature = (z: number) =>
    Math.min(1, Math.max(0, (z - overviewZoom) / (1 - overviewZoom)));
  const spreadAt = (z: number) =>
    Math.max(0, (overviewZoom - z) / (overviewZoom - minimum));

  // Invert the same curved projection used by paint. Coordinates are in
  // poster pitches, so the anchor survives the transition to a flat sheet.
  function offsetAt(mx: number, my: number, z: number) {
    const curve = curvature(z);
    const horizontal = mx / z;
    let u = horizontal;
    for (let i = 0; curve && i < 6; i++)
      u = horizontal / (1 - curve * 0.075 * Math.min(2.7, Math.abs(u)));
    const v =
      (my / z + ((curve * 0.044 * step) / pitch) * u * u) /
      (1 - curve * 0.042 * Math.min(Math.abs(u), 3));
    return { u, v };
  }
  function captureAnchor(mx: number, my: number) {
    const { u, v } = offsetAt(mx, my, zoom);
    const row = Math.round(y + v);
    const even = cols[((row % rows) + rows) % rows] % 2 === 0;
    return {
      u: x + u - (even ? spreadAt(zoom) / 2 : 0),
      v: y + v,
      mx,
      my,
      even,
    };
  }
  function align(point: Anchor) {
    const { u, v } = offsetAt(point.mx, point.my, zoom);
    if (items.length > 1)
      x = tx = point.u - u + (point.even ? spreadAt(zoom) / 2 : 0);
    if (rows > 1) y = ty = point.v - v;
    vx = vy = 0;
  }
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
  function magnify(value: number, point: Anchor | null = null) {
    if (point || value < overviewZoom) emphasize(false);
    anchor = point;
    target = Math.max(minimum, Math.min(2.2, value));
    const label =
      target <= minimum + 0.001 ? "All" : Math.round(target * 100) + "%";
    if (level.textContent !== label) {
      level.textContent = label;
      level.setAttribute(
        "aria-label",
        label + (target === 1 ? ", show all posters" : ", reset zoom"),
      );
    }
    if (minus.disabled !== target <= minimum)
      minus.disabled = target <= minimum;
    if (plus.disabled !== target >= 2.2) plus.disabled = target >= 2.2;
    if (target !== zoom || point) schedule();
  }
  minus.onclick = () => magnify(target / 1.45);
  plus.onclick = () => magnify(target * 1.45);
  level.onclick = () => magnify(Math.abs(target - 1) < 0.01 ? minimum : 1);
  const open = hud.querySelector<HTMLButtonElement>(".wall-open")!;
  const map = hud.querySelector("canvas")!.getContext("2d")!;
  const mapBase = document.createElement("canvas");
  mapBase.width = map.canvas.width;
  mapBase.height = map.canvas.height;
  const dots = mapBase.getContext("2d")!;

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
    positions: {
      row: number;
      col: number;
      url: string;
      cell?: number;
      left?: number;
      top?: number;
      scale?: number;
      alpha?: number;
      layer?: number;
      inView?: boolean;
      distant?: boolean;
    }[] = [],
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
  // Dwell on a cover before moving it. Pointer movement, rather than
  // pointerenter, keeps the next cover from chasing a stationary cursor.
  const focusDelay = 1000;
  let focusTimer = 0;
  let settleTimer = 0;
  let holdTimer = 0;
  let candidate: HTMLLIElement | null = null;
  function cancelFocus() {
    clearTimeout(focusTimer);
    candidate = null;
  }
  function cancelPending() {
    cancelFocus();
    clearTimeout(settleTimer);
    settleTimer = 0;
  }
  function deferFocus(row: HTMLLIElement, selector: string) {
    if (candidate === row) return;
    cancelPending();
    candidate = row;
    focusTimer = window.setTimeout(() => {
      candidate = null;
      if (row.matches(selector) && !viewer.open && !fx.comparing())
        center(nodes.indexOf(row), true);
    }, focusDelay);
  }
  list.addEventListener("pointermove", (event) => {
    if (!active || event.pointerType !== "mouse") return;
    const target = event.target as Element;
    const row = target.closest("li");
    if (
      !row ||
      target.closest(".bookmark") ||
      event.buttons ||
      pointer >= 0 ||
      dragging ||
      coasting ||
      anchor ||
      zoom < overviewZoom ||
      fx.comparing()
    )
      return cancelFocus();
    deferFocus(row, ":hover");
  });
  list.addEventListener("pointerleave", cancelFocus);
  list.addEventListener("focusout", cancelFocus);
  for (const event of ["pointerdown", "wheel", "keydown"])
    window.addEventListener(event, cancelPending, {
      capture: true,
      passive: true,
    });
  window.addEventListener("blur", cancelPending);
  list.addEventListener("focusin", (event) => {
    const button = event.target as HTMLElement;
    const row = button.closest("li");
    if (
      active &&
      row &&
      pointer < 0 &&
      button.matches(":focus-visible") &&
      !viewer.open
    )
      deferFocus(row, ":focus-within");
  });
  let vx = 0,
    vy = 0,
    lightTimer = 0;
  let pendingTint = false;
  const lights = document.createElement("div");
  lights.className = "wall-light";
  lights.setAttribute("aria-hidden", "true");
  list.parentElement!.before(lights);
  const title = open.querySelector("strong")!;
  const meta = open.querySelector("small")!;
  const fields = Array.from({ length: 3 }, () =>
    document.createElement("span"),
  );
  meta.replaceChildren(...fields);
  let titleMotion: Animation | undefined;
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
        if (
          !active ||
          zoom < overviewZoom ||
          image.parentElement !== nodes[selected]
        )
          return;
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

  const friction = 5.8;
  let coasting = false;
  let autoCentering = false;
  // Use the wall's existing animation clock, including when a cover starts
  // exactly at center. A new gesture can reverse the emphasis mid-glide.
  let emphasis = 0;
  let emphasizing = false;
  function emphasize(on: boolean) {
    if (on === emphasizing) return;
    emphasizing = on;
    list.classList.toggle("spotlight", on);
    schedule();
  }
  // Exact critically damped spring, using elapsed seconds at any refresh rate.
  function follow(
    position: number,
    target: number,
    velocity: number,
    dt: number,
  ) {
    // A target one decay length ahead makes this exact exponential
    // friction on release. Explicit navigation uses the faster spring.
    // Automatic focus takes ~600 ms to cover 99% of the distance.
    const frequency = coasting ? friction : autoCentering ? 11 : 16;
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
    step = Math.min(
      height * 0.425,
      Math.max(width * 0.212, Math.min(250, width * 0.58)),
    );
    pitch = step * 1.43;
    const fitting = target === minimum;
    minimum = Math.min(
      0.58,
      (width * 0.96) / ((Math.max(...cols) + 1) * step),
      (height * 0.6) / ((rows + 0.5) * pitch),
    );
    magnify(fitting ? minimum : target);
    list.style.setProperty("--poster-width", step * 0.88 + "px");
    list.style.setProperty("--poster-height", step * 1.32 + "px");
  }
  function locate(index: number) {
    const row = Math.round((index * rows) / items.length);
    return { row, col: index - Math.round((row * items.length) / rows) };
  }
  function center(i: number, automatic = false) {
    if (!items[i]) return;
    const { row, col } = locate(i);
    // Take the shortest path from the visible position, even during inertia.
    ty = y + wrap(row - y, rows);
    tx = x + wrap(col - x, cols[row % rows]);
    vx = vy = 0;
    snap(automatic);
  }
  // Keep offscreen titles available to search without constructing images
  // or assigning sprite styles until a tile first enters the viewport.
  function setupTile(i: number, art = new Image()) {
    const node = nodes[i];
    const { cell, url } = positions[i];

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

    // Keep the sheet visible until the individual image has decoded.
    art.onload = () => node.classList.add("loaded-cover");
    if (art.naturalWidth) node.classList.add("loaded-cover");
    art.alt = "";
    art.draggable = false;
    art.decoding = "async";
    art.onerror = () => {
      if (!art.hasAttribute("src")) return;
      if (art.dataset.small) {
        delete art.dataset.small;
        art.src = url;
        if (resident.has(art)) retain(art, 500 * 750);
        return;
      }
      art.onerror = null;
      art.src = "/lens/northbound.webp";
    };
    node.prepend(art);
  }
  function showTile(i: number) {
    const node = nodes[i];
    if (!node.hidden) return;
    if (!(node.firstElementChild instanceof HTMLImageElement)) setupTile(i);
    node.hidden = false;
  }
  // Budget decoded RGBA bytes, rather than treating a small side cover
  // like a full-size poster. Never evict a visible image or the landing tile.
  const memory = (navigator as Navigator & { deviceMemory?: number })
    .deviceMemory;
  const resident = new Map<HTMLImageElement, number>();
  let bytes = 0;
  let landing = -1;
  function retain(image: HTMLImageElement, pixels: number) {
    bytes -= resident.get(image) ?? 0;
    resident.delete(image);
    resident.set(image, pixels * 4);
    bytes += pixels * 4;
  }
  function trimPosters() {
    const mb =
      memory && memory <= 2
        ? 12
        : width <= 680
          ? memory && memory >= 8
            ? 32
            : 20
          : 48;
    const limit = mb * 1024 * 1024;
    if (bytes <= limit + 2 * 1024 * 1024) return;
    for (const [image, cost] of resident) {
      if (
        !image.parentElement?.hidden ||
        image.parentElement === nodes[landing]
      )
        continue;
      image.parentElement.classList.remove("loaded-cover");
      image.removeAttribute("src");
      resident.delete(image);
      bytes -= cost;
      if (bytes <= limit) break;
    }
  }
  function requestCover(i: number, central: boolean, scale: number) {
    const tile = positions[i];
    const image = nodes[i].firstElementChild as HTMLImageElement;
    const small = image.dataset.small;
    if (
      image.hasAttribute("src") &&
      !(
        small &&
        (scale > 1.1 || (small === "288" && (central || width >= 680)))
      )
    )
      return;
    image.fetchPriority = central ? "high" : "low";
    if (tile.cell != null && scale <= 1.1) {
      if (import.meta.env.PROD && !central && width < 680) {
        image.dataset.small = "288";
        image.src = "/preview/288" + tile.url;
        retain(image, 288 * 432);
      } else {
        image.dataset.small = "440";
        image.src = "/preview/440" + tile.url.replace(/\.webp$/, ".avif");
        retain(image, 440 * 660);
      }
    } else {
      delete image.dataset.small;
      image.src = tile.url;
      if (tile.cell != null) retain(image, 500 * 750);
    }
  }

  // Index wrapped columns once. Only rebuild the projection window when
  // crossing a tile boundary or when the visible radius changes.
  let bands: number[][] = [];
  const candidates: number[] = [];
  let originCol = NaN,
    originRow = NaN,
    radiusX = 0,
    radiusY = 0;
  function windowTiles(wide: boolean, curve: number) {
    const cx = Math.round(x),
      cy = Math.round(y);
    // Include half a cell for rounding and the overview's staggered rows.
    const reach =
      (width / (2 * step * zoom) + (wide ? 0.5 : 0.74)) /
      (1 - curve * 0.075 * 2.7);
    const rx = Math.floor(reach + (wide ? 1 : 0.5));
    const ry = Math.floor(
      0.5 +
        (wide
          ? height / (2 * pitch * zoom) + 0.5
          : ((height * 0.55) / (pitch * zoom) +
              0.6 +
              ((curve * 0.044 * step) / pitch) * reach * reach) /
            (1 - curve * 0.042 * 3)),
    );
    if (
      cx === originCol &&
      cy === originRow &&
      rx === radiusX &&
      ry === radiusY
    )
      return;
    originCol = cx;
    originRow = cy;
    radiusX = rx;
    radiusY = ry;
    const previous = candidates.splice(0);
    const heightCount = Math.min(rows, 2 * ry + 1);
    for (let r = 0; r < heightCount; r++) {
      const band = bands[(((cy - ry + r) % rows) + rows) % rows];
      const n = band.length;
      const count = Math.min(n, 2 * rx + 1);
      let slot = (((cx - rx) % n) + n) % n;
      for (let k = 0; k < count; k++) {
        const i = band[slot];
        candidates.push(i);
        positions[i].inView = true;
        if (++slot === n) slot = 0;
      }
    }
    for (const i of previous)
      if (!positions[i].inView && !nodes[i].hidden) nodes[i].hidden = true;
    for (const i of candidates) positions[i].inView = false;
  }
  function predictLanding() {
    const row = ((Math.round(ty) % rows) + rows) % rows;
    const band = bands[row];
    landing =
      band[((Math.round(tx) % band.length) + band.length) % band.length];
    const node = nodes[landing];
    if (!(node.firstElementChild instanceof HTMLImageElement))
      setupTile(landing);
    requestCover(landing, true, target);
    // The destination can still be outside the projection window at release.
    // Decode it while the sheet carries momentum, before it becomes visible.
    const image = node.firstElementChild as HTMLImageElement;
    if (!image.complete) void image.decode().catch(() => {});
  }
  // The sheet carries fractional pan and zoom. Rebase occasionally so
  // the browser never needs a full-size layer for every poster at once.
  let basis = 0,
    wholeX = 0,
    wholeY = 0;
  function paint() {
    if (!active || !items.length || !step) return;
    const cy = height * 0.49;
    // Flatten the gallery before the whole collection comes into view.
    const wide = zoom < overviewZoom;
    const spread = spreadAt(zoom);
    const curve = curvature(zoom);
    const lift = 0.065 * emphasis * emphasis * (3 - 2 * emphasis);
    const speed = reduced
      ? 0
      : Math.min(
          1,
          dragging ? Math.hypot(dx, dy) / 2 : Math.hypot(vx, vy) / 12,
        );
    const changingView = wide !== list.classList.contains("atlas");
    list.classList.toggle("close-reading", zoom > 1.48);
    if (changingView) {
      list.classList.toggle("atlas", wide);
      document.body.classList.toggle("overview", wide);
      if (!wide) list.style.removeProperty("transform");
    }
    if (wide) {
      if (changingView || zoom > basis * 1.5 || zoom < basis / 1.5)
        basis = zoom;
      if (changingView || Math.abs(x - wholeX) * step * zoom > width * 0.24)
        wholeX = Math.round(x);
      if (changingView || Math.abs(y - wholeY) * pitch * zoom > height * 0.24)
        wholeY = Math.round(y);
      const panX = (wholeX - x) * step * zoom;
      const panY = (wholeY - y) * pitch * zoom;
      list.style.transform = `translate3d(${panX}px,${panY}px,0) scale(${zoom / basis})`;
    }
    let nearest = Infinity,
      focus = 0;
    // Each band wraps at its own length so an incomplete last row leaves no gap.
    windowTiles(wide, curve);
    const fast = pinch || holdTimer || speed >= 0.28 || target < overviewZoom;
    const settling = coasting || settleTimer || autoCentering;
    const landingX = Math.round(tx),
      landingY = Math.round(ty);
    for (const i of candidates) {
      const node = nodes[i],
        tile = positions[i],
        { row, col } = tile;
      const u = items.length === 1 ? 0 : wrap(col - x, cols[row % rows]),
        v = rows === 1 ? 0 : wrap(row - y, rows);
      const dist = u * u + v * v;
      if (dist < nearest || (dist === nearest && i < focus)) {
        nearest = dist;
        focus = i;
      }
      // Use a flat 2D layer and one shared contact sheet. Keep real buttons
      // in place for pointer hit testing, keyboard navigation and comparison.
      if (wide) {
        // Center even rows between two covers. The wrap seam then sits
        // between snap points, away from tiny movements during a pinch.
        const count = cols[row % rows];
        const offset = count % 2 === 0 ? 0.5 * spread : 0;
        const left = width / 2 + wrap(u + offset, count) * step * zoom;
        const top = cy + v * pitch * zoom;
        const visible =
          Math.abs(left - width / 2) < width / 2 + step * zoom * 0.5 &&
          Math.abs(top - height / 2) < height / 2 + pitch * zoom * 0.5;
        if (!visible) {
          if (!node.hidden) node.hidden = true;
          continue;
        }
        showTile(i);
        const slotX =
          Math.round(wrap(u + offset, count) + x - offset) - wholeX + offset;
        const slotY = Math.round(v + y) - wholeY;
        const localX = width / 2 + slotX * step * basis - step * 0.44;
        const localY = cy + slotY * pitch * basis - step * 0.66;
        if (
          tile.left !== localX ||
          tile.top !== localY ||
          tile.scale !== basis
        ) {
          tile.left = localX;
          tile.top = localY;
          tile.scale = basis;
          node.style.transform = `translate(${localX}px,${localY}px) scale(${basis})`;
        }
        if (failed || tile.cell == null) {
          const art = node.firstElementChild as HTMLImageElement;
          if (!art.hasAttribute("src")) art.src = tile.url;
        }
        continue;
      }
      tile.scale = undefined;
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
      showTile(i);
      // Use the shared cover sheet through a fling or pinch. Load the
      // predicted destination on release and sharpen neighbors as we settle.
      if (failed || tile.cell == null || (!sheet.naturalWidth && dist <= 0.5)) {
        requestCover(i, dist <= 0.5, zoom);
      } else if (!fast && dist < (width < 680 ? 1.8 : 5)) {
        // Fractional positions can briefly put several covers inside the
        // upgrade radius. Only sharpen the final neighborhood during inertia.
        const du = settling ? wrap(col - landingX, cols[row % rows]) : u;
        const dv = settling ? wrap(row - landingY, rows) : v;
        const remaining = du * du + dv * dv;
        if (
          remaining <= 0.5 ||
          (remaining < (width < 680 ? 1.8 : 5) && speed < 0.09)
        )
          requestCover(i, remaining <= 0.5, zoom);
      }
      const scale =
        zoom *
        (1 +
          curve *
            (-0.102 * Math.min(abs, 3) -
              0.078 * Math.min(far, 2) +
              (0.048 + lift) * Math.exp(-dist * 4) -
              speed * 0.045));
      const tilt = curve * clamp(u * 11, 34);
      const opacity = Math.max(0.24, 1 - curve * (0.135 * abs + 0.22 * far));
      const distant = !reduced && dist > 3.65;
      if (tile.distant !== distant) {
        node.classList.toggle("distant", distant);
        tile.distant = distant;
      }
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
      const alpha = Math.round(opacity * 1000);
      const layer = Math.max(1, 100 - Math.round(dist * 5));
      if (tile.alpha !== alpha) {
        tile.alpha = alpha;
        node.style.opacity = String(alpha / 1000);
      }
      if (tile.layer !== layer) {
        tile.layer = layer;
        node.style.zIndex = String(layer);
      }
    }
    if (!coasting) landing = -1;
    if (!wide) trimPosters();
    fx.motion(
      nodes[focus],
      wide ? 0 : speed,
      dragging ? dx : vx,
      positions[focus].cell,
    );
    if (changingView || focus !== selected) {
      clearTimeout(lightTimer);
      pendingTint = !wide;
    }
    // A new tint changes inherited colors across the whole room. Skip
    // passing titles until the selected cover slows into view.
    if (pendingTint && !dragging && !pinch && speed < 0.15) {
      pendingTint = false;
      illuminate(nodes[focus].querySelector("img")!);
    }
    if (focus !== selected) {
      if (!wide && selected >= 0) fx.tick();
      const old = nodes[selected];
      old?.classList.remove("centered");
      if (old) for (const b of old.querySelectorAll("button")) b.tabIndex = -1;
      const node = nodes[focus];
      ensureBookmark(node, items[focus].title);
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
      fields[0].textContent = item.category;
      fields[1].textContent =
        item.rating != null ? item.rating + " / 10" : "Unrated";
      fields[2].textContent = pad(focus + 1) + " / " + pad(items.length);
      if (!reduced && !wide) {
        titleMotion?.cancel();
        titleMotion = title.animate(
          [
            { opacity: 0.45, transform: "translateY(9px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 310, easing: ease },
        );
      }
      mapControl.setAttribute("aria-valuenow", String(focus + 1));
      mapControl.setAttribute("aria-valuetext", item.title);
      map.clearRect(0, 0, mapBase.width, mapBase.height);
      map.drawImage(mapBase, 0, 0);
      map.fillStyle = "#ff7236";
      const { left, top } = points[focus];
      map.fillRect(left - 4.6, top - 4.6, 9.2, 9.2);
    }
  }
  // Measure the active display cadence instead of assuming a fixed first
  // step when a drag wakes the animation clock.
  let interval = 1000 / 60;
  function tick(now: number) {
    frame = 0;
    const elapsed = last ? now - last : interval;
    if (elapsed >= 6 && elapsed <= 20) interval += (elapsed - interval) * 0.2;
    const dt = Math.max(0, Math.min(48, elapsed)) / 1000;
    last = now;
    // Interpolate magnification in log space for an even perceived speed.
    zoom =
      reduced || pinch
        ? target
        : target * Math.pow(zoom / target, Math.exp(-dt * 15));
    if (Math.abs(target - zoom) < 0.0008) zoom = target;
    if (anchor) {
      align(anchor);
      if (!pinch && zoom === target) anchor = null;
    } else if (reduced || pointer >= 0) {
      x = tx;
      y = ty;
      vx = vy = 0;
    } else {
      [x, vx] = follow(x, tx, vx, dt);
      [y, vy] = follow(y, ty, vy, dt);
    }
    const goal = Number(emphasizing);
    emphasis = reduced
      ? goal
      : Math.max(
          0,
          Math.min(1, emphasis + (emphasizing ? dt / 0.52 : -dt / 0.22)),
        );
    const settled =
      Math.abs(target - zoom) < 0.0008 &&
      Math.abs(tx - x) + Math.abs(ty - y) < 0.0006 &&
      Math.abs(vx) + Math.abs(vy) < 0.01;
    if (settled) {
      coasting = false;
      autoCentering = false;
      vx = vy = 0;
      x = tx;
      y = ty;
      zoom = target;
    }
    paint();
    if (!settled || emphasis !== goal) frame = requestAnimationFrame(tick);
  }
  function schedule() {
    if (!frame) {
      last = 0;
      frame = requestAnimationFrame(tick);
    }
  }
  function snap(automatic = false) {
    autoCentering = automatic;
    emphasize(zoom >= overviewZoom);
    anchor = null;
    coasting = false;
    tx = Math.round(tx);
    ty = rows > 1 ? Math.round(ty) : 0;
    schedule();
  }
  const resize = new ResizeObserver(([entry]) => {
    const w = Math.round(entry.contentRect.width);
    const h = Math.round(entry.contentRect.height);
    if (active && items.length && w && h && (width !== w || height !== h)) {
      width = w;
      height = h;
      size();
      paint();
    }
  });
  resize.observe(list);
  list.addEventListener("pointerdown", (e) => {
    if (!active || !items.length || e.button !== 0 || fx.comparing()) return;
    if (e.pointerType === "touch") {
      if (touches.size >= 2) return;
      touches.set(e.pointerId, e);
      if (touches.size === 2) {
        // A poster may leave the viewport mid-pinch. Capture both fingers
        // on the stationary wall so hiding a tile cannot cancel the gesture.
        for (const id of touches.keys()) list.setPointerCapture(id);
        emphasize(false);
        magnify(zoom);
        pinch = distance() || 1;
        baseline = zoom;
        const [mx, my] = midpoint();
        anchor = captureAnchor(mx, my);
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
    if (target !== zoom) magnify(zoom);
    anchor = null;
    // A touch that brakes a moving wall shouldn't open the passing cover.
    blocked =
      coasting &&
      e.pointerType === "touch" &&
      Math.hypot(vx * step, vy * pitch) * zoom > 90;
    coasting = false;
    autoCentering = false;
    dragging = false;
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
    if (pinch && anchor && touches.size === 2) {
      [anchor.mx, anchor.my] = midpoint();
      magnify((baseline * distance()) / pinch, anchor);
      return;
    }
    if (e.pointerId !== pointer) return;
    if (!dragging && Math.hypot(e.clientX - startX, e.clientY - startY) < 6)
      return;
    if (!dragging) {
      dragging = true;
      emphasize(false);
      list.setPointerCapture(pointer);
      list.classList.add("dragging");
    }
    // Time-based smoothing gives 60 Hz and 120 Hz gestures the same weight.
    const dt = Math.max(1, e.timeStamp - time);
    const weight = 1 - Math.exp(-dt / 36);
    dx += ((px - e.clientX) / dt - dx) * weight;
    dy += ((py - e.clientY) / dt - dy) * weight;
    px = e.clientX;
    py = e.clientY;
    time = e.timeStamp;
    const verticalStrip =
      rows === 1 && Math.abs(startY - py) > Math.abs(startX - px);
    tx = originX + (verticalStrip ? startY - py : startX - px) / (step * zoom);
    ty = rows === 1 ? 0 : originY + (startY - py) / (pitch * zoom);
    // Holding a drag still should resolve the artwork before finger-up.
    clearTimeout(holdTimer);
    holdTimer = window.setTimeout(() => {
      holdTimer = 0;
      dx = dy = 0;
      schedule();
    }, 110);
    schedule();
  });
  function end(e: PointerEvent) {
    touches.delete(e.pointerId);
    clearTimeout(holdTimer);
    holdTimer = 0;
    if (pinch && touches.size < 2) {
      pinch = 0;
      // Commit the last pinch sample even when both fingers lift before RAF.
      zoom = target;
      if (anchor) align(anchor);
      anchor = null;
      schedule();
      const remaining = touches.values().next().value;
      if (remaining && items.length > 1 && e.type === "pointerup") {
        pointer = remaining.pointerId;
        px = startX = remaining.clientX;
        py = startY = remaining.clientY;
        originX = x;
        originY = y;
        time = e.timeStamp;
        dx = dy = 0;
      }
      return;
    }
    if (e.pointerId !== pointer) return;
    pointer = -1;
    list.classList.remove("dragging");
    if (!dragging) return;
    blocked = true;
    x = tx;
    y = ty;
    const age = Math.max(0, e.timeStamp - time);
    if (!reduced && e.type === "pointerup" && age < 90) {
      const verticalStrip =
        rows === 1 && Math.abs(startY - py) > Math.abs(startX - px);
      const decay = Math.exp(-age / 45);
      const sx = (verticalStrip ? dy : dx) * decay;
      const sy = rows === 1 ? 0 : dy * decay;
      // Limit the vector as a whole to preserve diagonal flick direction.
      const speed = Math.hypot(sx, sy);
      if (speed > 0.06) {
        const gain = (Math.min(1, 3 / speed) * 1000) / zoom;
        vx = (sx * gain) / step;
        vy = (sy * gain) / pitch;
        tx += vx / friction;
        ty += vy / friction;
        coasting = true;
        if (zoom >= overviewZoom) predictLanding();
      }
    }
    // Inertia runs during the delay. New input cancels the pending snap.
    if (zoom >= overviewZoom)
      settleTimer = window.setTimeout(() => {
        settleTimer = 0;
        snap(true);
      }, focusDelay);
    schedule();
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
        if (zoom < overviewZoom && e.detail) {
          center(nodes.indexOf(row));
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
  list.addEventListener(
    "wheel",
    (e) => {
      if (!active || !items.length) return;
      e.preventDefault();
      if (pointer >= 0 || pinch) return;
      coasting = false;
      autoCentering = false;
      emphasize(false);
      if (
        e.ctrlKey ||
        (!e.shiftKey && Math.abs(e.deltaY) >= Math.abs(e.deltaX))
      ) {
        const amount = e.deltaY * (e.deltaMode ? 24 : 1);
        const point = captureAnchor(
          (e.clientX - width / 2) / step,
          (e.clientY - height * 0.49) / pitch,
        );
        magnify(
          target *
            Math.exp(-clamp(amount * (e.ctrlKey ? 0.012 : 0.0026), 0.47)),
          point,
        );
        return;
      }
      anchor = null;
      tx += clamp(e.deltaX || e.deltaY, 150) / (step * zoom);
      schedule();
      settleTimer = window.setTimeout(() => {
        settleTimer = 0;
        snap(true);
      }, focusDelay);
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
  viewer.addEventListener("close", () => {
    if (!active || !items.length) return;
    open.focus({ preventScroll: true });
  });
  return {
    center,
    followViewer(i: number) {
      if (!active) return;
      cancelPending();
      if (zoom < overviewZoom) magnify(1);
      center(i);
    },
    fx,
    position: () => ({ x, y, zoom, rows, selected }),
    restore(pos: {
      x: number;
      y: number;
      zoom: number;
      rows: number;
      selected: number;
    }) {
      if (!active || !items.length) return;
      magnify(pos.zoom);
      zoom = target;
      if (pos.rows === rows) {
        x = tx = pos.x;
        y = ty = pos.y;
      } else if (items[pos.selected]) center(pos.selected);
      paint();
    },
    get busy() {
      return (
        active &&
        (pointer >= 0 ||
          !!pinch ||
          !!frame ||
          !!candidate ||
          !!settleTimer ||
          fx.comparing())
      );
    },
    get selected() {
      return selected;
    },
    update(data: Item[] | null) {
      cancelPending();
      const entering = !active && data !== null;
      active = data !== null;
      document.body.classList.remove("overview");
      list.classList.remove("atlas", "spotlight");
      emphasizing = false;
      emphasis = 0;
      list.style.removeProperty("transform");
      anchor = null;
      coasting = false;
      autoCentering = false;
      clearTimeout(holdTimer);
      holdTimer = 0;
      resident.clear();
      bytes = 0;
      landing = -1;
      candidates.length = 0;
      originCol = NaN;
      touches.clear();
      pinch = 0;
      saved = null;
      fx.reset();
      if (!data?.length) zoom = target = 1;
      cancelAnimationFrame(frame);
      frame = 0;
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
      if (!items.length) {
        lights.replaceChildren();
        document.getElementById("opening-cover")?.remove();
        width = height = 0;
        return;
      }
      selected = -1;
      if (!keep) x = y = tx = ty = 0;
      // Fit the space between the toolbar and caption. An odd row count
      // keeps the focused cover in the middle even at the smallest scale.
      // The fixed stage fills the viewport. Avoid forcing layout of the
      // newly inserted catalog. ResizeObserver tracks any later changes.
      if (entering || !width || !height) {
        width = window.innerWidth;
        height = window.innerHeight;
      }
      const aspect = (height * 0.6) / (width * 0.96);
      const ideal = Math.sqrt((items.length * aspect) / 1.43);
      rows = items.length < 21 ? 1 : Math.max(3, 2 * Math.floor(ideal / 2) + 1);
      // Center each row on a real poster, including the row straddling index zero.
      cols = Array.from(
        { length: rows },
        (_, r) =>
          Math.ceil(((r + 0.5) * items.length) / rows) -
          Math.ceil(((r - 0.5) * items.length) / rows),
      );
      mapControl.setAttribute("aria-valuemax", String(items.length));
      const spacing = 148 / Math.max(...cols);
      positions = items.map((item, i) => {
        const url = cover(item.title);
        return { ...locate(i), url, cell: cells.get(url) };
      });
      bands = cols.map((n) => new Array<number>(n));
      positions.forEach(({ row, col }, i) => {
        const band = bands[row % rows];
        band[(col + band.length) % band.length] = i;
      });
      points = positions.map(({ col, row }) => {
        return {
          left: 87 + col * spacing,
          top: 45 + wrap(row, rows) * (78 / rows),
        };
      });
      dots.clearRect(0, 0, mapBase.width, mapBase.height);
      dots.fillStyle = "#fffc";
      for (const { left, top } of points)
        dots.fillRect(left - 1.4, top - 1.4, 2.8, 2.8);
      if (rows === 1) y = ty = 0;
      list.classList.toggle("strip", rows === 1);

      if (!sheet.src) {
        sheet.src = "/wall-preview.webp";
        list.style.setProperty("--preview-sheet", 'url("/wall-preview.webp")');
      }
      const opening =
        document.querySelector<HTMLImageElement>("#opening-cover");
      if (opening) {
        opening.remove();
        opening.removeAttribute("id");
        if (
          positions[0].cell != null &&
          !opening.naturalWidth &&
          opening.complete
        ) {
          opening.removeAttribute("src");
        }
        if (
          opening.getAttribute("src") ===
          "/preview/440" + positions[0].url.replace(/\.webp$/, ".avif")
        ) {
          setupTile(0, opening);
          opening.dataset.small = "440";
          retain(opening, 440 * 660);
        }
      }
      size();
      paint();
      if (entering && !reduced && zoom >= overviewZoom) {
        nodes.forEach((node, i) => {
          if (node.hidden || (i === 0 && opening)) return;
          const { row, col } = locate(i);
          const distance = Math.hypot(wrap(row, rows), col);
          node.animate(
            [
              { opacity: i === 0 ? 0.65 : 0, translate: "0 42px", scale: 0.91 },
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
