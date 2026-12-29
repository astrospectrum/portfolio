import type { App } from "./icons";
import { photos } from "../photos.ts";

export const names: Record<App, string> = {
  files: "Files",
  games: "Games",
  projects: "Projects",
  photos: "Photos",
  readme: "Readme.txt",
  terminal: "Terminal",
  music: "Tape Deck",
  notes: "Notes",
  trash: "Trash",
  settings: "Settings",
  shelf: "The Shelf",
  help: "User guide",
};
export const apps = Object.keys(names) as App[];
export const projects = [
  {
    title: "AstroSpectrum",
    url: "https://astrospectrum.uz/",
    image: "photography",
    text: "A place to share photography, with camera metadata, locations and automated moderation by Sightengine.",
  },
  {
    title: "Astro Meet",
    url: "https://astro-meet.vercel.app/app",
    image: "astro-meet",
    text: "A video calling app for small groups. I worked on it at Unicon Soft.",
  },
  {
    title: "The Lab",
    url: "/lab",
    image: "lab",
    text: "Eight interactive studies in physics, sound and light.",
  },
  {
    title: "The Shelf",
    url: "/shelf",
    image: "shelf",
    text: "My personal catalog of films, games and animation.",
  },
  {
    title: "Five ways of seeing",
    url: "/art",
    image: "art",
    text: "Follow a traveler in red through five different paintings.",
  },
];
export const walls = [{ src: "/os/dusk.webp", title: "Pixel dusk" }, ...photos];
export const secrets = ["Northern lights", "Lost recording", "Stardust"];
export function read(key: string, fallback = "") {
  try {
    return localStorage.getItem("sardor-os:" + key) ?? fallback;
  } catch {
    return fallback;
  }
}
export function save(key: string, value: string) {
  try {
    localStorage.setItem("sardor-os:" + key, value);
    return true;
  } catch {
    return false;
  }
}
export const timeZone = "Asia/Tashkent";
export const readme =
  "I’m Sardor Sunatullayev, a software engineer and photographer from Tashkent, Uzbekistan. I’m an intern at Unicon Soft and I build AstroSpectrum. This is my little corner of the web. Take a look around.";
export type System = {
  open: (id: App, arg?: number) => void;
  close: (id: App) => void;
  toast: (message: string) => void;
  wallpaper: (index: number) => void;
  unlock: (id: number) => void;
  found: Set<number>;
};
