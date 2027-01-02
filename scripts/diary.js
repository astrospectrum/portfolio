export const defaults = {
  email: true,
  habits: ["Gym", "Read", "Practice NestJS"],
  checks: ["Reflection", "Screen time", "Sleep", "Plans"],
  gym: [1, 3, 5],
};
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tashkent" }).format(
    new Date(),
  );
export const empty = () => ({
  entries: [],
  done: [],
  apps: [],
  screen: null,
  sleep: null,
  mood: "",
  note: "",
  next: "",
});
export const kinds = [
  "Activity",
  "Plan",
  "Dream",
  "Memory",
  "Workout",
  "Learning",
  "Goal",
];
export const dateOK = (d) =>
  typeof d === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().startsWith(d);
const str = (x, n = 200) => typeof x === "string" && x.length <= n;
const list = (x, f, n = 100) => Array.isArray(x) && x.length <= n && x.every(f);
const minute = (x) => Number.isInteger(x) && x >= 0 && x <= 1440;
export function valid(key, d) {
  if (!d) return false;
  if (key === "settings")
    return (
      typeof d.email === "boolean" &&
      list(d.habits, (x) => str(x, 60), 30) &&
      list(d.gym, (x) => Number.isInteger(x) && x >= 0 && x <= 6) &&
      list(d.checks, (x) => defaults.checks.includes(x))
    );
  return (
    dateOK(key) &&
    str(d.note, 40000) &&
    str(d.next, 4000) &&
    str(d.mood, 40) &&
    list(d.done, (x) => str(x, 60)) &&
    [d.screen, d.sleep].every((x) => x === null || minute(x)) &&
    list(d.apps, (x) => x && str(x.name) && minute(x.minutes)) &&
    list(
      d.entries,
      (e) =>
        e &&
        kinds.includes(e.kind) &&
        str(e.title) &&
        str(e.text, 40000) &&
        str(e.category, 60) &&
        typeof e.complete === "boolean" &&
        [e.start, e.end].every(
          (x) =>
            x === "" ||
            (typeof x === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(x)),
        ),
    )
  );
}
export function missing(day, d = empty(), prefs = defaults) {
  const gaps = {
    Reflection: !d.note.trim(),
    "Screen time": d.screen === null,
    Sleep: d.sleep === null,
    Plans: d.entries.some(
      (e) => ["Plan", "Goal"].includes(e.kind) && !e.complete,
    ),
  };
  const out = prefs.checks.filter((x) => gaps[x]);
  if (
    prefs.gym.includes(new Date(day).getUTCDay()) &&
    !d.done.includes("Gym") &&
    !d.entries.some((e) => e.kind === "Workout")
  )
    out.push("Gym check-in");
  return out;
}
