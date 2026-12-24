import { photos } from "./photos";
const gallery = document.querySelector(".map-images")!;
const original = document.querySelector<HTMLAnchorElement>("#original")!;
const image = original.querySelector("img")!;
const caption = document.querySelector("#map-caption")!;
const buttons = photos.map((photo, i) => {
  const b = document.createElement("button");
  const thumb = new Image();
  thumb.src = photo.src.replace("/lens/", "/thumbs/");
  thumb.alt = photo.title;
  b.append(thumb);
  b.onclick = () => {
    history.replaceState(null, "", "#" + i);
    show(i);
  };
  gallery.append(b);
  return b;
});
const map = document.querySelector<HTMLIFrameElement>(".location iframe")!;
const source = document.querySelector<HTMLAnchorElement>("#map-source")!;
function show(i: number) {
  const photo = photos[i];
  const [lat, lon] = photo.pin;
  const box = photo.randomized
    ? [69.245, 41.286, 69.313, 41.336]
    : [69.973, 41.574, 70.116, 41.656];
  document.querySelector("#place")!.textContent = photo.randomized
    ? "Tashkent"
    : "Renessans oromgohi";
  document.querySelector("#place-note")!.textContent = photo.randomized
    ? "Randomized pin near the city center. The exact shooting location is private."
    : "Yusufxona, Uzbekistan · Approximate camp location";
  const url =
    "https://www.openstreetmap.org/export/embed.html?" +
    new URLSearchParams({
      bbox: box.join(","),
      layer: "mapnik",
      marker: photo.pin.join(","),
    });
  map.title = photo.location + " · Approximate photo location";
  if (map.src !== url) map.src = url;
  source.href =
    "https://www.openstreetmap.org/?mlat=" +
    lat +
    "&mlon=" +
    lon +
    "#map=14/" +
    lat +
    "/" +
    lon;
  image.src = original.href = photo.src;
  image.alt = photo.alt;
  caption.textContent = photo.title + " · " + photo.note;
  buttons.forEach((b, n) => b.setAttribute("aria-pressed", String(i === n)));
}
function fromHash() {
  const initial = Number(location.hash.slice(1));
  show(photos[initial] ? initial : 0);
}
window.addEventListener("hashchange", fromHash);
fromHash();
