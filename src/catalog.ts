import { collection } from "./collection.ts";
export const slug = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export const catalog = Object.entries(collection).flatMap(
  ([category, entries]) =>
    entries.map(([title, rating, note]) => ({
      category,
      title,
      rating,
      note,
      id: slug(title),
    })),
);
