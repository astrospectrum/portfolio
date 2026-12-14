import { program } from "./webgl";
import gsap from "gsap";
import fragment from "./scene.frag?raw";
import vertices from "./particles.vert?raw";
import { study } from "./study";

const get = (s: string) => document.querySelector<HTMLElement>(s)!;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const names = ["01 / Fault line", "02 / Solstice", "03 / Gravity"];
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
  const points = program(
    gl,
    vertices,
    `#version 300 es
  precision highp float;
  in vec4 tint;out vec4 pixel;
  void main(){pixel=vec4(tint.rgb,tint.a*(1.-smoothstep(.24,.51,length(gl_PointCoord-.5))));}`,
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
    light = get("#light"),
    footer = get("footer"),
    panel = get(".study"),
    orbit = get(".orbit"),
    slider = document.querySelector("input")!;
  const mouse = { x: 0.5, y: 0.5 },
    target = { ...mouse };
  const exposure = { from: current(), to: current(), mix: 1, reverse: 0 };
  const cloud = { from: 0, to: 0, mix: 1, reverse: 0 };
  const swap = (state: typeof cloud, to: number, step: number) => {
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
  document
    .querySelectorAll<HTMLButtonElement>(".study button")
    .forEach((button, i) => {
      button.onclick = () => {
        swap(cloud, (cloud.to + (i ? 1 : 2)) % 3, i ? 1 : -1);
        get("#title").textContent = names[cloud.to];
      };
    });
  let pointerActive = false;
  document.documentElement.addEventListener(
    "pointerleave",
    () => (pointerActive = false),
  );
  window.addEventListener("pointerup", (e) => {
    if (e.pointerType === "touch") pointerActive = false;
  });
  window.addEventListener("pointermove", (e) => {
    pointerActive = true;
    target.x = e.clientX / innerWidth;
    target.y = e.clientY / innerHeight;
  });
  document.body.prepend(canvas);
  document.body.classList.add("cinematic");
  const opening = document.querySelector<HTMLDialogElement>("#opening");
  let previous = 0,
    scale = 1,
    request = 0;
  function field(node: HTMLElement, ribbon: boolean, time: number) {
    const r = node.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const w = Math.round(r.width * scale),
      h = Math.round(r.height * scale);
    const left = Math.round(r.x * scale),
      bottom = Math.round((innerHeight - r.bottom) * scale);
    gpu.viewport(left, bottom, w, h);
    gpu.enable(gpu.SCISSOR_TEST);
    gpu.scissor(left, bottom, w, h);
    if (!ribbon) {
      gpu.clearColor(0.05, 0.05, 0.05, 1);
      gpu.clear(gpu.COLOR_BUFFER_BIT);
    }
    points.use();
    const u = points.u;
    gpu.uniform1i(u("orbit"), +ribbon);
    gpu.uniform1i(u("first"), cloud.from);
    gpu.uniform1i(u("second"), cloud.to);
    gpu.uniform1f(u("time"), time);
    gpu.uniform1f(u("density"), Math.max(1, scale));
    const position = (innerHeight - r.top) / (innerHeight + r.height);
    const burst = clamp((Math.abs(position - 0.5) - 0.22) * 3.6);
    gpu.uniform1f(u("progress"), ribbon ? position : burst);
    if (!pointerActive && !ribbon) gpu.uniform2f(u("cursor"), -1, -1);
    else
      gpu.uniform2f(
        u("cursor"),
        (mouse.x * innerWidth - r.x) / r.width,
        (mouse.y * innerHeight - r.y) / r.height,
      );
    gpu.uniform4f(u("field"), w / h, +slider.value / 100, cloud.mix, 0);
    const step = Math.max(2.2 * scale, Math.sqrt((w * h) / 190000));
    const cols = Math.floor(w / step),
      rows = Math.floor(h / step);
    gpu.uniform2f(u("grid"), cols, rows);
    gpu.enable(gpu.BLEND);
    gpu.blendFunc(gpu.SRC_ALPHA, ribbon ? gpu.ONE_MINUS_SRC_ALPHA : gpu.ONE);
    gpu.drawArrays(gpu.POINTS, 0, ribbon ? 640 * 96 : cols * rows);
    gpu.disable(gpu.BLEND);
    gpu.disable(gpu.SCISSOR_TEST);
  }
  let lastLayout = "";
  function render(now: number) {
    request = requestAnimationFrame(render);
    if (opening?.open && !opening.returnValue) return;
    if (now - previous < 15 || get("dialog").hasAttribute("open")) return;
    const time = now * 0.001;
    previous = now;
    mouse.x += (target.x - mouse.x) * 0.1;
    mouse.y += (target.y - mouse.y) * 0.1;
    const w = document.documentElement.clientWidth,
      h = innerHeight;
    scale = Math.min(devicePixelRatio, 1.75, Math.sqrt(2400000 / (w * h)));
    const width = Math.round(w * scale),
      height = Math.round(h * scale);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const homeHeight = home.offsetHeight;
    const dawn = light.getBoundingClientRect().top;
    const dusk = footer.getBoundingClientRect().top;
    const layout = [width, height, scrollY, dawn, dusk].join("/");
    const inView = (element: HTMLElement) => {
      const box = element.getBoundingClientRect();
      return box.top < h && box.bottom > 0;
    };
    // Idle on static stretches of the page.
    if (
      layout === lastLayout &&
      scrollY >= homeHeight &&
      dusk > h &&
      !inView(panel) &&
      !inView(orbit)
    )
      return;
    lastLayout = layout;
    gpu.viewport(0, 0, width, height);
    scene.use();
    const u = scene.u;
    gpu.uniform2f(u("resolution"), width, height);
    gpu.uniform1f(u("time"), time);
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
    field(panel, false, time);
    field(orbit, true, time);
  }
  canvas.addEventListener("webglcontextlost", () => {
    cancelAnimationFrame(request);
    document.body.classList.remove("cinematic");
    canvas.remove();
    study(images, false, cloud.to);
  });
  render(performance.now());
  return (to: number, step: number) => swap(exposure, to, step);
}
