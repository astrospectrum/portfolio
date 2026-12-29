import { qualityController } from "../performance";
import { lite } from "../preferences";
import bloom from "./bloom.frag?raw";
import { fluid, orbits } from "./physics";
import { program } from "../webgl";
import common from "./common.glsl?raw";
import space from "./space.frag?raw";
import ink from "./ink.frag?raw";
import cloud from "./cloud.vert?raw";
import composite from "./composite.frag?raw";

export const state = {
  scene: 0,
  time: 0,
  phase: 0,
  mode: false,
  pulse: 0,
  pressedAt: [0.5, 0.5],
  previousStroke: [0.5, 0.5],
  drag: [0, 0],
  mouse: [0.5, 0.5],
  zoom: 1,
  down: false,
  knobs: [0.5, 0.5, 0.5],
  planet: 0,
  beat: 0,
  paused: false,
  video: document.createElement("video"),
  videoFrame: 0,
};
const quad = `#version 300 es
out vec2 uv;
void main(){
 uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
 gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const head = "#version 300 es\n" + common;
const count = 15500;
function gravity() {
  const data = new Float32Array(count * 2),
    vel = new Float32Array(data.length),
    packed = new Float32Array(count * 4);
  let seedValue = 98765;
  function random() {
    seedValue = (Math.imul(seedValue, 1664525) + 1013904223) >>> 0;
    return seedValue / 4294967296;
  }
  function seed(i: number) {
    const a = random() * 2 * Math.PI,
      r = 0.09 + 0.36 * random(),
      speed = Math.sqrt((0.026 * r * r) / Math.pow(r * r + 0.001, 1.5));
    data[i] = Math.cos(a) * r;
    data[i + 1] = Math.sin(a) * r;
    vel[i] = -Math.sin(a) * speed;
    vel[i + 1] = Math.cos(a) * speed;
  }
  for (let i = 0; i < data.length; i += 2) seed(i);
  let pending = 0;
  return (elapsed: number, w: number, h: number) => {
    pending += elapsed;
    const dt = 1 / 120;
    const t = Math.min(1, Math.max(0, (h / w - 0.65) / 0.67));
    const unit =
      Math.min(w * (0.58 + 0.36 * t * t * (3 - 2 * t)), h * 0.95) * state.zoom;
    const mx = ((state.mouse[0] - 0.5) * w) / unit,
      my = ((state.mouse[1] - 0.55 - 0.045 * t * t * (3 - 2 * t)) * h) / unit;
    const [strength, friction, pull] = state.knobs;
    const drag = Math.exp(-friction * friction * dt * 0.17);
    // Fixed symplectic steps keep close passes stable on slower displays.
    while (pending >= dt) {
      pending -= dt;
      for (let i = 0; i < data.length; i += 2) {
        const x = data[i],
          y = data[i + 1],
          r2 = x * x + y * y + 0.001;
        const k = (dt * (0.004 + strength * 0.044)) / (r2 * Math.sqrt(r2));
        const dx = mx - x,
          dy = my - y,
          d = dx * dx + dy * dy + 0.005;
        const f = state.down
          ? ((state.mode ? -1 : 1) * dt * (0.02 + pull * 0.2)) /
            (d * Math.sqrt(d))
          : 0;

        data[i] += dt * (vel[i] = (vel[i] - x * k + dx * f) * drag);
        data[i + 1] += dt * (vel[i + 1] = (vel[i + 1] - y * k + dy * f) * drag);
        if (r2 > 1.1 || r2 < 0.00108) seed(i);
      }
    }
    for (let i = 0; i < data.length; i += 2) {
      packed[2 * i] = data[i];
      packed[2 * i + 1] = data[i + 1];
      packed[2 * i + 2] = vel[i];
      packed[2 * i + 3] = vel[i + 1];
    }
    return packed;
  };
}
export function createEngine(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    depth: false,
    antialias: false,
    preserveDrawingBuffer: true,
  });
  if (!gl) throw Error("WebGL 2 unavailable");
  const gpu = gl;
  const main = program(gl, quad, head + space);
  const dye = program(gl, quad, head + ink);
  const blur = program(gl, quad, head + bloom);
  const final = program(gl, quad, head + composite);
  const points = program(
    gl,
    head + cloud,
    `#version 300 es
 precision highp float;
 in vec4 tint;out vec4 pixel;
 void main(){pixel=vec4(tint.rgb,tint.a*(1.-smoothstep(.15,.5,length(gl_PointCoord-.5))));}`,
  );
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.bufferData(gl.ARRAY_BUFFER, count * 16, gl.DYNAMIC_DRAW);
  function texture(slot: number) {
    const tex = gpu.createTexture()!;
    gpu.activeTexture(gpu.TEXTURE0 + slot);
    gpu.bindTexture(gpu.TEXTURE_2D, tex);
    for (const param of [gpu.TEXTURE_MIN_FILTER, gpu.TEXTURE_MAG_FILTER])
      gpu.texParameteri(gpu.TEXTURE_2D, param, gpu.LINEAR);
    for (const param of [gpu.TEXTURE_WRAP_S, gpu.TEXTURE_WRAP_T])
      gpu.texParameteri(gpu.TEXTURE_2D, param, gpu.CLAMP_TO_EDGE);
    gpu.texImage2D(
      gpu.TEXTURE_2D,
      0,
      gpu.RGBA,
      1,
      1,
      0,
      gpu.RGBA,
      gpu.UNSIGNED_BYTE,
      null,
    );
    return tex;
  }
  function target() {
    const tex = texture(0),
      fbo = gpu.createFramebuffer();
    gpu.bindFramebuffer(gpu.FRAMEBUFFER, fbo);
    gpu.framebufferTexture2D(
      gpu.FRAMEBUFFER,
      gpu.COLOR_ATTACHMENT0,
      gpu.TEXTURE_2D,
      tex,
      0,
    );
    return { tex, fbo };
  }
  const glow = [target(), target()];
  const image = target(),
    last = target();
  let read = target(),
    write = target();
  const chars = document.createElement("canvas");
  chars.width = 12 * 32;
  chars.height = 48;
  const ctx = chars.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.font = "bold 44px monospace";
  ctx.textAlign = "center";
  [..." .:-=+!ox#%@ "]
    .slice(0, 12)
    .forEach((c, i) => ctx.fillText(c, i * 32 + 16, 38));
  texture(2);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, chars);
  texture(3);
  const velocity = texture(4);
  let uploadedFrame = -1;
  let liquid: ReturnType<typeof fluid> | undefined;
  let updateGravity: ReturnType<typeof gravity> | undefined;
  main.use();
  gpu.uniform1i(main.u("video"), 3);
  gpu.uniform1i(main.u("alphabet"), 2);
  dye.use();
  gpu.uniform1i(dye.u("velocity"), 4);
  final.use();
  gpu.uniform1i(final.u("oldFrame"), 1);
  gpu.uniform1i(final.u("bloom"), 5);
  let w = 0,
    h = 0,
    iw = 0,
    ih = 0;
  const adjust = qualityController(lite ? 0.52 : 0.61, lite ? 0.65 : 1);
  let fresh = true,
    transition = 1,
    quality = lite ? 0.65 : 1;
  // Keep dormant framebuffer attachments complete at one pixel. Allocate
  // full history only for transitions and the dye pair only for live ink.
  const sizes = new Map<WebGLTexture, number>();
  function storage(t: ReturnType<typeof target>, width = 1, height = 1) {
    const size = width * 65536 + height;
    if (sizes.get(t.tex) === size) return;
    sizes.set(t.tex, size);
    gpu.activeTexture(gpu.TEXTURE0);
    gpu.bindTexture(gpu.TEXTURE_2D, t.tex);
    gpu.texImage2D(
      gpu.TEXTURE_2D,
      0,
      gpu.RGBA,
      width,
      height,
      0,
      gpu.RGBA,
      gpu.UNSIGNED_BYTE,
      null,
    );
  }
  function resize() {
    const dpr =
      Math.min(
        devicePixelRatio,
        2,
        Math.sqrt(1950000 / (innerWidth * innerHeight)),
      ) * quality;
    const width = Math.round(innerWidth * dpr),
      height = Math.round(innerHeight * dpr);
    if (width === w && height === h) return;
    canvas.width = w = width;
    canvas.height = h = height;
    const factor = Math.min(1, 800 / Math.max(w, h));
    iw = Math.round(w * factor);
    ih = Math.round(h * factor);
    storage(image, w, h);
    storage(last);
    for (const t of glow) storage(t, Math.max(1, w >> 2), Math.max(1, h >> 2));
    for (const pass of [main, points, dye, final]) {
      pass.use();
      gpu.uniform2f(pass.u("res"), w, h);
    }
    transition = 1;
    fresh = true;
  }
  function use(p: ReturnType<typeof program>) {
    p.use();
    const u = p.u;
    gpu.uniform2fv(u("mouse"), state.mouse);
    gpu.uniform2fv(u("drag"), state.drag);
    gpu.uniform3fv(u("knobs"), state.knobs);
    gpu.uniform1f(u("zoom"), state.zoom);
    gpu.uniform1f(u("time"), state.time);
    gpu.uniform1f(u("phase"), state.phase);
    gpu.uniform1i(u("mode"), +state.mode);
    gpu.uniform1f(u("pulse"), state.pulse);
    gpu.uniform2fv(u("pressedAt"), state.pressedAt);
    gpu.uniform1f(u("held"), +state.down);
    gpu.uniform1f(u("beat"), state.beat);
    gpu.uniform1i(u("scene"), state.scene);
    gpu.uniform1i(u("planet"), state.planet);
    return u;
  }
  function render(elapsed: number, dt: number) {
    const n = state.scene;
    const stable = transition === 1 && n !== 5 && !state.down && dt > 0;
    const capped = lite || document.documentElement.classList.contains("eco");
    quality = adjust(elapsed * 1000, stable, capped ? 33.33 : 16.67);
    resize();
    if (fresh) {
      for (const t of [read, write])
        storage(t, n === 5 ? iw : 1, n === 5 ? ih : 1);
      if (n !== 5) liquid = undefined;
    }
    gpu.activeTexture(gpu.TEXTURE0);
    if (n === 5 && (fresh || dt > 0 || state.down)) {
      if (fresh || !liquid) liquid = fluid(w / h);
      const motion = state.mouse.map((v, i) => v - state.previousStroke[i]);
      const pixels = liquid.step(
        dt,
        state.time,
        state.mouse,
        motion,
        state.down,
        state.knobs[1],
        state.mode ? 0 : state.knobs[0] * 2,
      );
      gpu.activeTexture(gpu.TEXTURE4);
      gpu.bindTexture(gpu.TEXTURE_2D, velocity);
      if (fresh)
        gpu.texImage2D(
          gpu.TEXTURE_2D,
          0,
          gpu.RGBA,
          liquid.w,
          liquid.h,
          0,
          gpu.RGBA,
          gpu.UNSIGNED_BYTE,
          pixels,
        );
      else
        gpu.texSubImage2D(
          gpu.TEXTURE_2D,
          0,
          0,
          0,
          liquid.w,
          liquid.h,
          gpu.RGBA,
          gpu.UNSIGNED_BYTE,
          pixels,
        );
      gpu.activeTexture(gpu.TEXTURE0);
      gpu.bindFramebuffer(gpu.FRAMEBUFFER, write.fbo);
      gpu.viewport(0, 0, iw, ih);
      gpu.bindTexture(gpu.TEXTURE_2D, read.tex);
      const u = use(dye);
      gpu.uniform1f(u("dt"), dt);
      gpu.uniform1i(u("fresh"), +fresh);
      gpu.uniform2fv(u("motion"), motion);
      gpu.drawArrays(gpu.TRIANGLES, 0, 3);
      [read, write] = [write, read];
      fresh = false;
    }
    state.previousStroke[0] = state.mouse[0];
    state.previousStroke[1] = state.mouse[1];
    gpu.viewport(0, 0, w, h);
    gpu.bindFramebuffer(gpu.FRAMEBUFFER, image.fbo);
    gpu.bindTexture(gpu.TEXTURE_2D, read.tex);
    const u = use(main);
    if (n !== 5) fresh = false;
    if (n === 6) gpu.uniform4fv(u("orbits[0]"), orbits(state.phase));
    const camera =
      n === 7 && !!state.video.srcObject && state.video.readyState >= 2;
    // A 30 Hz camera can feed a 60 or 120 Hz display.
    if (
      camera &&
      (!("requestVideoFrameCallback" in state.video) ||
        uploadedFrame !== state.videoFrame)
    ) {
      uploadedFrame = state.videoFrame;
      gpu.activeTexture(gpu.TEXTURE3);
      gpu.texImage2D(
        gpu.TEXTURE_2D,
        0,
        gpu.RGBA,
        gpu.RGBA,
        gpu.UNSIGNED_BYTE,
        state.video,
      );
    }
    gpu.uniform1i(u("live"), +camera);
    gpu.drawArrays(gpu.TRIANGLES, 0, 3);
    if ((n >= 1 && n <= 4) || n === 8) {
      use(points);
      if (n === 3) {
        updateGravity ??= gravity();
        gpu.enableVertexAttribArray(0);
        gpu.bufferSubData(gpu.ARRAY_BUFFER, 0, updateGravity(dt, w, h));
      }
      gpu.enable(gpu.BLEND);
      gpu.blendFunc(gpu.SRC_ALPHA, gpu.ONE);
      gpu.drawArraysInstanced(
        gpu.POINTS,
        0,
        n === 8
          ? 2048 * (lite ? 32 : 80)
          : [0, 146000, 1024 * 88, count, 640 * 168][n],
        n === 3 ? 8 : 1,
      );
      gpu.disable(gpu.BLEND);
      gpu.disableVertexAttribArray(0);
    }
    // Blur a quarter-resolution highlight buffer, keeping the main image sharp.
    if (n !== 7) {
      gpu.activeTexture(gpu.TEXTURE0);
      gpu.viewport(0, 0, w >> 2, h >> 2);
      blur.use();
      for (let pass = 0; pass < 2; pass++) {
        gpu.bindFramebuffer(gpu.FRAMEBUFFER, glow[pass].fbo);
        gpu.bindTexture(gpu.TEXTURE_2D, pass ? glow[0].tex : image.tex);
        gpu.uniform2f(blur.u("axis"), pass ? 0 : 4 / w, pass ? 4 / h : 0);
        gpu.uniform1i(blur.u("extractLight"), +(pass === 0));
        gpu.drawArrays(gpu.TRIANGLES, 0, 3);
      }
      gpu.viewport(0, 0, w, h);
    }
    gpu.activeTexture(gpu.TEXTURE5);
    gpu.bindTexture(gpu.TEXTURE_2D, glow[1].tex);
    gpu.bindFramebuffer(gpu.FRAMEBUFFER, null);
    gpu.activeTexture(gpu.TEXTURE1);
    gpu.bindTexture(gpu.TEXTURE_2D, last.tex);
    gpu.activeTexture(gpu.TEXTURE0);
    gpu.bindTexture(gpu.TEXTURE_2D, image.tex);
    final.use();
    const post = final.u;
    gpu.uniform1i(post("scene"), n);
    const blending = transition < 1;
    transition = Math.min(1, transition + elapsed * 1.02);
    gpu.uniform1f(
      post("transition"),
      transition * transition * (3 - 2 * transition),
    );
    gpu.drawArrays(gpu.TRIANGLES, 0, 3);
    if (blending && transition === 1) storage(last);
    return transition < 1;
  }
  return {
    render,
    change(animate: boolean) {
      if (!animate) {
        transition = 1;
        storage(last);
      }
      if (w && animate) {
        storage(last, w, h);
        gpu.bindFramebuffer(gpu.READ_FRAMEBUFFER, image.fbo);
        gpu.bindFramebuffer(gpu.DRAW_FRAMEBUFFER, last.fbo);
        gpu.blitFramebuffer(
          0,
          0,
          w,
          h,
          0,
          0,
          w,
          h,
          gpu.COLOR_BUFFER_BIT,
          gpu.NEAREST,
        );
        transition = 0;
      }
      updateGravity = undefined;
      fresh = true;
    },
  };
}
