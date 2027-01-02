import "@fontsource-variable/inter/index.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./daybook.css";
import {
  today,
  empty,
  defaults,
  kinds,
  missing,
  dateOK,
} from "../scripts/diary.js";
const $ = (s) => document.querySelector(s),
  app = $("#app"),
  dialog = $("dialog"),
  form = $("form");
const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const shift = (d, n) =>
  new Date(Date.parse(d) + 86400000 * n).toISOString().slice(0, 10);
const fmt = (d, options) =>
  new Date(d).toLocaleDateString("en-GB", { timeZone: "UTC", ...options });
const now = () =>
  new Date().toLocaleTimeString("en-GB", {
    timeZone: "Asia/Tashkent",
    hour: "2-digit",
    minute: "2-digit",
  });
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const duration = (e) =>
  e.start && e.end ? (minutes(e.end) - minutes(e.start) + 1440) % 1440 : 0;
const hours = (n) =>
  n == null ? "—" : Math.floor(n / 60) + "h " + (n % 60) + "m";
const pad = (n) => String(n).padStart(2, "0");
const checked = (d, h) =>
  d.done.includes(h) ||
  (h === "Gym" && d.entries.some((e) => e.kind === "Workout"));
const planned = (e) => ["Plan", "Goal"].includes(e.kind) && !e.complete;
const timed = (e) => !planned(e) && e.kind !== "Dream" && duration(e) > 0;
// Overlapping activities count once. Overnight sessions belong to their start date.
function sum(d) {
  let end = 0,
    total = 0;
  for (const e of d.entries
    .filter(timed)
    .sort((a, b) => minutes(a.start) - minutes(b.start))) {
    const start = minutes(e.start),
      finish = start + duration(e);
    total += Math.max(0, finish - Math.max(start, end));
    end = Math.max(end, finish);
  }
  return total;
}
const btn = (a, t, c = "", extra = "") =>
  '<button type="button" class="' +
  c +
  '" data-act="' +
  a +
  '" ' +
  extra +
  ">" +
  t +
  "</button>";
const pageNames = ["Day", "Dreams", "Archive", "Trends"];
let date = today(),
  page = "Day",
  rows = {},
  mail = false,
  saveAction,
  busy = false,
  loading = false,
  timeout,
  query = "",
  filter = "All";
const data = (k) => rows[k]?.data ?? (k === "settings" ? defaults : empty());
const days = () => Array.from({ length: 31 }, (_, i) => shift(date, -i));
const brand = '<span class="brand"><b>✳</b> Daybook</span>';
const landscape =
  '<div class="scene" aria-hidden="true"><i></i><div></div><div></div><div></div></div>';
function toast(t) {
  $("#toast").textContent = t;
  clearTimeout(timeout);
  timeout = setTimeout(() => ($("#toast").textContent = ""), 4000);
}
function gate(configured = true) {
  rows = {};
  query = "";
  dialog.close();
  $("#fields").replaceChildren();
  app.innerHTML =
    '<section class="gate">' +
    landscape +
    "<article>" +
    brand +
    "<small>01 / PRIVATE JOURNAL</small><h1>A place to<br>remember <em>today.</em></h1><p>Time, thoughts and the things you dream.</p>" +
    (configured
      ? '<a class="primary" href="/api/admin?login=1&next=diary">Continue with Google ↗</a>'
      : "<p>Google sign-in and the database need to be configured on this server.</p>") +
    "</article></section>";
}
async function load(next = date) {
  if (
    loading ||
    busy ||
    !dateOK(next) ||
    next < "1900-02-01" ||
    next > "9999-12-31"
  )
    return;
  loading = true;
  app.inert = true;
  try {
    const r = await fetch(
      "/api/diary?from=" + shift(next, -30) + "&to=" + next,
      { cache: "no-store" },
    );
    if (r.status === 401) return gate((await r.json()).configured);
    if (!r.ok) throw Error();
    const result = await r.json();
    rows = Object.fromEntries(result.rows.map((x) => [x.key, x]));
    mail = result.mail;
    date = next;
    render();
  } catch {
    app.innerHTML =
      '<section class="gate"><article>Could not open your journal. ' +
      btn("retry", "Try again") +
      "</article></section>";
  } finally {
    app.inert = false;
    loading = false;
  }
}
async function save(d, key = date) {
  if (busy) return;
  busy = true;
  form.inert = app.inert = true;
  try {
    const r = await fetch("/api/diary", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Portfolio-Action": "diary",
      },
      body: JSON.stringify({
        key,
        revision: rows[key]?.revision ?? 0,
        data: d,
      }),
    });
    if (!r.ok)
      throw Error(
        {
          409: "This page changed elsewhere. Copy your edits and reload before saving.",
          401: "Session expired. Copy your edits before signing in again.",
          400: "Check the values or shorten this entry. The day may be full.",
        }[r.status] || "Save failed. Try again.",
      );
    rows[key] = { data: d, revision: (await r.json()).revision };
    dialog.close();
    render();
    toast("Saved");
  } finally {
    busy = false;
    form.inert = app.inert = false;
  }
}
function render() {
  const d = data(date),
    dream = page === "Dreams",
    isDay = page === "Day";
  app.innerHTML =
    "<header>" +
    brand +
    "<nav>" +
    pageNames
      .map((x) => btn("page:" + x, x, page === x ? "active" : ""))
      .join("") +
    "</nav>" +
    btn("settings", "Preferences", "prefs") +
    "</header>" +
    '<section class="hero ' +
    (dream ? "night" : "") +
    '">' +
    landscape +
    "<article><small>" +
    (isDay
      ? fmt(date, { weekday: "long" }) + " / " + date.slice(0, 4)
      : "31 DAYS THROUGH " +
        fmt(date, { day: "numeric", month: "short", year: "numeric" })) +
    "</small><h1>" +
    (isDay
      ? fmt(date, { day: "numeric", month: "long" })
      : dream
        ? "Dream <em>journal</em>"
        : page === "Archive"
          ? "Collected <em>days</em>"
          : "Your <em>rhythm</em>") +
    '</h1><div class="controls">' +
    btn("prev", "←", "", 'aria-label="Previous period"') +
    '<label>Choose date<input aria-label="Choose date" id="date" type="date" min="1900-02-01" value="' +
    date +
    '"></label>' +
    btn("next", "→", "", 'aria-label="Next period"') +
    btn("today", "Today") +
    "</div></article></section>" +
    (isDay
      ? dayView(d)
      : page === "Trends"
        ? trends()
        : '<section class="panel"><div class="row"><h2>' +
          (dream ? "After waking" : "Entries") +
          "</h2>" +
          btn(
            "new:" + (dream ? "Dream" : "Memory"),
            dream ? "+ Dream" : "+ Entry",
            "primary",
          ) +
          '</div><div class="row"><input type="search" placeholder="Search these 31 days…" aria-label="Search entries" id="search" value="' +
          esc(query) +
          '">' +
          (dream
            ? ""
            : select("filter", ["All", ...kinds, "Reflection"], filter)) +
          '</div><div id="results">' +
          archive() +
          "</div></section>") +
    '<div class="end"><small>DAYBOOK / TASHKENT</small>' +
    btn("export", "Export 31 days") +
    btn("refresh", "Refresh") +
    btn("logout", "Sign out") +
    "</div>";
}
function dayView(d) {
  const prefs = data("settings"),
    gaps = missing(date, d, prefs);
  const entries = d.entries
    .map((e, i) => ({ ...e, i }))
    .sort((a, b) => (a.start || "99").localeCompare(b.start || "99"));
  const band = entries
    .filter(timed)
    .map(
      (e) =>
        '<i style="left:' +
        minutes(e.start) / 14.4 +
        "%;width:" +
        Math.min(1440 - minutes(e.start), duration(e)) / 14.4 +
        '%" title="' +
        esc(e.title) +
        '"></i>',
    )
    .join("");
  return (
    '<div class="strip">' +
    Array.from({ length: 7 }, (_, i) => shift(date, i - 3))
      .map((k) =>
        btn(
          "date:" + k,
          fmt(k, { weekday: "short" }) +
            " <strong>" +
            k.slice(-2) +
            "</strong>",
          k === date ? "active" : "",
        ),
      )
      .join("") +
    "</div>" +
    '<div class="grid"><div><section class="panel"><div class="row"><h2>Timeline</h2>' +
    btn("new:Activity", "＋ Add entry", "primary") +
    '</div><div class="row"><small>TIME LOGGED</small><strong>' +
    hours(sum(d)) +
    '</strong></div><div class="band">' +
    band +
    '</div><div class="row ticks">00 <span>06</span><span>12</span><span>18</span>24</div><div class="chips">' +
    btn("batch", "Paste schedule") +
    ["Plan", "Workout", "Learning", "Dream", "Goal"]
      .map((k) => btn("new:" + k, "+ " + k))
      .join("") +
    "</div>" +
    (entries
      .map(
        (e) =>
          '<div class="event">' +
          (["Plan", "Goal"].includes(e.kind)
            ? btn(
                "check:" + e.i,
                e.complete ? "✓" : "○",
                "check",
                'aria-label="Toggle completion"',
              )
            : "") +
          btn(
            "edit:" + e.i,
            "<span>" +
              esc(e.start || "—") +
              "<small>" +
              esc(e.end) +
              "</small></span><span><small>" +
              esc([e.kind, e.category].filter(Boolean).join(" / ")) +
              "</small><strong>" +
              esc(e.title) +
              '</strong><span class="excerpt">' +
              esc(e.text) +
              "</span></span><small>" +
              (duration(e) ? hours(duration(e)) : "") +
              " ↗</small>",
            "item" + (e.complete ? " completed" : ""),
          ) +
          "</div>",
      )
      .join("") ||
      '<p class="empty">What took up your time today?<br>Add a time range or start an untimed note.</p>') +
    "</section>" +
    '<section class="panel"><div class="row"><h2>Reflection</h2>' +
    btn("reflect", d.note ? "Edit" : "Write ↗") +
    "</div><small>" +
    esc(d.mood || "ONE MOMENT TO KEEP") +
    '</small><p class="prose">' +
    esc(d.note || "What would you like to remember about this day?") +
    "</p>" +
    (d.next
      ? '<small>TOMORROW</small><p class="prose">' + esc(d.next) + "</p>"
      : "") +
    "</section></div>" +
    '<aside><section class="panel"><div class="row"><h2>Daily log</h2>' +
    btn("metrics", "Edit ↗") +
    "</div>" +
    ["sleep", "screen"]
      .map((k) =>
        btn(
          "metrics",
          "<span>" +
            (k === "sleep" ? "Sleep" : "Screen time") +
            "</span><strong>" +
            hours(d[k]) +
            "</strong>",
          "stat",
        ),
      )
      .join("") +
    d.apps
      .map(
        (x) =>
          '<div class="row app">' +
          esc(x.name) +
          "<span>" +
          hours(x.minutes) +
          "</span></div>",
      )
      .join("") +
    '</section><section class="panel"><div class="row"><h2>Rituals</h2>' +
    btn("settings", "Edit") +
    "</div>" +
    prefs.habits
      .map((h, i) =>
        btn(
          "habit:" + i,
          "<span>" + esc(h) + "</span>" + (checked(d, h) ? "●" : "○"),
          "stat" + (checked(d, h) ? " done" : ""),
          'aria-pressed="' + checked(d, h) + '"',
        ),
      )
      .join("") +
    '</section><section class="panel soft"><small>STILL OPEN</small><p>' +
    esc(gaps.join(" · ") || "All check-ins complete.") +
    "</p>" +
    btn("new:Memory", "+ Save a memory") +
    "</section></aside></div>"
  );
}
function archive() {
  const found = [];
  for (const k of days()) {
    const d = data(k);
    const entries = d.entries.map((e, i) => ({ ...e, i }));
    if (d.note || d.next || d.mood)
      entries.push({
        kind: "Reflection",
        title: d.mood || "Reflection",
        text: [d.note, d.next].join(" "),
        i: "note",
      });
    for (const e of entries) {
      if (
        page === "Dreams"
          ? e.kind !== "Dream"
          : filter !== "All" && filter !== e.kind
      )
        continue;
      if (
        ![e.title, e.text, e.category, k]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase())
      )
        continue;
      found.push(
        btn(
          "open:" + k + ":" + e.i,
          "<small>" +
            esc(k + " / " + e.kind) +
            "</small><h3>" +
            esc(e.title) +
            '</h3><span class="excerpt">' +
            esc(e.text) +
            "</span>",
          "result",
        ),
      );
    }
  }
  return (
    found.join("") ||
    '<p class="empty">No matching entries in these 31 days.</p>'
  );
}
function trends() {
  const list = days()
      .reverse()
      .map((k) => data(k)),
    all = list.flatMap((x) => x.entries),
    cats = new Map();
  for (const e of all.filter(timed)) {
    const k = e.category || e.kind;
    cats.set(k, (cats.get(k) || 0) + duration(e));
  }
  return (
    '<div class="grid"><div>' +
    ["sleep", "screen", "logged"]
      .map((k, i) => {
        const a = list.map((d) =>
            k === "logged" ? (d.entries.some(timed) ? sum(d) : null) : d[k],
          ),
          values = a.filter((x) => x != null),
          max = Math.max(1, ...values);
        return (
          '<section class="panel"><div class="row"><h2>' +
          ["Sleep", "Screen time", "Time logged"][i] +
          "</h2><strong>" +
          (values.length
            ? hours(
                Math.round(values.reduce((s, v) => s + v, 0) / values.length),
              )
            : "—") +
          "</strong></div><small>AVERAGE / " +
          values.length +
          ' DAYS RECORDED</small><div class="chart">' +
          a
            .map((v, j) =>
              btn(
                "date:" + shift(date, j - 30),
                "",
                "",
                'title="' +
                  shift(date, j - 30) +
                  " · " +
                  hours(v) +
                  '" aria-label="' +
                  shift(date, j - 30) +
                  " " +
                  hours(v) +
                  '" style="height:' +
                  (v === null ? 2 : Math.max(5, (v / max) * 100)) +
                  '%"',
              ),
            )
            .join("") +
          "</div></section>"
        );
      })
      .join("") +
    '</div><aside><section class="panel"><h2>By category</h2>' +
    ([...cats]
      .sort((a, b) => b[1] - a[1])
      .map(
        ([k, v]) =>
          '<div class="stat">' +
          esc(k) +
          "<strong>" +
          hours(v) +
          "</strong></div>",
      )
      .join("") || "<p>Add timed entries for a breakdown.</p>") +
    '</section><section class="panel"><h2>Rituals</h2>' +
    data("settings")
      .habits.map(
        (h) =>
          '<div class="stat">' +
          esc(h) +
          "<strong>" +
          list.filter((d) => checked(d, h)).length +
          " days</strong></div>",
      )
      .join("") +
    "</section></aside></div>"
  );
}
function select(name, options, value) {
  return (
    '<select aria-label="' +
    name +
    '" name="' +
    name +
    '">' +
    options
      .map(
        (t) =>
          "<option " +
          (t === value ? "selected" : "") +
          ">" +
          esc(t) +
          "</option>",
      )
      .join("") +
    "</select>"
  );
}
const field = (label, name, value = "", opts = "") =>
  "<label>" +
  label +
  '<input name="' +
  name +
  '" value="' +
  esc(value) +
  '" ' +
  opts +
  "></label>";
const area = (label, name, value = "", opts = "") =>
  "<label>" +
  label +
  '<textarea name="' +
  name +
  '" ' +
  opts +
  ">" +
  esc(value) +
  "</textarea></label>";
const checkbox = (label, name, on) =>
  '<label class="tick"><input type="checkbox" name="' +
  name +
  '" ' +
  (on ? "checked" : "") +
  ">" +
  esc(label) +
  "</label>";
const snapshot = () => JSON.stringify([...new FormData(form)]);
let initial;
const dirty = () => dialog.open && initial !== snapshot();
const canClose = () =>
  !busy && (!dirty() || confirm("Discard unsaved changes?"));
dialog.oncancel = (e) => {
  if (!canClose()) e.preventDefault();
};
window.addEventListener("beforeunload", (e) => {
  if (dirty()) {
    e.preventDefault();
    e.returnValue = true;
  }
});
function modal(title, html, fn, day = date) {
  $("#fields").innerHTML =
    "<small>" + day + " / DAYBOOK</small><h2>" + title + "</h2>" + html;
  initial = snapshot();
  $("#error").textContent = "";
  saveAction = fn;
  dialog.showModal();
  dialog.scrollTop = 0;
}
function editor(kind, i, k = date) {
  const d = structuredClone(data(k));
  const e = d.entries[i] || {
    kind,
    title: "",
    start:
      k === today() && ["Activity", "Workout", "Learning"].includes(kind)
        ? now()
        : "",
    end: "",
    text: "",
    category: "",
    complete: false,
  };
  const dream = e.kind === "Dream";
  modal(
    dream ? "Dream journal" : i == null ? "New entry" : "Edit entry",
    select("kind", kinds, e.kind) +
      field(
        "Title",
        "title",
        e.title,
        'required maxlength="200" autofocus placeholder="' +
          (dream ? "A detail that stayed with me" : "What happened?") +
          '"',
      ) +
      '<div class="row">' +
      field(dream ? "Woke at" : "Start", "start", e.start, 'type="time"') +
      field("End", "end", e.end, 'type="time"') +
      '</div><div class="row"><small id="duration"></small>' +
      btn("finish", "End now") +
      "</div>" +
      field(
        dream ? "Feeling or theme" : "Category",
        "category",
        e.category,
        'maxlength="60" list="tags"',
      ) +
      '<datalist id="tags">' +
      [
        "UNICON-SOFT",
        "School",
        "Gym",
        "Commute",
        "Coding",
        "Family",
        "Photography",
        "Reading",
      ]
        .map((v) => "<option>" + v + "</option>")
        .join("") +
      "</datalist>" +
      area(
        dream ? "What do you remember?" : "Notes",
        "text",
        e.text,
        'rows="6" maxlength="40000" placeholder="' +
          (dream
            ? "Where were you? Who was there? How did it feel?"
            : "Details, sets and reps, lessons, or thoughts…") +
          '"',
      ) +
      '<div id="complete">' +
      checkbox("Completed", "complete", e.complete) +
      "</div>" +
      (i == null ? "" : btn("delete", "Delete entry", "delete")),
    async (f) => {
      const item = {
        ...Object.fromEntries(f),
        complete: ["Plan", "Goal"].includes(f.get("kind")) && f.has("complete"),
      };
      item.title = item.title.trim();
      if (!item.title) throw Error("Give your entry a title.");
      if (item.end && !item.start)
        throw Error("Add a start time or clear the end time.");
      const copy = structuredClone(d);
      if (i == null) copy.entries.push(item);
      else copy.entries[i] = item;
      await save(copy, k);
    },
    k,
  );
  if (i != null)
    $('[data-act="delete"]').onclick = async () => {
      if (confirm("Delete this entry?")) {
        const copy = structuredClone(data(k));
        copy.entries.splice(i, 1);
        try {
          await save(copy, k);
        } catch (err) {
          $("#error").textContent = err.message;
        }
      }
    };
  updateTime();
}
function updateTime() {
  const f = Object.fromEntries(new FormData(form));
  $("#duration").textContent = duration(f)
    ? hours(duration(f)) + (f.end < f.start ? " · overnight" : "")
    : "Optional time";
  $("#complete").hidden = !["Goal", "Plan"].includes(f.kind);
}
function parseTime(s) {
  if (!s.trim()) return null;
  const m = s
    .trim()
    .match(
      /^(?:(\d{1,2})\s*(?:h(?:ours?)?|:)\s*(\d{1,2})?\s*(?:m(?:in(?:ute)?s?)?)?|(\d{1,4})\s*(?:m(?:in(?:ute)?s?)?)?)$/i,
    );
  if (!m || +m[2] >= 60) throw Error("Use 8h 33m, 8:33 or minutes.");
  const n = m[3] ? +m[3] : Number(m[1]) * 60 + Number(m[2] || 0);
  if (n > 1440) throw Error("A daily total cannot exceed 24 hours.");
  return n;
}
function metrics(d) {
  modal(
    "Daily log",
    field(
      "Sleep · time asleep",
      "sleep",
      d.sleep == null ? "" : hours(d.sleep),
      'placeholder="7h 17m"',
    ) +
      field(
        "Total screen time",
        "screen",
        d.screen == null ? "" : hours(d.screen),
        'placeholder="8:33"',
      ) +
      area(
        "Paste app times · one per line",
        "apps",
        d.apps.map((a) => a.name + " " + hours(a.minutes)).join("\n"),
        'rows="6" placeholder="Instagram 2h 15m&#10;YouTube 1:05&#10;Telegram 35m"',
      ) +
      "<p>Leave the total blank to sum the list. For a partial list, enter the full StayFree total above.</p>",
    (f) => {
      const apps = f
        .get("apps")
        .split("\n")
        .filter((x) => x.trim())
        .map((x) => {
          const match = x.trim().match(/^(.+?)[\s:,–-]+(\d.*)$/);
          if (!match) throw Error("Check this line: " + x);
          return { name: match[1], minutes: parseTime(match[2]) };
        });
      const total = apps.reduce((n, a) => n + a.minutes, 0),
        screen = parseTime(f.get("screen")) ?? (apps.length ? total : null);
      if (total > 1440 || total > screen)
        throw Error("App times exceed the daily total.");
      return save({ ...d, screen, apps, sleep: parseTime(f.get("sleep")) });
    },
  );
}
function reflect(k = date) {
  const d = data(k);
  modal(
    "Reflection",
    field("How do you feel?", "mood", d.mood, 'maxlength="40"') +
      area(
        "What do you want to remember?",
        "note",
        d.note,
        'rows="9" maxlength="40000"',
      ) +
      area(
        "One thing for tomorrow",
        "next",
        d.next,
        'rows="3" maxlength="4000"',
      ),
    (f) => save({ ...d, ...Object.fromEntries(f) }, k),
    k,
  );
}
function settings() {
  const s = data("settings");
  modal(
    "Preferences",
    area("Rituals · one per line", "habits", s.habits.join("\n"), 'rows="4"') +
      '<p>Gym days · Tashkent time</p><div class="chips">' +
      ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
        .map((v, i) => checkbox(v, "day" + i, s.gym.includes(i)))
        .join("") +
      "</div><hr>" +
      checkbox("Email me about missing check-ins", "email", s.email) +
      "<p>" +
      (mail
        ? "Scheduled around 21:00. Only missing categories are sent."
        : "Email delivery is offline until the server is configured.") +
      "</p>" +
      defaults.checks
        .map((x) => checkbox(x, x, s.checks.includes(x)))
        .join("") +
      "<p>Gym check-ins apply on the selected days. Plans include incomplete goals on that date.</p>",
    (f) =>
      save(
        {
          habits: [
            ...new Set(
              f
                .get("habits")
                .split("\n")
                .map((x) => x.trim())
                .filter(Boolean),
            ),
          ],
          email: f.has("email"),
          gym: [0, 1, 2, 3, 4, 5, 6].filter((i) => f.has("day" + i)),
          checks: defaults.checks.filter((x) => f.has(x)),
        },
        "settings",
      ),
  );
}
function report(err) {
  if (dialog.open) $("#error").textContent = err.message;
  else toast(err.message);
}
form.onsubmit = async (e) => {
  e.preventDefault();
  if (!busy)
    try {
      await saveAction(new FormData(form));
    } catch (err) {
      report(err);
    }
};
form.oninput = () => {
  if ($("#duration")) updateTime();
};
app.oninput = (e) => {
  if (e.target.id === "search") {
    query = e.target.value;
    $("#results").innerHTML = archive();
  }
};
app.onchange = (e) => {
  if (e.target.id === "date") load(e.target.value);
  if (e.target.name === "filter") {
    filter = e.target.value;
    $("#results").innerHTML = archive();
  }
};
document.addEventListener("click", async (event) => {
  const b = event.target.closest("[data-act]");
  if (!b || busy || loading) return;
  const [a, v, i] = b.dataset.act.split(":"),
    d = structuredClone(data(date));
  try {
    switch (a) {
      case "page":
        page = v;
        query = "";
        filter = "All";
        render();
        window.scrollTo(0, 0);
        break;
      case "prev":
      case "next":
        await load(
          shift(date, (a === "prev" ? -1 : 1) * (page === "Day" ? 1 : 31)),
        );
        break;
      case "date":
        page = "Day";
        await load(v);
        break;
      case "today":
        page = "Day";
        await load(today());
        break;
      case "retry":
      case "refresh":
        await load();
        break;
      case "close":
        if (canClose()) dialog.close();
        break;
      case "settings":
        settings();
        break;
      case "metrics":
        metrics(d);
        break;
      case "batch":
        batch(d);
        break;
      case "routine":
        form.elements.namedItem("schedule").value =
          "08:00–13:10 School #Study\n13:10–14:30 Travel #Commute\n14:30–19:00 Internship #Work";
        break;
      case "export":
        exportDays();
        break;
      case "reflect":
        reflect();
        break;
      case "new":
        editor(v);
        break;
      case "edit":
        editor(null, +v);
        break;
      case "open":
        if (i === "note") reflect(v);
        else editor(null, +i, v);
        break;
      case "finish":
        form.elements.namedItem("end").value = now();
        updateTime();
        break;
      case "check":
        d.entries[v].complete = !d.entries[v].complete;
        await save(d);
        break;
      case "habit": {
        const h = data("settings").habits[v];
        if (h === "Gym" && d.entries.some((e) => e.kind === "Workout"))
          return toast("A workout is logged in the timeline.");
        d.done = d.done.includes(h)
          ? d.done.filter((x) => x !== h)
          : [...d.done, h];
        await save(d);
        break;
      }
      case "logout": {
        const r = await fetch("/api/admin?action=logout", {
          method: "POST",
          headers: { "X-Portfolio-Action": "moderate" },
        });
        if (!r.ok && r.status !== 401)
          throw Error("Could not sign out. Try again.");
        gate();
        break;
      }
    }
  } catch (err) {
    report(err);
  }
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
load();

function batch(d) {
  modal(
    "Add a schedule",
    select("kind", ["Activity", "Plan"], "Activity") +
      "<p>One time range per line. Choose Plan for things you still want to do. Add a category after #.</p>" +
      area(
        "Schedule",
        "schedule",
        "",
        'required rows="7" placeholder="08:00–13:10 School #Study&#10;13:10–14:30 Travel #Commute&#10;14:30–19:00 Internship #Work"',
      ) +
      btn("routine", "Use a school day") +
      "<p>Review the times before saving. Exact duplicates will be skipped.</p>",
    (f) => {
      const added = [];
      for (const line of f
        .get("schedule")
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean)) {
        const m = line.match(
          /^([01]?\d|2[0-3]):([0-5]\d)\s*[-–—]\s*([01]?\d|2[0-3]):([0-5]\d)\s+(.+?)(?:\s+#(.+))?$/,
        );
        if (!m) throw Error("Check the time and title on this line: " + line);
        const item = {
          kind: f.get("kind"),
          start: pad(m[1]) + ":" + m[2],
          end: pad(m[3]) + ":" + m[4],
          title: m[5],
          category: m[6] || "",
          text: "",
          complete: false,
        };
        if (!duration(item)) throw Error("Start and end times match: " + line);
        if (
          ![...d.entries, ...added].some(
            (e) =>
              e.start === item.start &&
              e.end === item.end &&
              e.title === item.title,
          )
        )
          added.push(item);
      }
      if (!added.length) throw Error("No new time ranges found.");
      return save({ ...d, entries: [...d.entries, ...added] });
    },
  );
}
function exportDays() {
  if (
    !confirm(
      "Download these 31 days as an unencrypted JSON file? Keep it somewhere private.",
    )
  )
    return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(rows, null, 2)], { type: "application/json" }),
  );
  a.download = "daybook-" + date + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
