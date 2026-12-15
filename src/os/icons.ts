// All desktop sprites share a 24-pixel grid.
function path(color: string, d: string) {
  return '<path fill="#' + color + '" d="' + d + '"/>';
}
const ink = "17142d",
  white = "fff8e7",
  shade = "8584b0";
function folder(light: string, mid: string, dark: string) {
  return (
    path(ink, "M2 3h8v1h2v1h10v1h1v14h-1v1H2v-1H1V4h1z") +
    path(dark, "M2 4h8v1h1v1h11v14H2z") +
    path(white, "M4 7h16v7H4z") +
    path(light, "M2 9h10V8h10v11H2z") +
    path(mid, "M3 10h10V9h9v10H3z") +
    path(dark, "M3 18h17v-1h1v-7h1v10H3z") +
    path(white, "M3 4h6v1H3zm0 6h7v1H3z")
  );
}
const paper =
  path(ink, "M4 1h12v1h1v1h1v1h1v1h1v1h1v16h-1v1H4v-1H3V2h1z") +
  path("c1bfdf", "M4 2h11v1h1v1h1v1h1v1h1v1h1v15H4z") +
  path(white, "M4 2h10v6h5v12H4z") +
  path(
    "646084",
    "M14 2h1v5h5v1h-6zM7 6h4v1H7zm0 4h9v1H7zm0 3h9v1H7zm0 3h6v1H7z",
  );
const photo =
  path(ink, "M1 4h20v1h1v1h1v15H2v-1H1z") +
  path(white, "M2 5h19v1h1v14H2z") +
  path("eca0c1", "M4 7h16v10H4z") +
  path("8883ef", "M4 7h16v3H4z") +
  path("ffda81", "M15 9h2v1h1v2h-4v-2h1z") +
  path("6651b2", "M4 14h2v-2h2v-2h2v2h2v2h2v-1h2v1h2v-2h2v5H4z") +
  path("352d70", "M4 15h3v-1h1v-1h2v2h2v1h4v-1h4v2H4z");
const terminal =
  path(ink, "M2 2h20v1h1v15h-1v1h-7v1h3v2H6v-2h3v-1H2v-1H1V3h1z") +
  path(shade, "M2 3h20v15H2zm8 16h4v1h3v1H7v-1h3z") +
  path("e3def6", "M2 3h19v13H2z") +
  path("12162a", "M4 4h16v1h1v10H3V5h1z") +
  path(
    "56f8a9",
    "M6 6h2v1h1v1h1v1h1v1h-1v1H9v1H8v1H6v-2h1v-1h1V9H7V8H6zm5 5h6v2h-6zm7 5h2v1h-2z",
  );
const tape =
  path(ink, "M2 4h20v1h1v15H1V5h1z") +
  path("b04786", "M2 5h20v14H2z") +
  path("fc8cc5", "M2 5h19v13H2z") +
  path("ffe6b5", "M3 6h18v6H3z") +
  path("fb6c53", "M4 7h16v1H4zm0 2h16v1H4z") +
  path(ink, "M5 10h14v1h1v3h-1v1H5v-1H4v-3h1zm1 6h12v1h1v2H5v-2h1z") +
  path("ffe9f8", "M6 11h3v3H6zm9 0h3v3h-3z") +
  path("4f406b", "M7 12h1v1H7zm9 0h1v1h-1zm-6 0h4v1h-4zm-3 5h10v2H7z");
const notes =
  path(ink, "M3 2h17v1h1v17h-1v2H3v-1H2V3h1z") +
  path("ffc944", "M3 3h17v17H3z") +
  path("fff2b0", "M3 7h16v12H3z") +
  path("ce8952", "M5 9h11v1H5zm0 3h9v1H5zm0 3h7v1H5z") +
  path(
    ink,
    "M5 1h2v4H5zm5 0h2v4h-2zm5 0h2v4h-2zm6 7h2v5h-2v2h-2v2h-2v2h-2v2h-5v-4h2v-2h2v-2h2v-2h2V9h3z",
  ) +
  path("ff7334", "M19 10h3v2h-2v2h-2v2h-2v2h-3v-2h2v-2h2v-2h2z") +
  path(white, "M12 18h2v2h-2zm7-8h2v2h-2z");
const trash =
  path(ink, "M8 2h8v2h5v1h1v3h-2v13h-1v2H5v-2H4V8H2V5h1V4h5z") +
  path("a9b8ce", "M3 5h18v2H3zm2 3h14v13H5z") +
  path("ebf6ff", "M4 5h14v1H4zm1 3h12v12H5zm4-5h6v1H9z") +
  path("7c82ac", "M7 10h2v9H7zm4 0h2v9h-2zm4 0h2v9h-2zM5 8h14v1H5z");
const gear =
  path(
    ink,
    "M9 1h6v3h2V3h2v2h2v2h-1v2h3v6h-3v2h1v2h-2v2h-2v-1h-2v3H9v-3H7v1H5v-2H3v-2h1v-2H1V9h3V7H3V5h2V3h2v1h2z",
  ) +
  path(
    "abaece",
    "M10 2h4v3h3V4h1v2h2v1h-1v3h3v4h-3v3h1v1h-2v2h-1v-1h-3v3h-4v-3H7v1H6v-2H4v-1h1v-3H2v-4h3V7H4V6h2V4h1v1h3z",
  ) +
  path("e7f6ff", "M10 2h3v3h3v2h-6v1H8v2H7v5H5v-2H2v-3h3V7h2V5h3z") +
  path("464466", "M10 7h5v1h2v2h1v5h-2v2h-6v-1H8v-2H7v-4h1V8h2z") +
  path(ink, "M10 9h4v1h1v4h-1v1h-4v-1H9v-4h1z");
const shelf =
  path(ink, "M2 5h6V3h8v2h6v15H2z") +
  path("645a90", "M3 6h18v13H3z") +
  path("ff776b", "M4 7h16v11H4z") +
  path("ffcf92", "M5 8h14v2H5z") +
  path(white, "M10 10h2v1h2v1h2v2h-2v1h-2v1h-2z") +
  path(ink, "M3 4h3V3h6V2h9v4h-8v1H7v1H3z") +
  path(white, "M4 5h3v2H4zm6-1h3v2h-3zm6-1h3v2h-3z");
const games =
  path(ink, "M5 5h14v1h2v2h1v3h1v8h-1v1h-4v-1h-2v-2h-1v-1H9v1H8v2H6v1H2v-1H1v-8h1V8h1V6h2z") +
  path("8274bf", "M5 6h14v1h1v1h1v3h1v8h-4v-1h-1v-2h-1v-1H8v1H7v2H6v1H2v-8h1V8h1V7h1z") +
  path("d2cbff", "M5 6h14v1h1v2h1v7h-1v1h-2v-2h-2v-1H8v1H6v2H3v-6h1V8h1z") +
  path(white, "M5 6h14v1H5zM4 8h1v2H4z") +
  path(ink, "M6 8h2v2h2v2H8v2H6v-2H4v-2h2zm5 4h2v1h-2zm3-1h3v3h-3zm3-3h3v3h-3z") +
  path("fa6363", "M17 8h3v2h-3z") +
  path("3971f9", "M14 11h3v2h-3z");
const sprites = {
  games,
  files: folder("b2edff", "57b5fa", "3772cc"),
  projects: folder("ffefac", "ffba51", "d97835"),
  photos: photo,
  readme: paper,
  terminal,
  music: tape,
  notes,
  trash,
  settings: gear,
  shelf,
  help: paper,
};
export type App = keyof typeof sprites;
export function icon(id: App) {
  return (
    '<svg class="sprite" viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true">' +
    sprites[id] +
    "</svg>"
  );
}

const glyphs: Record<string, string> = {
  search: "M19 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M17 16l5 5",
  sound: "M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14",
  muted: "M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6",
  settings:
    "M3 7h2m6 0h10M3 17h10m6 0h2M11 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0m8 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  exit: "M10 4H4v16h6M9 12h12m-5-5 5 5-5 5",
  pin: "M12 21s7-7 7-12a7 7 0 1 0-14 0c0 5 7 12 7 12zm2-12a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  close: "M6 6l12 12M6 18 18 6",
  minimize: "M5 15h14",
  maximize: "M5 5h14v14H5z",
  play: "M6 4v16l14-8z",
  pause: "M8 5v14m8-14v14",
  prev: "M6 5v14M19 5 8 12l11 7z",
  next: "M18 5v14M5 5l11 7-11 7z",
};
export function glyph(id: string) {
  return (
    '<svg class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    glyphs[id] +
    '"/></svg>'
  );
}
