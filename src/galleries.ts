import { lens } from "./lens";
import { nightSky } from "./night";
import { portraits } from "./portrait";
import { worlds } from "./worlds";

export function setupGalleries(reduced: boolean, chime: (index: number) => void) {
  lens(reduced);
  nightSky(reduced);
  portraits();
  worlds(reduced, chime);
}
