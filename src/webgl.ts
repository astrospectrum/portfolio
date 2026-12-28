function link(
  gpu: WebGL2RenderingContext,
  vertex: string,
  fragment: string,
) {
  const p = gpu.createProgram()!;
  for (const [type, source] of [
    [gpu.VERTEX_SHADER, vertex],
    [gpu.FRAGMENT_SHADER, fragment],
  ] as const) {
    const s = gpu.createShader(type)!;
    gpu.shaderSource(s, source);
    gpu.compileShader(s);
    gpu.attachShader(p, s);
    gpu.deleteShader(s);
  }
  gpu.linkProgram(p);
  return p;
}

function finish(gpu: WebGL2RenderingContext, p: WebGLProgram) {
  // Ask for shader logs only if linking failed. Checking after each compile
  // otherwise forces the browser to wait for the GPU process twice.
  if (!gpu.getProgramParameter(p, gpu.LINK_STATUS)) {
    const errors = (gpu.getAttachedShaders(p) ?? []).map((s) => gpu.getShaderInfoLog(s));
    errors.push(gpu.getProgramInfoLog(p));
    gpu.deleteProgram(p);
    throw Error(errors.filter(Boolean).join("\n") || "Unable to link WebGL program");
  }
  const locations = new Map<string, WebGLUniformLocation | null>();
  return {
    use: () => gpu.useProgram(p),
    u: (name: string) => {
      if (!locations.has(name))
        locations.set(name, gpu.getUniformLocation(p, name));
      return locations.get(name)!;
    },
  };
}

export function program(gpu: WebGL2RenderingContext, vertex: string, fragment: string) {
  return finish(gpu, link(gpu, vertex, fragment));
}

export async function prepareProgram(
  gpu: WebGL2RenderingContext,
  vertex: string,
  fragment: string,
) {
  const parallel = gpu.getExtension("KHR_parallel_shader_compile");
  const p = link(gpu, vertex, fragment);
  if (parallel) {
    while (!gpu.isContextLost() && !gpu.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)) {
      await new Promise(requestAnimationFrame);
    }
  }
  return finish(gpu, p);
}
