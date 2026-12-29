import { reduced } from "./preferences";
import { cover } from "./library";
import "./explore.css";

// A single small WebGL surface follows the leading poster during fast motion.
function liquid(sheet: HTMLImageElement, span: number) {
  const output = document.createElement("canvas");
  output.className = "liquid";
  output.width = 256;
  output.height = 384;
  const gl = output.getContext("webgl", {
    alpha: false,
    antialias: false,
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return;
  const program = gl.createProgram()!;
  function shader(kind: number, source: string) {
    const s = gl!.createShader(kind)!;
    gl!.shaderSource(s, source);
    gl!.compileShader(s);
    gl!.attachShader(program, s);
  }
  shader(
    gl.VERTEX_SHADER,
    "attribute vec2 p; varying vec2 uv; void main(){gl_Position=vec4(p,0.,1.);uv=vec2(p.x,-p.y)*.5+.5;}",
  );
  shader(
    gl.FRAGMENT_SHADER,
    `precision mediump float; varying vec2 uv; uniform sampler2D art; uniform float flow; uniform vec4 region;
 void main(){vec2 q=uv; q.x+=flow*.047*sin(uv.y*5.4)*sin(uv.x*3.14159);q.y+=flow*.013*sin(uv.x*6.)*sin(uv.y*3.14159); gl_FragColor=texture2D(art,region.xy + clamp(q,0.,1.)*region.zw);}`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const p = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  function texture() {
    const tex = gl!.createTexture();
    gl!.bindTexture(gl!.TEXTURE_2D, tex);
    for (const axis of [gl!.TEXTURE_WRAP_S, gl!.TEXTURE_WRAP_T])
      gl!.texParameteri(gl!.TEXTURE_2D, axis, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
    return tex;
  }
  const cover = texture(),
    atlas = texture();
  const uniform = gl.getUniformLocation(program, "flow");
  const region = gl.getUniformLocation(program, "region");
  let uploaded = false,
    lastCover = "",
    lastCell: number | undefined;
  return (node: HTMLElement | null, flow: number, cell?: number) => {
    const image = node?.firstElementChild as HTMLImageElement | undefined;
    if (!node || !image || Math.abs(flow) < 0.055 || gl.isContextLost()) {
      output.remove();
      return;
    }
    // The same small texture serves every passing cover. Clamp to pixel
    // centers to keep the ripple from sampling the neighboring artwork.
    const source = image.naturalWidth ? image : sheet;
    if (!source.naturalWidth || (source === sheet && cell == null)) {
      output.remove();
      return;
    }
    if (
      output.parentElement !== node ||
      (source === sheet
        ? lastCell !== cell
        : lastCell !== undefined || lastCover !== image.currentSrc)
    ) {
      try {
        gl.bindTexture(gl.TEXTURE_2D, source === sheet ? atlas : cover);
        if (source === sheet ? !uploaded : lastCover !== image.currentSrc)
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            source,
          );
        if (source === sheet && cell != null) {
          uploaded = true;
          lastCell = cell;
          const w = 1 / sheet.naturalWidth,
            h = 1 / sheet.naturalHeight;
          gl.uniform4f(
            region,
            (cell % span) / span + w / 2,
            Math.floor(cell / span) / span + h / 2,
            1 / span - w,
            1 / span - h,
          );
        } else {
          lastCover = image.currentSrc;
          lastCell = undefined;
          gl.uniform4f(region, 0, 0, 1, 1);
        }
      } catch {
        output.remove();
        return;
      }
      if (output.parentElement !== node) node.append(output);
    }
    gl.uniform1f(uniform, flow);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
export function optics(
  list: HTMLOListElement,
  sheet: HTMLImageElement,
  span: number,
) {
  const body = document.body;
  const viewer = document.querySelector<HTMLDialogElement>("#viewer")!;
  const toast = document.createElement("div");
  toast.className = "shelf-toast";
  toast.setAttribute("role", "status");
  body.append(toast);
  let timer = 0;
  function notify(message: string) {
    toast.textContent = message;
    clearTimeout(timer);
    timer = window.setTimeout(() => (toast.textContent = ""), 2200);
  }
  function noir() {
    body.classList.toggle("noir");
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      notify("Fullscreen unavailable in this browser");
    }
  }
  const sample = document.createElement("canvas");
  sample.width = sample.height = 12;
  const c = sample.getContext("2d", { willReadFrequently: true })!;
  function tint(image: HTMLImageElement) {
    try {
      c.drawImage(image, 0, 0, 12, 12);
      const pixels = c.getImageData(0, 0, 12, 12).data;
      let best = 0,
        color = "#ff8147";
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i],
          g = pixels[i + 1],
          b = pixels[i + 2];
        const weight =
          Math.max(r, g, b) -
          Math.min(r, g, b) -
          Math.abs((r + g + b) / 3 - 128) * 0.5;
        if (weight > best) {
          best = weight;
          color = "rgb(" + [r, g, b].join(",") + ")";
        }
      }
      body.style.setProperty("--spectrum", color);
    } catch {
      body.style.removeProperty("--spectrum");
    }
  }
  let audio: AudioContext | undefined,
    sound = false,
    last = 0;
  function tick(pan = 0) {
    if (!sound || !audio || performance.now() - last < 72) return;
    last = performance.now();
    const ctx = audio,
      t = ctx.currentTime,
      source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain(),
      position = ctx.createStereoPanner();
    const buffer = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * (pan ? 0.09 : 0.04)),
      ctx.sampleRate,
    );
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    source.buffer = buffer;
    position.pan.value = pan;
    filter.type = "bandpass";
    filter.frequency.value = pan ? 520 : 1750;
    filter.Q.value = pan ? 1 : 4;
    gain.gain.setValueAtTime(pan ? 0.035 : 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + buffer.duration);
    source
      .connect(filter)
      .connect(position)
      .connect(gain)
      .connect(ctx.destination);
    source.start();
  }
  function toggleSound() {
    try {
      audio ??= new AudioContext();
      void audio.resume();
      sound = !sound;
      tick();
    } catch {
      notify("Sound unavailable");
    }
    return sound;
  }
  const dust = document.createElement("div");
  dust.className = "dust";
  dust.ariaHidden = "true";
  const cursor = document.createElement("div");
  cursor.className = "wall-pointer";
  cursor.ariaHidden = "true";
  if (!reduced) {
    list.parentElement!.before(dust);
    body.append(cursor);
    const motes = Math.min(28, Math.ceil(window.innerWidth / 36));
    for (let i = 0; i < motes; i++) {
      const mote = document.createElement("i");
      mote.style.cssText =
        "left:" +
        Math.random() * 100 +
        "%;top:" +
        Math.random() * 100 +
        "%;animation-delay:-" +
        Math.random() * 16 +
        "s";
      dust.append(mote);
    }
  }
  let ripple: ReturnType<typeof liquid>,
    initialized = false,
    flowing = false,
    moving = false;
  function warmup() {
    if (initialized || reduced || !body.classList.contains("immersive")) return;
    initialized = true;
    ripple = liquid(sheet, span);
  }
  // Compile the first fling's shader outside the input handler.
  if (!reduced && "requestIdleCallback" in window) {
    const prepare = () => window.requestIdleCallback(warmup);
    list.addEventListener("pointerenter", prepare, { once: true });
    list.addEventListener("pointerdown", prepare, { once: true });
  }
  function motion(node: HTMLElement, speed: number, dx: number, cell?: number) {
    if (reduced || (!speed && !moving)) return;
    moving = speed > 0;
    // A warm shader should not upload a texture for every slow pan.
    // Keep drawing the tail once a fast fling has triggered the effect.
    if (speed > 0.35) {
      if (!initialized) warmup();
      flowing = !!ripple;
    }
    if (flowing) {
      ripple?.(node, speed * Math.sign(dx || 1), cell);
      flowing = speed >= 0.055;
    }
    if (speed > 0.36) tick(Math.sign(dx) * 0.6);
    dust.style.translate = -Math.sign(dx) * speed * 26 + "px 0";
  }
  let hovered: HTMLElement | null = null,
    compare = false,
    first = "",
    moved = false;
  let startX = 0,
    startY = 0,
    source = "",
    dragId = -1;
  const ghost = new Image();
  ghost.className = "compare-ghost";
  cursor.hidden = true;
  function clear() {
    hovered?.classList.remove("living");
    hovered = null;
    if (!cursor.hidden) cursor.hidden = true;
  }
  function lean(
    row: HTMLElement,
    x: number,
    y: number,
    box = row.getBoundingClientRect(),
  ) {
    hovered = row;
    const u = Math.max(-0.5, Math.min(0.5, (x - box.left) / box.width - 0.5)),
      v = Math.max(-0.5, Math.min(0.5, (y - box.top) / box.height - 0.5));
    row.classList.add("living");
    row.style.setProperty("--rx", -v * 14 + "deg");
    row.style.setProperty("--ry", u * 18 + "deg");
    row.style.setProperty("--mx", 50 + 100 * u + "%");
    row.style.setProperty("--my", 50 + 100 * v + "%");
    row.style.setProperty("--offset", -u * 6 + "% " + -v * 6 + "%");
    return { u, v };
  }
  function reset() {
    clear();
    compare = false;
    first = source = "";
    dragId = -1;
    ghost.remove();
    body.classList.remove("comparing");
    list.querySelector(".chosen")?.classList.remove("chosen");
    ripple?.(null, 0);
    flowing = false;
  }
  list.addEventListener("pointerleave", clear);
  list.addEventListener("wheel", clear, { passive: true });
  window.addEventListener("pointerup", clear);
  window.addEventListener("pointercancel", clear);
  list.addEventListener("pointerdown", (e) => {
    clear();
    const row = (e.target as Element).closest<HTMLElement>("li");
    if (!row || e.button !== 0) return;
    if (!compare) {
      if (
        e.pointerType === "touch" &&
        e.isPrimary &&
        !reduced &&
        !list.classList.contains("atlas") &&
        body.classList.contains("immersive")
      )
        lean(row, e.clientX, e.clientY);
      return;
    }
    startX = e.clientX;
    startY = e.clientY;
    source = row.dataset.poster!;
    dragId = e.pointerId;
    // A tap also generates a click, potentially on the just-opened comparison.
    if (e.pointerType === "touch")
      list.addEventListener("touchend", (ev) => ev.preventDefault(), {
        once: true,
        passive: false,
      });
    moved = false;
    list.setPointerCapture(dragId);
  });
  list.addEventListener("pointermove", (e) => {
    if (hovered && e.buttons && !compare) clear();
    if (compare && dragId === e.pointerId) {
      if (!moved && Math.hypot(e.clientX - startX, e.clientY - startY) > 6) {
        moved = true;
        ghost.src = cover(source);
        body.append(ghost);
      }
      ghost.style.transform =
        "translate(" +
        e.clientX +
        "px," +
        e.clientY +
        "px) translate(-50%,-50%) rotate(-7deg)";
      return;
    }
    if (
      reduced ||
      e.pointerType !== "mouse" ||
      e.buttons ||
      !body.classList.contains("immersive")
    )
      return;
    const row = (e.target as Element).closest<HTMLElement>("li");
    // Read the bounds before cursor writes can invalidate layout.
    const overview = list.classList.contains("atlas");
    const box = row && !overview ? row.getBoundingClientRect() : null;
    if (row !== hovered && hovered) clear();
    cursor.hidden = !!(e.target as Element).closest(".bookmark");
    const label = compare
      ? "Pair"
      : overview
        ? "Explore"
        : row
          ? "Open"
          : "Drag";
    if (cursor.textContent !== label) cursor.textContent = label;
    let x = e.clientX,
      y = e.clientY;
    if (row && box) {
      const { u, v } = lean(row, x, y, box);
      x -= u * 14;
      y -= v * 14;
    }
    cursor.style.transform =
      "translate(" + x + "px," + y + "px) translate(18px,16px)";
  });
  function pair(a: string, b: string) {
    if (!a || !b || a === b) return;
    reset();
    list.dispatchEvent(new CustomEvent("pair", { detail: [a, b] }));
  }
  list.addEventListener("pointerup", (e) => {
    if (dragId !== e.pointerId) return;
    dragId = -1;
    ghost.remove();
    const b = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLElement>("li")?.dataset.poster;
    if (!b) return;
    if (moved) pair(source, b);
    else if (first && first !== b) pair(first, b);
    else {
      first = b;
      list.querySelector(".chosen")?.classList.remove("chosen");
      list
        .querySelectorAll("li")
        .forEach((n) => n.classList.toggle("chosen", n.dataset.poster === b));
      notify("Select a second poster");
    }
  });
  list.addEventListener("pointercancel", () => {
    dragId = -1;
    ghost.remove();
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && compare) reset();
  });
  function consume(e: MouseEvent) {
    if (!compare) return false;
    e.stopImmediatePropagation();
    e.preventDefault();
    if (!e.detail) {
      const b = (e.target as Element).closest<HTMLElement>("li")?.dataset
        .poster;
      if (b) {
        if (first) pair(first, b);
        else {
          first = b;
          notify("Select a second poster");
        }
      }
    }
    return true;
  }
  const full = viewer.querySelector<HTMLElement>(".full-art")!;
  const ease = "cubic-bezier(.18,.8,.2,1)";
  function fly(
    host: HTMLElement,
    image: HTMLImageElement,
    from: DOMRect,
    to: DOMRect,
  ) {
    if (!from.width || !to.width || !image.naturalWidth) return;
    const copy = image.cloneNode() as HTMLImageElement;
    copy.className = "flying-art";
    copy.alt = "";
    copy.style.cssText =
      "left:" +
      to.x +
      "px;top:" +
      to.y +
      "px;width:" +
      to.width +
      "px;height:" +
      to.height +
      "px";
    host.append(copy);
    copy.animate(
      [
        {
          transform:
            "translate(" +
            (from.x - to.x) +
            "px," +
            (from.y - to.y) +
            "px) scale(" +
            from.width / to.width +
            "," +
            from.height / to.height +
            ")",
        },
        { transform: "none" },
      ],
      { duration: 480, easing: ease },
    ).onfinish = () => copy.remove();
  }
  function expand(row: HTMLElement) {
    clear();
    if (reduced) return;
    const rect = row.getBoundingClientRect();
    requestAnimationFrame(() => {
      if (!viewer.open || !rect.width) return;
      fly(
        viewer,
        row.querySelector("img")!,
        rect,
        full.getBoundingClientRect(),
      );
    });
  }
  let origin: DOMRect | undefined;
  function remember() {
    origin = full.getBoundingClientRect();
  }
  viewer.addEventListener("cancel", remember);
  viewer.querySelector(".dismiss")!.addEventListener("click", remember, true);
  viewer.addEventListener("close", () => {
    const rect = origin;
    origin = undefined;
    if (!rect || reduced || !body.classList.contains("immersive")) return;
    const row = Array.from(list.children).find(
      (n) =>
        (n as HTMLElement).dataset.poster ===
        viewer.querySelector("#caption")!.textContent,
    );
    const img = row?.querySelector("img");
    if (!row || !img || row.hasAttribute("hidden")) return;
    fly(body, img, rect, row.getBoundingClientRect());
  });
  return {
    reset,
    tick,
    notify,
    toggleSound,
    enabled: () => sound,
    noir,
    fullscreen,
    expand,
    tint,
    motion,
    consume,
    comparing: () => compare,
    compare: () => {
      compare = true;
      body.classList.add("comparing");
      notify("Drag one poster onto another, or tap two");
    },
  };
}
