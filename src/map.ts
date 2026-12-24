import { campPhotos as photos } from "./photos";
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
function show(i: number) {
  const photo = photos[i];
  image.src = original.href = photo.src;
  image.alt = photo.alt;
  caption.textContent = photo.title + " · " + photo.note;
  buttons.forEach((b, n) => b.setAttribute("aria-pressed", String(i === n)));
}
const initial = Number(location.hash.slice(1));
show(photos[initial] ? initial : 0);
