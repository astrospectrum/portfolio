import assert from "node:assert/strict";
import { qualityController } from "../src/performance.ts";
import { gravity, count } from "../src/lab/gravity.ts";

for (const interval of [1000 / 60, 1000 / 90, 1000 / 120]) {
  const adjust = qualityController(0.61);
  const sample = (time, frames) => {
    let quality;
    for (let i = 0; i < frames; i++) quality = adjust(time, true);
    return quality;
  };
  assert.equal(sample(interval, 100), 1);
  assert.equal(adjust(150, true), 1);
  assert.equal(adjust(500, false), 1);
  assert.equal(sample(interval, 100), 1);
  assert.equal(sample(1000 / 60, 90), 1, "A display can switch to 60Hz");
  assert(sample(42, 25) < 1);
  assert.equal(sample(42, 500), 0.61);
  assert.equal(sample(interval, 4000), 1);
}

// The worker can receive two frames together when the main thread is busy.
const input = {
  zoom: 1,
  mouse: [0.5, 0.4],
  knobs: [0.5, 0.3, 0.8],
  down: true,
  mode: false,
};
const single = gravity(),
  grouped = gravity();
const first = new Float32Array(count * 4),
  second = new Float32Array(count * 4);
for (let i = 0; i < 8; i++) {
  single(1 / 120, 390, 844, input, first);
  single(1 / 120, 390, 844, input, first);
  grouped(1 / 60, 390, 844, input, second);
  assert.deepEqual(first, second);
}
console.log("Frame budgets and fixed-step gravity passed");
