import { connection, database } from "./database.js";
import { randomUUID, createHash } from "node:crypto";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  unlinkSync,
  readdirSync,
  existsSync,
} from "node:fs";
import { resolve } from "node:path";
const dir = resolve(
  process.env.PORTFOLIO_NOTES_DIR || "../.portfolio-guestbook",
);
const times = new Map();
export function usesLocalFiles() {
  if (connection() || process.env.VERCEL) return false;
  if (!process.env.PORTFOLIO_NOTES_DIR && process.env.PORTFOLIO_LOCAL !== "1")
    throw Error("Production guestbook not configured");
  mkdirSync(dir, { recursive: true });
  return true;
}
export async function list(state) {
  if (!usesLocalFiles()) return database().list(state);
  const rows = readdirSync(dir)
    .filter((f) => f.startsWith(state + "-") && f.endsWith(".json"))
    .map((f) => readFileSync(resolve(dir, f), "utf8"));
  return rows
    .map((row) => JSON.parse(row))
    .sort((a, b) => b.date.localeCompare(a.date));
}
export async function submit(name, message, address, profile = {}) {
  if (!usesLocalFiles())
    return database().submit(name, message, address, profile);
  const id = randomUUID(),
    value = JSON.stringify({
      id,
      profile,
      name,
      message,
      date: new Date().toISOString(),
    });
  const hash = createHash("sha256").update(address).digest("hex");
  {
    for (const [key, t] of times) if (t <= Date.now()) times.delete(key);
    if (times.has(hash)) return false;
    times.set(hash, Date.now() + 60000);
    writeFileSync(resolve(dir, "pending-" + id + ".json"), value, {
      flag: "wx",
    });
  }
  return true;
}
export async function moderate(action, id) {
  if (
    !/^[a-f0-9-]{36}$/.test(id) ||
    !["approve", "reject", "remove"].includes(action)
  )
    throw Error("Expected approve, reject or remove and a message ID");
  const state = action === "remove" ? "public" : "pending";
  if (usesLocalFiles()) {
    const file = resolve(dir, state + "-" + id + ".json");
    if (!existsSync(file)) throw Error("No matching note");
    if (action === "approve")
      renameSync(file, resolve(dir, "public-" + id + ".json"));
    else unlinkSync(file);
  } else if (!(await database().moderate(action, id)))
    throw Error("No matching note");
}
