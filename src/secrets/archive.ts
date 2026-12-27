// Order is shared by keyboard matching, search and the terminal archive.
export const homeKeys = [
  "cinema",
  "midnight",
  "goldenhour",
  "35mm",
  "gravity",
  "orbit",
  "b",
  "blackhole",
  "rewind",
  "eclipse",
];
export const scenes = [
  "blackhole",
  "rewind",
  "eclipse",
  "rain",
  "polaroid",
  "404",
];
export const secrets: Record<string, [string, string]> = {
  blackhole: ["Event horizon", "Where even light cannot escape"],
  rewind: ["Reverse the opening", "The button next to play on a VHS deck"],
  polaroid: ["Scatter instant prints", "A camera that prints straight away"],
  rain: ["Rain on glass", "A hundred drops on a window"],
  eclipse: ["Total solar eclipse", "When the moon hides the sun"],
  "404": ["Signal lost", "The number of a missing page"],
  cinema: ["Fullscreen landscape", "A dark room with a big screen"],
  midnight: ["Night lighting", "The clock strikes twelve"],
  goldenhour: ["Sunset lighting", "A photographer’s favorite hour"],
  "35mm": ["Toggle film look", "The classic film gauge"],
  gravity: ["Drop the controls", "What pulled Newton’s apple down?"],
  orbit: ["Solar system", "The path a planet follows"],
  b: ["Behind the scenes", "The first letter of backstage"],
  ryuk: ["Falling apple", "An apple-loving shinigami"],
  matrix: ["Digital rain", "Follow the white rabbit"],
  sardor: ["Personal message", "My first name"],
  wuwa: ["Resonance", "Wuthering Waves in four letters"],
  light: ["Replay the intro", "Between Code & …"],
  sudo: ["Open this terminal", "Run as superuser"],
  nine: ["Lab experiment 09", "Try the Konami Code"],
};
export const names = [
  ...Object.keys(secrets).filter((id) => id !== "404"),
  "404",
];
export const found = new Set<string>();
function restore() {
  try {
    for (const id of (localStorage.getItem("day-discoveries") || "").split(","))
      if (names.includes(id)) found.add(id);
    if (localStorage.getItem("lab-nine") === "1") found.add("nine");
  } catch {}
}
restore();
window.addEventListener("storage", restore);
export function discover(id: string) {
  if (!names.includes(id)) return;
  restore();
  found.add(id);
  try {
    localStorage.setItem("day-discoveries", [...found].join(","));
  } catch {}
}
export const effect = { bend: 0, rewind: 0 };
export type Launch = (name: string) => void;
export type Sound = () => AudioContext | undefined;
