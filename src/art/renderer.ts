import { spriteSize, traveler, ground, bodyHeight } from "./traveler";
import { prepareProgram } from "../webgl";
import shader from "./scene.frag?raw";

export async function renderer(
  canvas: HTMLCanvasElement,
  images: HTMLImageElement[],
) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
  });
  if (!gl) return;
  const scene = await prepareProgram(
    gl,
    `#version 300 es
 out vec2 uv;
 void main(){
 vec2 p=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
 uv=vec2(p.x,1.-p.y);
 gl_Position=vec4(p*2.-1.,0.,1.);
 }`,
    shader,
  );
  scene.use();
  const u = scene.u;
  const textures = new Map<number, WebGLTexture>();
  const texture = (index: number) => {
    const cached = textures.get(index);
    if (cached) return cached;
    const img = images[index];
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    textures.set(index, tex);
    return tex;
  };
  gl.uniform1i(u("first"), 0);
  gl.uniform1i(u("second"), 1);
  const pose = traveler();
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  for (const edge of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, edge, gl.CLAMP_TO_EDGE);
  gl.uniform1i(u("walker"), 2);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, spriteSize, spriteSize);
  let boundScene = -1,
    boundNext = -1;
  let tap = -20;
  const events = new AbortController();
  canvas.addEventListener("webglcontextlost", () => events.abort(), {
    once: true,
  });
  document.addEventListener(
    "pointerdown",
    (e) => {
      if ((e.target as Element).closest("button,dialog,a")) return;
      gl.uniform2f(u("touch"), e.clientX / innerWidth, e.clientY / innerHeight);
      tap = performance.now() / 1000;
    },
    { signal: events.signal },
  );
  const draw = (
    index: number,
    mix: number,
    travel: number,
    now: number,
    quality: number,
  ) => {
    const w = innerWidth,
      h = innerHeight;
    const scale =
      Math.min(devicePixelRatio, 1.65, Math.sqrt(1750000 / (w * h))) * quality;
    const width = Math.round(w * scale),
      height = Math.round(h * scale);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    // Until the crossfade starts the second sampler can reuse the first.
    const next = mix > 0 ? index + 1 : index;
    if (index !== boundScene || next !== boundNext) {
      // Keep the outgoing and incoming textures plus one reverse step.
      for (const [id, tex] of textures)
        if (Math.abs(id - index) > 1) {
          gl.deleteTexture(tex);
          textures.delete(id);
        }
      boundNext = next;
      for (let i = 0; i < 2; i++) {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, texture(i ? next : index));
      }
      gl.uniform1i(u("scene"), index);
      gl.activeTexture(gl.TEXTURE2);
      boundScene = index;
    }
    gl.uniform1f(u("blend"), mix);
    const position = index + travel;
    const a = ground(index, travel);
    const b = mix > 0 ? ground(index + 1, travel - 1) : a;
    const grade = a.slope + (b.slope - a.slope) * mix;
    // Track the boots in both paintings. Limit the camera extent so even
    // on very wide displays neither image can expose its outer edge.
    const x = 0.46 + 0.09 * (position / 5) + 0.037 * Math.sin(position * 3.5);
    const handoff = mix * mix * (3 - 2 * mix);
    const wide = Math.max(0, Math.min(1, (w / h - 0.68) * 1.7));
    const y = 0.668 + 0.012 * Math.sin(position * 2.3) + wide * 0.072;
    const aspect = w / h / 1.5;
    const zoom = 0.935 - 0.13 * Math.sin(mix * Math.PI) ** 2;
    const limit = (p: typeof a) =>
      Math.min(
        p.x / x,
        (1 - p.x) / (1 - x),
        (p.y / y) * aspect,
        ((1 - p.y) / (1 - y)) * aspect,
      );
    // Frame each landscape separately and interpolate only the character's
    // projected size. A steep outgoing trail must not zoom the incoming lake.
    const fit = zoom * Math.min(1, aspect);
    const wa = Math.min(fit, limit(a)),
      wb = Math.min(fit, limit(b));
    const ch = (wa + (wb - wa) * handoff) / aspect;
    gl.uniform2f(u("foot"), x, y);
    gl.uniform2f(u("terrainA"), a.x, a.y);
    gl.uniform2f(u("terrainB"), b.x, b.y);
    gl.uniform2f(u("cropA"), wa, wa / aspect);
    gl.uniform2f(u("cropB"), wb, wb / aspect);
    gl.uniform1f(u("grade"), grade);
    gl.uniform1f(u("stature"), bodyHeight / ch);
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      pose(position, grade, now / 1000),
    );

    gl.uniform1f(u("clock"), now / 1000);
    gl.uniform1f(u("age"), now / 1000 - tap);
    gl.uniform1f(u("ratio"), w / h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  // Upload the next decoded painting before the first blended frame.
  // Use a spare unit so the live scene and traveler stay bound.
  return Object.assign(draw, {
    warm(index: number) {
      if (
        events.signal.aborted ||
        Math.abs(index - boundScene) !== 1 ||
        textures.has(index)
      )
        return;
      gl.activeTexture(gl.TEXTURE3);
      texture(index);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE2);
    },
  });
}
