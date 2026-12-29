import { featured } from "../photos.ts";

// Reserve the pinned scroll distance before any gallery code or photos load.
export const step = 52;
export const roll = (featured.length - 1) * step;
export const length = roll + 68;
