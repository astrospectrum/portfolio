export function program(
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
    if (!gpu.getShaderParameter(s, gpu.COMPILE_STATUS))
      throw Error(gpu.getShaderInfoLog(s)!);
    gpu.attachShader(p, s);
    gpu.deleteShader(s);
  }
  gpu.linkProgram(p);
  if (!gpu.getProgramParameter(p, gpu.LINK_STATUS))
    throw Error(gpu.getProgramInfoLog(p)!);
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
