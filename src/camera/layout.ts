import { featured } from "../photos.ts";

// Reserve the pinned scroll distance before any gallery code or photos load.
// One exposure per 35svh, with the midpoint triggering the shutter.
export const step = 35;
export const roll = (featured.length - 1) * step;
export const length = roll + 57;
