// Coordinates are normalized from the top-left. Keep the subject in the crop on narrow screens.
import { seriesPhotos } from "./series.ts";
export const campPhotos = [
  {
    src: "/lens/still-water.webp",
    width: 1920,
    height: 1440,
    title: "Still Water",
    note: "A break in the clouds, held for a moment.",
    alt: "A shaft of sunlight reflected on a lake below dark mountains",
    focus: [0.62, 0.52],
  },
  {
    src: "/lens/bloom.webp",
    width: 1440,
    height: 1920,
    title: "In Bloom",
    note: "One pink flower in a tangle of green.",
    alt: "A pink hibiscus with a deep red center against sunlit leaves",
    focus: [0.54, 0.45],
  },
  {
    src: "/lens/long-shadows.webp",
    width: 1920,
    height: 1440,
    title: "Long Shadows",
    note: "The sun finds its way through.",
    alt: "Sunbeams through tall trees throw long shadows across the grass",
    focus: [0.52, 0.51],
  },
  {
    src: "/lens/blue-hour.webp",
    width: 1920,
    height: 1440,
    title: "The Blue Tower",
    note: "I kept the poplar in the frame. It’s how I can tell just how tall the tower is.",
    alt: "A blue water tower and a tall poplar in a mountain valley",
    focus: [0.53, 0.48],
  },
  {
    src: "/lens/silhouette.webp",
    width: 1920,
    height: 1440,
    title: "Afterglow",
    note: "By sunset I couldn’t see the blue paint anymore. The tree gave the place away.",
    alt: "The water tower in silhouette against streaks of light over the mountains",
    focus: [0.44, 0.46],
  },
].map((p) => ({
  ...p,
  series: "Yusufxona",
  location: "Yusufxona, Uzbekistan",
  pin: [41.615, 70.044],
  randomized: false,
}));

// Preserve existing numeric permalinks. Append new series instead of reordering.
// Stable illustrative markers within 1.5 km of Amir Temur Square, never EXIF coordinates.
function cityPin(src: string) {
  let seed = 2166136261;
  for (const c of src) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
  const angle = (2 * Math.PI * (seed & 65535)) / 65536;
  const radius = 1.5 * Math.sqrt((seed >>> 16) / 65536);
  return [
    41.311 + (radius * Math.cos(angle)) / 111,
    69.279 + (radius * Math.sin(angle)) / 83.5,
  ].map((n) => Number(n.toFixed(4)));
}
export const photos = [
  ...campPhotos,
  ...seriesPhotos.map((p) => ({
    ...p,
    location: "Tashkent, Uzbekistan",
    pin: cityPin(p.src),
    randomized: true,
  })),
];
export const featured = campPhotos;
