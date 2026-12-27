export async function body(req, limit = 24000) {
  if (req.headers["content-type"]?.split(";")[0] !== "application/json") return;
  try {
    let value = req.body;
    if (value === undefined) {
      value = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        value += chunk;
        if (value.length > limit) return;
      }
    }
    if (typeof value !== "string") value = JSON.stringify(value);
    if (Buffer.byteLength(value) > limit) return;
    return JSON.parse(value);
  } catch {
    return;
  }
}
export function link(s) {
  if (!s) return "";
  try {
    const u = new URL(s);
    if (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      s.length <= 600
    )
      return u.href;
  } catch {}
}
export function content(data) {
  if (!data || typeof data !== "object") return;
  const { kind, id, value: v, image } = data;
  if (
    typeof id !== "string" ||
    !/^([a-z0-9-]{1,120})$/.test(id) ||
    !["photos", "journal", "now", "shelf"].includes(kind)
  )
    return;
  if (data.remove === true) return { kind, id, remove: true };
  if (!v || typeof v !== "object") return;
  const value = {};
  const fields = {
    now: { work: 1600, learning: 1600, building: 1600 },
    journal: { title: 120, text: 12000, date: 10 },
    photos: { title: 120, alt: 300, note: 1000, series: 64 },
    shelf: {
      title: 120,
      category: 32,
      status: 12,
      review: 1000,
      character: 120,
      quote: 400,
      poster: 600,
    },
  };
  for (const [key, limit] of Object.entries(fields[kind])) {
    const field = v[key] ?? "";
    if (typeof field !== "string" || field.length > limit) return;
    value[key] = field.trim();
  }
  if (kind !== "now" && !value.title) return;
  if (
    kind === "now" &&
    (id !== "current" || !value.work || !value.learning || !value.building)
  )
    return;
  if (
    kind === "journal" &&
    (!value.text ||
      !/^\d{4}-\d\d-\d\d$/.test(value.date) ||
      isNaN(Date.parse(value.date)))
  )
    return;
  if (kind === "photos" && (!value.alt || !value.series)) return;
  if (
    image &&
    (kind !== "photos" ||
      typeof image !== "string" ||
      !/^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+=*$/.test(image))
  )
    return;
  if (kind === "shelf") {
    if (
      !["Movies & TV", "Cartoons", "Games", "Anime"].includes(value.category) ||
      !["", "watchlist", "watching"].includes(value.status) ||
      link(value.poster) === undefined
    )
      return;
    if (
      v.rating != null &&
      (!Number.isFinite(v.rating) || v.rating < 0 || v.rating > 10)
    )
      return;
    if (
      v.rank != null &&
      (!Number.isInteger(v.rank) ||
        v.rank < 1 ||
        v.rank > 10 ||
        v.rating !== 10)
    )
      return;
    if (
      v.year != null &&
      (!Number.isInteger(v.year) || v.year < 1900 || v.year > 2100)
    )
      return;
    Object.assign(value, {
      favorite: v.favorite === true,
      rating: v.rating ?? null,
      rank: v.rank ?? null,
      year: v.year ?? null,
    });
  }
  return { kind, id, value, image: image || null };
}
