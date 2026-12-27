import { originals, type Row } from "./library";
import { collection } from "./collection";
import { slug } from "./catalog";
const root = document.querySelector<HTMLElement>("#studio")!,
  panel = document.querySelector<HTMLElement>("#panel")!,
  nav = document.querySelector<HTMLElement>("#sections")!,
  queue = document.querySelector<HTMLElement>("#queue")!;
const labels = {
  overview: "Overview",
  guestbook: "Guestbook",
  shelf: "Shelf",
  now: "About",
  journal: "Photo stories",
  photos: "Photography",
};
type Key = keyof typeof labels;
type Fields = Record<string, string | boolean | number | null>;
type Stats = { page: string; total: number; today: number };
let entries: Row<Fields>[] = [],
  stats: Stats[] = [],
  visits = 0,
  active: Key = "overview",
  count = 0,
  epoch = 0,
  expire = () => {},
  dirty = false;
const button = (text: string, click: () => void) => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  b.onclick = click;
  return b;
};
function el(tag: string, text = "") {
  const e = document.createElement(tag);
  e.textContent = text;
  return e;
}
export function resetStudio() {
  epoch++;
  dirty = false;
  root.hidden = true;
  panel.replaceChildren();
  nav.replaceChildren();
  entries = [];
  stats = [];
  active = "overview";
  document.title = "Studio · Sardor";
}
export function updateCount(n: number) {
  count = n;
  document.title = (n ? "(" + n + ") " : "") + "Studio · Sardor";
  const b = nav.children[1];
  if (b) b.textContent = "Guestbook · " + n;
  const pending = document.querySelector("#pending-total");
  if (pending) pending.textContent = n + " awaiting review";
}
export function studio(onExpire: () => void) {
  if (!root.hidden) return;
  root.hidden = false;
  expire = onExpire;
  for (const key of Object.keys(labels) as Key[])
    nav.append(
      button(labels[key], () => {
        if (!dirty || confirm("Discard unsaved edits?")) {
          dirty = false;
          active = key;
          void load();
        }
      }),
    );
  void load();
}
async function load() {
  const version = ++epoch;
  queue.hidden = active !== "guestbook";
  panel.replaceChildren();
  Array.from(nav.children).forEach((b, i) =>
    b.setAttribute("aria-pressed", String(Object.keys(labels)[i] === active)),
  );
  if (active === "guestbook") return;
  panel.textContent = "Loading…";
  try {
    const r = await fetch("/api/admin?dashboard=1", { cache: "no-store" });
    if (version !== epoch) return;
    if (r.status === 401) return expire();
    if (!r.ok) throw Error();
    const data = await r.json();
    if (version !== epoch) return;
    entries = data.entries;
    visits = data.stats.find((s: Stats) => s.page === "@visits")?.total || 0;
    stats = data.stats.filter((s: Stats) => s.page !== "@visits");
    draw();
  } catch {
    if (version === epoch)
      panel.replaceChildren(
        "Couldn’t load the studio. ",
        button("Retry", load),
      );
  }
}
function draw() {
  panel.replaceChildren(el("h1", labels[active]));
  if (active === "overview") {
    const totals = el("div");
    totals.className = "totals";
    const pending = button("", () => (nav.children[1] as HTMLElement).click());
    pending.id = "pending-total";
    const today = stats.reduce((n, s) => n + s.today, 0);
    totals.append(
      el("strong", today + (today === 1 ? " view today" : " views today")),
      el(
        "strong",
        stats.reduce((n, s) => n + s.total, 0) + " views in 30 days",
      ),
      el(
        "strong",
        visits + (visits === 1 ? " visit" : " visits") + " in 30 days",
      ),
      pending,
    );
    panel.append(
      totals,
      el("h2", "Most visited pages"),
      el(
        "small",
        "Last 30 days · Visits restart after 30 minutes of inactivity in a tab.",
      ),
    );
    updateCount(count);
    if (!stats.length)
      panel.append(el("p", "Visits will appear here as people browse."));
    for (const s of stats) {
      const line = el("div");
      line.className = "statline";
      const meter = document.createElement("meter");
      meter.max = stats[0].total;
      meter.value = s.total;
      meter.setAttribute("aria-label", s.page);
      line.append(el("span", s.page), meter, el("strong", String(s.total)));
      panel.append(line);
    }
    panel.append(button("Refresh", load));
    return;
  }
  if (active === "guestbook") return;
  const kind = active;
  const rows = entries.filter((r) => r.kind === kind);
  if (kind === "now") {
    const defaults = {work:"I’m interning at Unicon Soft.",learning:"I’m working on my English.",building:"I’m building AstroSpectrum."};
    edit("current", rows[0]?.value || defaults);
    return;
  }
  const index = new Map<string, Fields>();
  for (const item of rows) index.set(item.id, item.value);
  if (kind === "shelf")
    for (const [id, t] of originals)
      if (!index.has(id))
        index.set(id, { ...t, rating: t.rating ?? null, note: t.note || "" });
  const tools = el("div");
  tools.className = "studio-tools";
  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = "Search " + labels[kind].toLowerCase();
  search.setAttribute("aria-label", search.placeholder);
  const add = button(
    { shelf: "Add title", journal: "Write entry", photos: "Upload photo" }[
      kind
    ],
    () => edit("", {}),
  );
  add.className = "solid";
  tools.append(search, add);
  const list = el("div");
  panel.append(tools, list);
  function filter() {
    list.replaceChildren();
    for (const [id, v] of index) {
      if (!String(v.title).toLowerCase().includes(search.value.toLowerCase()))
        continue;
      const row = button("", () => edit(id, v));
      row.className = "studio-row";
      row.append(
        el("strong", String(v.title)),
        el(
          "small",
          kind === "shelf"
            ? [
                v.category,
                v.status,
                v.favorite ? "♥" : "",
                v.rating == null ? "" : v.rating + "/10",
              ]
                .filter(Boolean)
                .join(" · ")
            : String(v.date || v.series),
        ),
        el("span", "Edit ↗"),
      );
      list.append(row);
    }
    if (!list.childElementCount)
      list.append(
        el(
          "p",
          search.value
            ? "No matching entries."
            : "New publications will appear here.",
        ),
      );
  }
  search.oninput = filter;
  filter();
}
async function optimize(file: File) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 2560 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas
      .getContext("2d")!
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const q of [0.88, 0.76, 0.6, 0.46]) {
      const result = canvas.toDataURL("image/webp", q);
      if (result.startsWith("data:image/webp") && result.length < 2850000)
        return result;
    }
    throw Error();
  } finally {
    bitmap.close();
  }
}
function edit(id: string, v: Fields) {
  const kind = active;
  const saved = entries.some((row) => row.id === id && row.kind === kind);
  panel.replaceChildren(
    el("h1", id ? "Edit " + labels[kind] : "New " + labels[kind]),
  );
  const form = document.createElement("form");
  form.className = "editor";
  form.oninput = () => (dirty = true);
  const status = el("p");
  status.setAttribute("role", "status");
  function field(
    name: string,
    label: string,
    type: string | string[] = "text",
    required = false,
    max = 120,
  ) {
    const box = el("label", label);
    const input = Array.isArray(type)
      ? document.createElement("select")
      : type === "textarea"
        ? document.createElement("textarea")
        : document.createElement("input");
    if (input instanceof HTMLSelectElement && Array.isArray(type)) {
      for (const s of type)
        input.add(
          new Option(
            s === "watching"
              ? "Currently watching"
              : s === "watchlist"
                ? "Watchlist"
                : s || "Collection",
            s,
          ),
        );
    } else if (input instanceof HTMLInputElement) {
      input.type = String(type);
      if (type === "checkbox") input.checked = !!v[name];
      if (type === "file") input.accept = "image/jpeg,image/png,image/webp";
    }
    input.required = required;
    input.name = name;
    if (
      !(input instanceof HTMLSelectElement) &&
      !["number", "file", "checkbox", "date"].includes(String(type))
    )
      input.maxLength = max;
    if (type !== "file" && type !== "checkbox" && v[name] != null)
      input.value = String(v[name]);
    box.append(input);
    form.append(box);
    return input;
  }
  if (kind !== "now") field("title", "Title", "text", true);
  if (kind === "shelf") {
    field("category", "Category", Object.keys(collection));
    field("status", "List", ["", "watching", "watchlist"]);
    field("favorite", "Favorite", "checkbox");
    for (const [key, label, min, max, step] of [
      ["rating", "Rating out of 10", 0, 10, 0.1],
      ["year", "Year completed", 1900, 2100, 1],
      ["rank", "Top 10 position · 10/10 only", 1, 10, 1],
    ] as const) {
      const input = field(key, label, "number");
      Object.assign(input, { min, max, step });
    }
    field("poster", "Poster URL · HTTPS", "url", false, 600);
    field("character", "Favorite character");
    field("quote", "Favorite quote", "textarea", false, 400);
    field("review", "Personal note", "textarea", false, 1000);
  } else if (kind === "now") {
    for (const name of ["work", "learning", "building"])
      field(
        name,
        name[0].toUpperCase() + name.slice(1),
        "textarea",
        true,
        1600,
      );
  } else if (kind === "journal") {
    const date = field("date", "Publication date", "date", true);
    if (!id) date.value = new Date().toISOString().slice(0, 10);
    field("text", "Entry", "textarea", true, 12000);
  } else {
    field("series", "Series", "text", true, 64);
    field("alt", "Image description", "text", true, 300);
    field("note", "Photographer’s note", "textarea", false, 1000);
    const file = field(
      "file",
      "Photo · optimized to WebP, up to 2560 px",
      "file",
      !saved,
    ) as HTMLInputElement;
    const preview = new Image();
    preview.alt = "Upload preview";
    preview.hidden = !saved;
    if (saved)
      preview.src =
        "/api/content?image=" +
        id +
        "&v=" +
        encodeURIComponent(
          entries.find((r) => r.kind === kind && r.id === id)!.updated,
        );
    file.onchange = () => {
      if (file.files?.[0]) {
        preview.src = URL.createObjectURL(file.files[0]);
        preview.onload = () => URL.revokeObjectURL(preview.src);
        preview.hidden = false;
      }
    };
    form.append(preview);
  }
  const controls = el("div");
  controls.className = "studio-tools";
  const save = button("Publish changes", () => {});
  save.type = "submit";
  save.className = "solid";
  controls.append(
    save,
    button("Cancel", () => {
      dirty = false;
      draw();
    }),
  );
  if (saved)
    controls.append(
      button(
        kind === "now" || (kind === "shelf" && originals.has(id))
          ? "Restore original"
          : "Delete",
        () => {
          if (confirm("Remove this published change?")) void send(true);
        },
      ),
    );
  form.append(controls, status);
  panel.append(form);
  panel.scrollIntoView({ block: "start" });
  form.onsubmit = (e) => {
    e.preventDefault();
    void send(false);
  };
  async function send(remove: boolean) {
    const values = new FormData(form);
    const file = values.get("file");
    values.delete("file");
    const value: Fields = Object.fromEntries(
      [...values].map(([k, x]) => [k, String(x).trim()]),
    );
    if (kind === "shelf" && !remove) {
      value.favorite = values.has("favorite");
      for (const k of ["rating", "year", "rank"])
        value[k] = value[k] ? Number(value[k]) : null;
      if (value.rank && value.rating !== 10) {
        status.textContent = "Only 10/10 titles can be ranked.";
        return;
      }
      if (
        entries.some(
          (r) =>
            r.kind === "shelf" &&
            r.id !== id &&
            value.rank &&
            r.value.rank === value.rank,
        )
      ) {
        status.textContent = "This position is already taken.";
        return;
      }
      const key = slug(String(value.title));
      if (
        !key ||
        [
          ...originals.keys(),
          ...entries
            .filter((r) => r.kind === "shelf")
            .map((r) => slug(String(r.value.title))),
        ].some((k) => k === key && key !== id && key !== slug(String(v.title)))
      ) {
        status.textContent = "Choose a unique title with letters or numbers.";
        return;
      }
    }
    const version = epoch;
    form.inert = true;
    status.textContent = "Saving…";
    try {
      const image =
        file instanceof File && file.size ? await optimize(file) : null;
      if (version !== epoch) return;
      const res = await fetch("/api/admin?action=save", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Portfolio-Action": "moderate",
        },
        body: JSON.stringify({
          kind,
          id:
            id ||
            (kind === "shelf"
              ? slug(String(value.title))
              : crypto.randomUUID()),
          value,
          image,
          remove,
        }),
      });
      if (version !== epoch) return;
      if (res.status === 401) return expire();
      if (!res.ok) throw Error();
      dirty = false;
      await load();
      panel.prepend(el("p", remove ? "Change removed." : "Published."));
    } catch {
      status.textContent =
        "Couldn’t save. Check the fields and file size, then try again.";
    } finally {
      form.inert = false;
    }
  }
}
