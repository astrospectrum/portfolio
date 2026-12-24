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
    note: "A sliver of blue between the peaks.",
    alt: "A blue water tower and a tall poplar in a mountain valley",
    focus: [0.53, 0.48],
  },
  {
    src: "/lens/silhouette.webp",
    width: 1920,
    height: 1440,
    title: "Afterglow",
    note: "The same tower, down to its outline.",
    alt: "The water tower in silhouette against streaks of light over the mountains",
    focus: [0.44, 0.46],
  },
].map((p) => ({ ...p, series: "Yusufxona" }));

// Preserve existing numeric permalinks. Append new series instead of reordering.
export const photos = [...campPhotos, ...seriesPhotos];
export const featured = [
  "still-water",
  "checkmate",
  "looking-up",
  "gold-between-branches",
  "northbound",
].map((slug) => photos.find((p) => p.src === "/lens/" + slug + ".webp")!);
