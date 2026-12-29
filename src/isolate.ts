// Retain the original pixels around the selected tone. Fade other tones into
// a contrasting monochrome print. The nearest few percent set the feather radius,
// so a small patch of blue remains visible even in a mostly neutral shot.
export function isolate(source: ImageData, hex: string) {
  const rgb = parseInt(hex.slice(1), 16);
  const r = rgb >> 16,
    g = (rgb >> 8) & 255,
    b = rgb & 255;
  const pixels = source.data;
  const output = new ImageData(source.width, source.height);
  const dst = output.data;
  const histogram = new Uint32Array(256);
  for (let i = 0; i < pixels.length; i += 4) {
    const dr = pixels[i] - r,
      dg = pixels[i + 1] - g,
      db = pixels[i + 2] - b;
    const distance = Math.sqrt(0.3 * dr * dr + 0.5 * dg * dg + 0.2 * db * db);
    dst[i + 3] = distance;
    histogram[dst[i + 3]]++;
  }
  let radius = 0,
    count = 0;
  while (count < (pixels.length / 4) * 0.035) count += histogram[radius++];
  // Lift the surrounding print for shadow selections instead of burying
  // the silhouette against a second dark surface.
  const dark = 0.21 * r + 0.72 * g + 0.07 * b < 88;
  // Keep deep blacks and clipped whites together with their near-neutral
  // swatch so silhouettes and highlights read as shapes, not outlines.
  const neutral = Math.max(r, g, b) - Math.min(r, g, b) < 16;
  const extreme = Math.min(Math.max(r, g, b), 255 - Math.min(r, g, b));
  const inner = Math.max(8, radius, neutral && extreme <= 32 ? extreme : 0),
    feather = Math.max(12, inner * 0.6);
  for (let i = 0; i < pixels.length; i += 4) {
    const t = Math.max(0, Math.min(1, (dst[i + 3] - inner) / feather));
    const fade = t * t * (3 - 2 * t);
    const gray =
      (pixels[i] * 0.21 + pixels[i + 1] * 0.72 + pixels[i + 2] * 0.07) * 0.24;
    dst[i] = gray + (dark ? 131 : 5);
    dst[i + 1] = gray + (dark ? 128 : 5);
    dst[i + 2] = gray + (dark ? 123 : 6);
    dst[i + 3] = 255 * fade;
  }
  return output;
}
