import { paintings } from "./art/paintings";
import { catalog } from "./catalog";
import { photos } from "./photos";
import { scenes } from "./lab/scenes";
export const links = [
  ["Home", "/", "Index"],
  ["Photography", "/photography", "Gallery"],
  ["Photo map", "/map", "Renessans · Yusufxona · Tashkent"],
  ["About", "/#about", "Sardor"],
  ["Projects", "/projects", "AstroSpectrum"],
  ["Astro Meet", "/projects#astro-meet", "Project · Video calls"],
  ["Now", "/now", "Updates"],
  ["Credentials", "/credentials", "Courses"],
  ["SardorOS", "/os", "Desktop · Games · Terminal"],
  ["Art", "/art", "Five ways of seeing"],
  ...paintings.map((p) => [p.title, "/art#" + p.id, p.style]),
  ["The Lab", "/lab", "Experiments"],
  ["The Shelf", "/shelf", "Collection"],
  ["Shelf stats", "/stats", "Compare ratings"],
  ["Journal", "/journal", "Notes"],
  ["Uses", "/uses", "Tools"],
  ["Archive", "/archive", "Versions"],
  ["Guestbook", "/guestbook", "Sign"],
  ["Contact", "/contact", "vCard"],
  ["Résumé", "/Sardor-Sunatullayev.pdf", "Resume PDF"],
  ["Watchlist", "/shelf#watchlist", "Shelf"],
  ["Currently watching", "/shelf#watching", "Shelf"],
  ["The same tower twice", "/journal#tower", "Journal"],
  ["Where the menu starts", "/journal#scroll", "Journal"],
  ["Saving a ten", "/journal#ratings", "Journal"],
  ["Favorites", "/shelf#favorites", "Shelf"],
  ["Masterpiece", "/shelf#masterpiece", "Shelf"],
  ...scenes.map(([name]) => [
    name,
    "/lab#" + name.toLowerCase().replaceAll(" ", "-"),
    "Lab",
  ]),
  ...photos.map((p, i) => [p.title, "/photography#" + i, "Photo · " + p.series]),
  ...catalog.map((t) => [
    t.title,
    "/shelf/" + t.id,
    [t.category, t.note].filter(Boolean).join(" · "),
  ]),
];
