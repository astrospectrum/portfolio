import { paintings } from "./art/paintings";
import { catalog } from "./catalog";
import { photos } from "./photos";
import { scenes } from "./lab/scenes";
export const links = [
  [
    "Photography rooms",
    "/photography/rooms",
    "Enter a room, drag to turn, then select a photograph.",
  ],
  ["Night sky", "/#sky", "Tashkent · Telescope"],
  ["Particle playground", "/lab?particles=1", "Lab · Typography and gravity"],
  ["SardorOS", "/os", "Desktop · Games · Terminal"],
  ["Home", "/", "Index"],
  ["Photography", "/photography", "Gallery"],
  ["Photo map", "/map", "Renessans · Yusufxona · Tashkent"],
  ["About", "/#about", "Sardor"],
  ["Projects", "/projects", "AstroSpectrum"],
  ["Astro Meet", "/projects#astro-meet", "Project · Video calls"],
  ["Credentials", "/credentials", "Courses"],

  ["Art", "/art", "Five ways of seeing"],
  ...paintings.map((p) => [p.title, "/art#" + p.id, p.style]),
  ["The Lab", "/lab", "Experiments"],
  ["The Shelf", "/shelf", "Collection"],
  ["Shelf stats", "/shelf#stats", "Compare ratings"],
  ["Photo stories", "/photography#stories", "Notes"],
  ["Uses", "/uses", "Tools"],
  ["Guestbook", "/guestbook", "Sign"],
  ["Contact", "/contact", "vCard"],
  ["Résumé", "/Sardor-Sunatullayev.pdf", "Resume PDF"],
  ["Watchlist", "/shelf#watchlist", "Shelf"],
  ["Currently watching", "/shelf#watching", "Shelf"],
  ["The same tower twice", "/photography#tower", "Photography"],
  ["Favorites", "/shelf#favorites", "Shelf"],
  ["Masterpiece", "/shelf#masterpiece", "Shelf"],
  ...scenes.map(([name]) => [
    name,
    "/lab#" + name.toLowerCase().replaceAll(" ", "-"),
    "Lab",
  ]),
  ...photos.map((p, i) => [
    p.title,
    "/photography#" + i,
    "Photo · " + p.series,
  ]),
  ...catalog.map((t) => [
    t.title,
    "/shelf/" + t.id,
    [t.category, t.note].filter(Boolean).join(" · "),
  ]),
];
