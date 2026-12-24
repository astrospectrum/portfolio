import { program } from "./webgl";
import gsap from "gsap";
import fragment from "./scene.frag?raw";

const get = (s: string) => document.querySelector<HTMLElement>(s)!;

export async function cinema(
  images: HTMLImageElement[],
  current: () => number,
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
  const scene = program(
    gl,
    `#version 300 es
  void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`,
    fragment,
  );
  await Promise.all(images.map((img) => img.decode()));
  images.forEach((img, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  });
  const home = get("#home"),
    land = get(".landscape"),
    about = get("#about"),
    footer = get(".night-view");
  const mouse = { x: 0.5, y: 0.5 },
    target = { ...mouse };
  const exposure = { from: current(), to: current(), mix: 1, reverse: 0 };
  const swap = (state: typeof exposure, to: number, step: number) => {
    state.from = state.mix > 0.5 ? state.to : state.from;
    state.to = to;
    state.mix = 0;
    state.reverse = +(step < 0);
    gsap.to(state, {
      mix: 1,
      duration: 1.28,
      overwrite: true,
      ease: "power2.inOut",
    });
  };
  let lastAim = -Infinity;
  function aim(e: PointerEvent) {
    lastAim = performance.now();
    target.x = e.clientX / innerWidth;
    target.y = e.clientY / innerHeight;
  }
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
  const observer = new ResizeObserver(wake);
  observer.observe(document.body);
  for (const event of ["resize", "scroll", "pageshow"]) {
    window.addEventListener(event, wake, {
      passive: true,
      signal: events.signal,
    });
  }
  for (const dialog of [opening, menu])
    dialog?.addEventListener("close", wake, { signal: events.signal });
  opening?.addEventListener("submit", wake, { signal: events.signal });
  let inkOnly = false;
  let lastSky = -Infinity,
    skyTop = Infinity;
  function render(now: number) {
    request = 0;
    if ((opening?.open && !opening.returnValue) || menu.hasAttribute("open"))
      return;
    const time = now * 0.001;
    const follow = 1 - Math.exp(-Math.min(now - previous, 64) / 155);
    previous = now;
    mouse.x += (target.x - mouse.x) * follow;
    mouse.y += (target.y - mouse.y) * follow;
    const w = document.documentElement.clientWidth,
      h = innerHeight;
    const scale = Math.min(
      devicePixelRatio,
      1.75,
      Math.sqrt(2400000 / (w * h)),
    );
    const width = Math.round(w * scale),
      height = Math.round(h * scale);
    const resized = canvas.width !== width || canvas.height !== height;
    if (resized) {
      canvas.width = width;
      canvas.height = height;
    }
    const homeHeight = home.offsetHeight;
    const dawn = about.getBoundingClientRect().top;
    // The ink between the hero and the paper horizon is time independent.
    const ink = scrollY >= homeHeight && dawn >= h * 1.14;
    if (ink && inkOnly && !resized) return;
    inkOnly = ink;
    const dusk = footer.getBoundingClientRect().top;
    const skyHeight = footer.offsetHeight;
    if (scrollY < homeHeight) wake();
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
    gpu.uniform1f(u("time"), time);
    gpu.uniform1f(
      u("presence"),
      Math.exp(-Math.max(0, now - lastAim - 800) / 1350),
    );
    gpu.uniform2f(u("mouse"), mouse.x, mouse.y);
    gpu.uniform4f(
      u("sections"),
      scrollY / homeHeight,
      h / homeHeight,
      dawn / h,
      dusk / h,
    );
    gpu.uniform4f(
      u("crop"),
      land.offsetLeft / w,
      land.offsetTop / homeHeight,
      land.offsetWidth / w,
      land.offsetHeight / homeHeight,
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
  canvas.addEventListener("webglcontextlost", () => {
    cancelAnimationFrame(request);
    observer.disconnect();
    events.abort();
    document.body.classList.remove("cinematic");
    canvas.remove();
  });
  render(performance.now());
  return (to: number, step: number) => swap(exposure, to, step);
}
