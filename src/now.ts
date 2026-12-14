import { slug } from "./catalog";
import { watching } from "./collection";
const strip = document.querySelector(".now-posters")!;
for (const title of watching) {
  const link = document.createElement("a");
  link.href = "/shelf#watching";
  const image = new Image();
  image.src = "/posters/" + slug(title) + ".webp";
  image.alt = "";
  link.append(image, title);
  strip.append(link);
}
