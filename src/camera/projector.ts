import gsap from "gsap";
import { prepareProgram } from "../webgl";
import fragment from "../lens.frag?raw";
import { featured as photos } from "../photos";

export async function projector(
  canvas: HTMLCanvasElement,
  images: HTMLImageElement[],
) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    depth: false,
    antialias: false,
  });
  if (!gl) return;
  const shader = await prepareProgram(
    gl,
    `#version 300 es
 out vec2 uv;
 void main(){
   vec2 p=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
   uv=vec2(p.x,1.-p.y);
   gl_Position=vec4(p*2.-1.,0.,1.);
 }`,
    fragment,
  );
  shader.use();
  const u = shader.u;
  const textures = new Map<number, WebGLTexture>();
  const textureFor = (index: number) => {
    const known = textures.get(index);
    if (known) return known;
    const img = images[index];
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    textures.set(index, texture);
    return texture;
  };
  const bound = [-1, -1];
  const bind = (unit: number, index: number) => {
    if (bound[unit] === index) return;
    bound[unit] = index;
    const img = images[index];
    const [x, y] = photos[index].focus;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, textureFor(index));
    gl.uniform1i(u(unit ? "destination" : "origin"), unit);
    gl.uniform3f(
      u(unit ? "last" : "first"),
      img.naturalWidth / img.naturalHeight,
      x,
      y,
    );
  };
  const state = {
    from: 0,
    to: 0,
    phase: 1,
    direction: 1,
    x: 0,
    y: 0,
    blur: 0,
    advance: 0,
    entry: 0,
    fx: 0.5,
    fy: 0.5,
  };
  let visible = true;
  const draw = () => {
    if (!visible || document.hidden || canvas.hidden) return;
    if (state.phase === 1) state.from = state.to;
    if (textures.size >= 3) {
      for (const [id, tex] of textures) {
        if (id === state.from || Math.abs(id - state.to) <= 1) continue;
        gl.deleteTexture(tex);
        textures.delete(id);
        for (let unit = 0; unit < 2; unit++)
          if (bound[unit] === id) bound[unit] = -1;
      }
    }
    bind(0, state.from);
    bind(1, state.to);
    gl.uniform1f(u("phase"), state.phase);
    gl.uniform1f(u("direction"), state.direction);
    gl.uniform2f(u("pointer"), state.x, state.y);
    gl.uniform2f(u("focusPoint"), state.fx, state.fy);
    gl.uniform1f(u("defocus"), Math.max(state.blur, state.entry));
    gl.uniform1f(u("advance"), state.advance);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  // Pointer motion and a photo transition can update in the same GSAP tick.
  let queued = false;
  function requestDraw() {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      if (!canvas.hidden) draw();
    });
  }
  const motion = { duration: 0.55, ease: "power3.out", onUpdate: requestDraw };
  const moveX = gsap.quickTo(state, "x", motion);
  const moveY = gsap.quickTo(state, "y", motion);
  canvas.hidden = false;
  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas;
    const dpr = Math.min(devicePixelRatio, 2, Math.sqrt(2400000 / (w * h)));
    if (!w || !h) return;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(u("aspect"), canvas.width / canvas.height);
    draw();
  });
  resize.observe(canvas);
  const visibility = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      if (visible) requestDraw();
      else {
        for (const tex of textures.values()) gl.deleteTexture(tex);
        textures.clear();
        bound.fill(-1);
      }
    },
    { rootMargin: "120px" },
  );
  visibility.observe(canvas);
  document.addEventListener("visibilitychange", requestDraw);
  window.addEventListener("pageshow", requestDraw);
  canvas.addEventListener("webglcontextlost", () => {
    canvas.hidden = true;
    resize.disconnect();
    visibility.disconnect();
    document.removeEventListener("visibilitychange", requestDraw);
    window.removeEventListener("pageshow", requestDraw);
    gsap.killTweensOf(state);
  });
  return {
    show(index: number, direction: number, instant = false) {
      if (canvas.hidden) return;
      state.from = state.phase > 0.5 ? state.to : state.from;
      state.direction = direction;
      state.to = index;
      state.phase = 0;
      gsap.to(state, {
        phase: 1,
        duration: instant ? 0 : 0.72,
        ease: "power2.inOut",
        overwrite: "auto",
        onUpdate: requestDraw,
      });
    },
    scroll(value: number, entry: number) {
      if (canvas.hidden || (state.advance === value && state.entry === entry))
        return;
      state.advance = value;
      state.entry = entry;
      requestDraw();
    },
    focus(fx: number, fy: number) {
      if (canvas.hidden) return;
      state.fx = fx;
      state.fy = fy;
      gsap.fromTo(
        state,
        { blur: 1 },
        {
          blur: 0,
          duration: 0.52,
          ease: "power2.out",
          onUpdate: requestDraw,
          overwrite: "auto",
        },
      );
    },
    move(x: number, y: number) {
      if (canvas.hidden) return;
      moveX(x);
      moveY(y);
    },
  };
}
