import { qualityController } from "./performance";
import { sky } from "./atmosphere";
import { effect } from "./secrets/archive";
import { light } from "./day";
import { prepareProgram } from "./webgl";
import fragment from "./scene.frag?raw";

const get = (s: string) => document.querySelector<HTMLElement>(s)!;

export async function cinema(
  images: HTMLImageElement[],
  current: () => number,
  restart: () => void,
) {
  const canvas = document.createElement("canvas");
  canvas.id = "cinema";
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
  });
  if (!gl) throw Error("WebGL 2 unavailable");
  const gpu = gl;
  // Let input and painting run between context creation and shader setup.
  await new Promise(requestAnimationFrame);
  const compiling = prepareProgram(
    gl,
    `#version 300 es
  void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`,
    fragment,
  );
  // Only the visible plate blocks first paint. Keep the other samplers
  // complete while their textures decode, even on a slow connection.
  const first = current();
  const [scene] = await Promise.all([compiling, images[first].decode()]);
  function upload(img: HTMLImageElement, i: number) {
    const gl = gpu;
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    return texture;
  }
  await new Promise(requestAnimationFrame);
  const primary = upload(images[first], first);
  images.forEach((_, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, primary);
  });
  const home = get("#home"),
    land = get(".landscape"),
    about = get("#about"),
    footer = get(".night-view");
  // Rasterize only when type metrics change. The shader uses the same terrain
  // sample as the landscape, so the silhouette tracks distortion and scroll.
  const title = get("#home h1"),
    ink = document.createElement("canvas"),
    letters = ink.getContext("2d")!;
  const atlas = gpu.createTexture();
  const relayout = () => {
    refreshType = true;
  };
  let refreshType = true;
  const typeObserver = new ResizeObserver(() => (refreshType = true));
  typeObserver.observe(title);
  window.addEventListener("resize", relayout, { passive: true });
  document.fonts.ready.then(() => (refreshType = true));
  function typeset(w: number, h: number) {
    const d = Math.min(2, devicePixelRatio, 3000 / w, 2800 / h);
    ink.width = Math.round(w * d);
    ink.height = Math.round(h * d);
    letters.scale(d, d);
    letters.fillStyle = "white";
    letters.textBaseline = "middle";
    const css = getComputedStyle(title);
    letters.font = css.fontWeight + " " + css.fontSize + " " + css.fontFamily;
    letters.letterSpacing = css.letterSpacing;
    const intro = get(".intro");
    for (const line of title.querySelectorAll("span")) {
      letters.fillText(
        line.textContent || "",
        intro.offsetLeft + line.offsetLeft,
        intro.offsetTop -
          (getComputedStyle(intro).transform === "none"
            ? 0
            : intro.offsetHeight / 2) +
          line.offsetTop +
          line.offsetHeight * 0.52,
      );
    }
    gpu.activeTexture(gpu.TEXTURE3);
    gpu.bindTexture(gpu.TEXTURE_2D, atlas);
    gpu.texParameteri(gpu.TEXTURE_2D, gpu.TEXTURE_MIN_FILTER, gpu.LINEAR);
    gpu.texParameteri(gpu.TEXTURE_2D, gpu.TEXTURE_WRAP_S, gpu.CLAMP_TO_EDGE);
    gpu.texParameteri(gpu.TEXTURE_2D, gpu.TEXTURE_WRAP_T, gpu.CLAMP_TO_EDGE);
    gpu.texImage2D(
      gpu.TEXTURE_2D,
      0,
      gpu.RGBA,
      gpu.RGBA,
      gpu.UNSIGNED_BYTE,
      ink,
    );
    refreshType = false;
  }
  const mouse = { x: 0.5, y: 0.5 },
    target = { ...mouse };
  let swapStart = -Infinity;
  const exposure = { from: first, to: first, mix: 1, reverse: 0 };
  const swap = (state: typeof exposure, to: number, step: number) => {
    state.from = state.mix > 0.5 ? state.to : state.from;
    state.to = to;
    state.mix = 0;
    state.reverse = +(step < 0);
    swapStart = performance.now();
  };
  let lastAim = -Infinity;
  function aim(e: PointerEvent) {
    lastAim = performance.now();
    target.x = e.clientX / innerWidth;
    target.y = e.clientY / innerHeight;
  }
  let warmth = light.warmth,
    night = light.night,
    pull = 0,
    speed = 0,
    position = scrollY;
  const quality = qualityController(Math.sqrt(680000 / 2200000));
  const events = new AbortController();
  const options = { passive: true, signal: events.signal };
  window.addEventListener("pointermove", aim, options);
  window.addEventListener("pointerdown", aim, options);
  document.body.prepend(canvas);
  document.body.classList.add("cinematic");
  const opening = document.querySelector<HTMLDialogElement>("#opening");
  const menu = get("#navigation");
  let previous = 0,
    request = 0;
  // The middle chapters only need a redraw when their layout changes.
  const wake = () => {
    if (!request) request = requestAnimationFrame(render);
  };
  // A terminal can be detached before its native close event reaches document.
  window.addEventListener("secret-resume", wake, { signal: events.signal });
  document.addEventListener("close", wake, {
    capture: true,
    signal: events.signal,
  });
  document.addEventListener("visibilitychange", wake, {
    signal: events.signal,
  });
  function measure() {
    return {
      w: document.documentElement.clientWidth,
      h: innerHeight,
      homeHeight: home.offsetHeight,
      skyHeight: footer.offsetHeight,
      dawnY: about.getBoundingClientRect().top + scrollY,
      duskY: footer.getBoundingClientRect().top + scrollY,
      left: land.offsetLeft,
      top: land.offsetTop,
      width: land.offsetWidth,
      height: land.offsetHeight,
    };
  }
  let layout: ReturnType<typeof measure> | undefined;
  function invalidate() {
    layout = undefined;
    wake();
  }
  const observer = new ResizeObserver(invalidate);
  for (const el of [document.body, home, about, footer, land])
    observer.observe(el);
  for (const event of ["resize", "scroll", "pageshow"]) {
    window.addEventListener(event, event === "scroll" ? wake : invalidate, {
      passive: true,
      signal: events.signal,
    });
  }
  for (const dialog of [opening, menu])
    dialog?.addEventListener("close", wake, { signal: events.signal });
  opening?.addEventListener("submit", wake, { signal: events.signal });
  const season = Math.floor(((new Date().getMonth() + 1) % 12) / 3);
  const climate = { ...sky };
  const firstRender = performance.now();
  let inkOnly = false;
  let lastSky = -Infinity,
    skyTop = Infinity;
  function render(now: number) {
    request = 0;
    if (document.body.classList.contains("idle-view") && now - previous < 66) {
      wake();
      return;
    }
    if ((opening?.open && !opening.returnValue) || menu.hasAttribute("open"))
      return;
    if (document.hidden || document.querySelector("dialog:modal:not(#opening)"))
      return;
    const time = now * 0.001;
    const delta = now - previous;
    const idle = document.body.classList.contains("idle-view");
    const y = scrollY;
    const factor = quality(
      delta,
      !idle && !!layout && y < layout.homeHeight,
    );
    let budget = 2200000 * factor * factor;
    const k = 1 - Math.exp(-Math.min(delta, 65) / 310);
    warmth += (light.warmth - warmth) * k;
    night += (light.night - night) * k;
    pull += (light.drag - pull) * Math.min(1, k * 4);
    speed +=
      (Math.max(
        -1,
        Math.min(1, (y - position) / Math.max(1, delta) / 4),
      ) -
        speed) *
      Math.min(1, k * 3);
    position = y;
    const follow = 1 - Math.exp(-Math.min(now - previous, 64) / 155);
    previous = now;
    mouse.x += (target.x - mouse.x) * follow;
    mouse.y += (target.y - mouse.y) * follow;
    layout ??= measure();
    const { w, h, homeHeight, dawnY, duskY, skyHeight } = layout;
    if (document.documentElement.classList.contains("eco"))
      budget = Math.min(budget, 580000);
    const scale = Math.min(devicePixelRatio, 1.75, Math.sqrt(budget / (w * h)));
    const width = Math.round(w * scale),
      height = Math.round(h * scale);
    const resized = canvas.width !== width || canvas.height !== height;
    if (resized) {
      canvas.width = width;
      canvas.height = height;
    }
    const dawn = dawnY - y;
    // The ink between the hero and the paper horizon is time independent.
    const ink = y >= homeHeight && dawn >= h * 1.14;
    if (ink && inkOnly && !resized) return;
    inkOnly = ink;
    const dusk = duskY - y;
    if (y < homeHeight) wake();
    if (dusk <= h && dusk + skyHeight > 0) {
      wake();
      // Keep scrolling at display speed. The slow clouds can idle at 30 fps.
      if (!resized && skyTop === dusk && now - lastSky < 30) return;
      skyTop = dusk;
      lastSky = now;
    }
    gpu.viewport(0, 0, width, height);
    scene.use();
    const u = scene.u;
    gpu.uniform2f(u("resolution"), width, height);
    gpu.uniform1f(u("time"), time - effect.rewind * 2);
    gpu.uniform2f(u("anomaly"), effect.bend, effect.rewind);
    for (const key of ["cloud", "veil", "wind", "wet"] as const)
      climate[key] += (sky[key] - climate[key]) * k;
    gpu.uniform4f(
      u("weather"),
      climate.cloud,
      climate.veil,
      climate.wind,
      climate.wet,
    );
    // A short wash of sunrise settles into the selected local lighting.
    const sunrise = Math.exp(-(now - firstRender) / 1700) * (1 - night);
    gpu.uniform4f(
      u("day"),
      warmth + (1 - warmth) * sunrise * 0.48,
      night,
      pull,
      speed,
    );
    gpu.uniform1f(
      u("presence"),
      Math.exp(-Math.max(0, now - lastAim - 800) / 1350),
    );
    gpu.uniform2f(u("mouse"), mouse.x, mouse.y);
    gpu.uniform4f(
      u("sections"),
      y / homeHeight,
      h / homeHeight,
      dawn / h,
      dusk / h,
    );
    gpu.uniform4f(
      u("crop"),
      layout.left / w,
      layout.top / homeHeight,
      layout.width / w,
      layout.height / homeHeight,
    );
    if ((refreshType || resized) && w >= 760 && w / h > 1.04)
      typeset(w, homeHeight);
    const spatial =
      !document.body.classList.contains("no-title") &&
      exposure.to === 0 &&
      w / h > 1.04 &&
      w >= 760 &&
      !document.body.matches(".quiet-screen,.idle-view") &&
      !document.querySelector(
        "[data-secret=blackhole],[data-secret=rewind],[data-secret='404']",
      );
    const showType = spatial && y < homeHeight;
    document.body.classList.toggle("ridge-type", showType);

    gpu.uniform1f(u("settle"), Math.exp(-(now - firstRender) / 1400));
    gpu.uniform1f(u("season"), season);
    gpu.uniform3f(
      u("passes"),
      +!document.body.classList.contains("no-air"),
      +!document.body.classList.contains("no-lamp"),
      +document.body.classList.contains("wire"),
    );
    // Drive the cubic crossfade from the existing rendering clock.
    const t = Math.max(0, Math.min(1, (now - swapStart) / 1280));
    exposure.mix = t < 0.5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3;
    gpu.uniform1i(u("typePlate"), refreshType ? 0 : 3);
    gpu.uniform1f(
      u("typeAlpha"),
      showType
        ? exposure.mix * Math.min(1, Math.max(0, now - firstRender) / 420)
        : 0,
    );
    gpu.uniform1i(u("ridge"), 0);
    gpu.uniform1f(u("nightHeight"), skyHeight / h);
    gpu.uniform1i(u("previousFrame"), exposure.from);
    gpu.uniform1i(u("nextFrame"), exposure.to);
    gpu.uniform4f(
      u("frame"),
      exposure.from,
      exposure.to,
      exposure.mix,
      exposure.reverse,
    );
    gpu.drawArrays(gpu.TRIANGLES, 0, 3);
  }
  canvas.addEventListener(
    "webglcontextlost",
    (event) => {
      event.preventDefault();
      cancelAnimationFrame(request);
      typeObserver.disconnect();
      window.removeEventListener("resize", relayout);
      document.body.classList.remove("ridge-type");
      observer.disconnect();
      events.abort();
      document.body.classList.remove("cinematic");
      canvas.remove();
      canvas.addEventListener("webglcontextrestored", restart, { once: true });
    },
    { once: true },
  );
  render(performance.now());
  let uploadSlot = Promise.resolve();
  const ready = images.map(async (image, i) => {
    if (i === first) return true;
    try {
      await image.decode();
      // Serialize uploads even when both images arrive from HTTP cache.
      uploadSlot = uploadSlot.then(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
      await uploadSlot;
      if (events.signal.aborted) return false;
      upload(image, i);
      wake();
      return true;
    } catch {
      return false;
    }
  });
  let revision = 0;
  function change(to: number, step: number) {
    const token = ++revision;
    void ready[to].then((ok) => {
      if (
        ok &&
        token === revision &&
        current() === to &&
        !events.signal.aborted
      )
        swap(exposure, to, step);
    });
  }
  if (first !== current()) change(current(), 1);
  return change;
}
