import gsap from "gsap";
import shader from "./portrait.glsl?raw";
import { program } from "./webgl";

function renderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    depth: false,
    antialias: false,
  });
  if (!gl) return;
  const image = program(
    gl,
    `#version 300 es
 out vec2 uv;
 void main(){
   vec2 p=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
   uv=vec2(p.x,1.-p.y);
   gl_Position=vec4(p*2.-1.,0.,1.);
 }`,
    "#version 300 es\n" + shader,
  );
  const particles = program(
    gl,
    "#version 300 es\n#define PARTICLES\n" + shader,
    `#version 300 es
 precision highp float;
 in vec4 tint;
 out vec4 color;
 void main(){color=vec4(tint.rgb,tint.a*(1.-smoothstep(.18,.5,length(gl_PointCoord-.5))));}`,
  );
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  let current: HTMLImageElement | undefined;
  return (
    photo: HTMLImageElement,
    progress: number,
    direction: number,
    colorMix: number,
    pointer: { x: number; y: number; power: number },
  ) => {
    if (photo !== current) {
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        photo,
      );
      current = photo;
    }
    const frame = canvas.parentElement!;
    const scale = Math.min(
      devicePixelRatio,
      2,
      Math.sqrt(1300000 / (frame.clientWidth * frame.clientHeight)),
    );
    const w = Math.round(frame.clientWidth * scale),
      h = Math.round(frame.clientHeight * scale);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    const ratio = w / h / (photo.naturalWidth / photo.naturalHeight);
    const step = Math.max(2, Math.sqrt((w * h) / 115000));
    const cols = Math.floor(w / step),
      rows = Math.floor(h / step);
    for (const pass of [image, particles]) {
      pass.use();
      gl.uniform2f(pass.u("crop"), Math.min(1, ratio), Math.min(1, 1 / ratio));
      gl.uniform1f(pass.u("focusX"), Number(photo.dataset.focus ?? 0.5));
      gl.uniform1f(pass.u("colorMix"), colorMix);
      gl.uniform1f(pass.u("aspect"), w / h);
      gl.uniform1f(pass.u("progress"), progress);
      gl.uniform1f(pass.u("direction"), direction);
      gl.uniform3f(pass.u("pointer"), pointer.x, pointer.y, pointer.power);
      if (pass === image) gl.drawArrays(gl.TRIANGLES, 0, 3);
      else {
        gl.uniform2f(pass.u("grid"), cols, rows);
        gl.uniform1f(pass.u("size"), step * 0.86);
        gl.uniform1f(pass.u("clock"), performance.now() / 1000);
        gl.enable(gl.BLEND);
        gl.drawArrays(gl.POINTS, 0, cols * rows);
        gl.disable(gl.BLEND);
      }
    }
  };
}

export function portraits(reduced: boolean) {
  const gallery = document.querySelector<HTMLElement>(".portraits")!;
  const area = gallery.querySelector<HTMLElement>(".portrait-frame")!;
  const photos = Array.from(area.querySelectorAll("img"));
  const canvas = area.querySelector("canvas")!;
  const label = gallery.querySelector("figcaption span")!;
  const pointer = { x: 0.5, y: 0.5, power: 0 };
  const state = { progress: 0 };
  const color = { mix: 0 };
  for (const photo of photos) {
    if (photo.dataset.focus)
      photo.style.objectPosition =
        Number(photo.dataset.focus) * 100 + "% center";
  }
  const toggle = gallery.querySelector<HTMLButtonElement>(".portrait-color")!;
  toggle.onclick = () => {
    const original = area.classList.toggle("original");
    toggle.setAttribute("aria-pressed", String(original));
    gsap.to(color, {
      mix: Number(original),
      duration: reduced ? 0 : 0.65,
      ease: "power1.inOut",
      overwrite: true,
      onUpdate: paint,
    });
  };
  let draw: ReturnType<typeof renderer>,
    index = 0,
    wanted = 0,
    direction = 1,
    visible = false;
  function paint() {
    if (!draw || !visible) return;
    if (state.progress === 1 && pointer.power === 0) {
      canvas.hidden = true;
      return;
    }
    draw(photos[index], state.progress, direction, color.mix, pointer);
    canvas.hidden = false;
  }
  function develop(duration: number) {
    gsap.to(state, {
      progress: 1,
      duration,
      ease: "power2.inOut",
      onUpdate: paint,
      overwrite: true,
    });
  }
  function show(i: number) {
    photos[index].hidden = true;
    index = i;
    photos[index].hidden = false;
    label.textContent =
      "Frame " +
      String(index + 1).padStart(2, "0") +
      " / " +
      String(photos.length).padStart(2, "0");
  }
  async function advance(step: number) {
    wanted = (wanted + step + photos.length) % photos.length;
    const next = wanted;
    const img = photos[next];
    img.loading = "eager";
    try {
      await img.decode();
    } catch {
      if (next === wanted) wanted = index;
      return;
    }
    if (next !== wanted) return;
    if (!draw || !visible) {
      show(next);
      return;
    }
    direction = step;
    gsap.to(state, {
      progress: 0,
      duration: 0.45,
      overwrite: true,
      ease: "power2.in",
      onUpdate: paint,
      onComplete: () => {
        show(next);
        direction = -step;
        develop(0.94);
      },
    });
  }
  gallery
    .querySelectorAll<HTMLButtonElement>("button.circle")
    .forEach((b, i) => (b.onclick = () => advance(i ? 1 : -1)));
  gallery.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      advance(e.key === "ArrowLeft" ? -1 : 1);
    }
  };
  let start: Touch | undefined;
  area.ontouchstart = (e) => {
    start = e.touches.length === 1 ? e.touches[0] : undefined;
  };
  area.ontouchend = (e) => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.clientX,
      dy = e.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.35))
      advance(dx > 0 ? -1 : 1);
    start = undefined;
  };
  if (reduced) return;
  area.classList.add("developing");
  // Allocate the second GL context only when About is reached.
  const observer = new IntersectionObserver(
    async ([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.16;
      if (!visible) {
        canvas.hidden = true;
        return;
      }
      if (draw) {
        paint();
        return;
      }
      try {
        await photos[index].decode();
        if (!visible || draw) return;
        draw = renderer(canvas);
        if (draw) {
          paint();
          develop(1.95);
        }
        area.classList.remove("developing");
      } catch (error) {
        area.classList.remove("developing");
        console.warn("Using static portrait", error);
        canvas.hidden = true;
      }
    },
    { threshold: 0.16 },
  );
  observer.observe(area);
  canvas.addEventListener("webglcontextlost", () => {
    draw = undefined;
    area.classList.remove("developing");
    canvas.hidden = true;
    observer.disconnect();
  });
  new ResizeObserver(paint).observe(area);
  area.onpointermove = (e) => {
    if (!draw || e.pointerType === "touch") return;
    const box = area.getBoundingClientRect();
    gsap.to(pointer, {
      x: (e.clientX - box.x) / box.width,
      y: (e.clientY - box.y) / box.height,
      power: 1,
      duration: 0.34,
      overwrite: true,
      onUpdate: paint,
    });
  };
  area.onpointerleave = () =>
    gsap.to(pointer, {
      power: 0,
      duration: 0.52,
      overwrite: true,
      onUpdate: paint,
    });
}
