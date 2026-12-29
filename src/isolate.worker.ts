import { isolate } from "./isolate";

let source: ImageData | undefined;
self.onmessage = ({ data }) => {
  const { bitmap, width, height, hex, revision } = data;
  try {
    if (bitmap) {
      const ctx = new OffscreenCanvas(width, height).getContext("2d")!;
      ctx.drawImage(bitmap, 0, 0, width, height);
      source = ctx.getImageData(0, 0, width, height);
    }
    // A fast pointer may reach another swatch before the bitmap arrives.
    if (!source || !hex) return;
    const mask = isolate(source, hex);
    self.postMessage({ mask, revision }, { transfer: [mask.data.buffer] });
  } catch {
    self.postMessage({ error: true, revision });
  } finally {
    bitmap?.close();
  }
};
