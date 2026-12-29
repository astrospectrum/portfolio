import { gravity, type GravityInput } from "./gravity";

const step = gravity();
self.onmessage = ({
  data,
}: MessageEvent<{
  pending: number;
  w: number;
  h: number;
  input: GravityInput;
  packed: Float32Array<ArrayBuffer>;
}>) => {
  const { pending, w, h, input, packed } = data;
  step(pending, w, h, input, packed);
  self.postMessage(packed, { transfer: [packed.buffer] });
};
