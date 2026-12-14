import { neon } from "@neondatabase/serverless";
import { randomUUID, createHash } from "node:crypto";

export const digest = (value) =>
  createHash("sha256").update(value).digest("hex");
export function connection() {
  const value =
    process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim();
  if (!value) return;
  // Accept a raw URL, a quoted .env assignment or the psql command copied
  // from Neon. Never interpret the value as a shell command.
  const url = value
    .replace(/^(?:DATABASE_URL|POSTGRES_URL)\s*=\s*/, "")
    .replace(/^psql\s+/, "")
    .replace(/^(['"`])(.*)\1$/, "$2")
    .trim();
  // Rich-text editors sometimes enclose just @host/database in backticks.
  // Match that exact pair only, leaving any encoded credentials intact.
  return url.replace(/`(@[a-z0-9.-]+\.neon\.tech\/[\w-]+)`(?=\?|$)/i, "$1");
}

const databaseCodes = new Set([
  "missing_url",
  "invalid_url",
  "42501",
  "28P01",
  "42P01",
  "42703",
  "3D000",
  "53300",
  "23505",
  "08006",
  "ETIMEDOUT",
  "ENOTFOUND",
  "ECONNRESET",
  "ECONNREFUSED",
]);
export function databaseReason(error) {
  const code = error?.code ?? error?.sourceError?.cause?.code;
  return databaseCodes.has(code) ? code : "unavailable";
}
let store;
export function database() {
  const url = connection();
  if (!url)
    throw Object.assign(new Error("Missing Neon connection"), {
      code: "missing_url",
    });
  if (!store) {
    let sql;
    try {
      // The driver defers some parsing until the first query and can
      // include the URL in a thrown error. Check the shape up front.
      const parsed = new URL(url);
      if (
        !["postgresql:", "postgres:"].includes(parsed.protocol) ||
        !parsed.username ||
        !parsed.hostname ||
        parsed.pathname.length < 2 ||
        url.includes("`")
      )
        throw new Error();
      sql = neon(url);
    } catch {
      throw Object.assign(new Error("Invalid Neon connection"), {
        code: "invalid_url",
      });
    }
    store = createStore((text, values) => sql.query(text, values));
  }
  return store;
}

export function createStore(query) {
  let ready;
  async function init() {
    await query(
      `CREATE TABLE IF NOT EXISTS public.portfolio_guestbook (
 id uuid PRIMARY KEY, name text NOT NULL, message text NOT NULL,
 date timestamptz NOT NULL DEFAULT now(), published boolean NOT NULL DEFAULT false)`,
      [],
    );
    await query(
      `CREATE TABLE IF NOT EXISTS public.portfolio_guest_limits (
 fingerprint text PRIMARY KEY, expires timestamptz NOT NULL)`,
      [],
    );
    await query(
      `CREATE TABLE IF NOT EXISTS public.portfolio_admin_sessions (
 digest text PRIMARY KEY, account text NOT NULL, expires timestamptz NOT NULL)`,
      [],
    );
  }
  async function run(text, values = []) {
    // Existing installations only need data permissions. Skip three
    // CREATE TABLE statements on each cold start unless a table is missing.
    if (ready) await ready;
    try {
      return await query(text, values);
    } catch (error) {
      if (error.code !== "42P01") throw error;
      ready ??= init().finally(() => {
        ready = undefined;
      });
      await ready;
      return query(text, values);
    }
  }
  return {
    list(state) {
      if (!["pending", "public"].includes(state)) throw Error("Unknown list");
      return run(
        "SELECT id,name,message,date FROM public.portfolio_guestbook WHERE published=$1 ORDER BY date DESC",
        [state === "public"],
      );
    },
    async submit(name, message, address) {
      const fingerprint = digest(address);
      const rows = await run(
        `WITH expired AS (
 DELETE FROM public.portfolio_guest_limits WHERE expires<=now() AND fingerprint<>$1
 ), allowed AS (
 INSERT INTO public.portfolio_guest_limits AS limits(fingerprint,expires) VALUES ($1,now()+interval '60 seconds')
 ON CONFLICT(fingerprint) DO UPDATE SET expires=excluded.expires WHERE limits.expires<=now() RETURNING fingerprint)
 INSERT INTO public.portfolio_guestbook(id,name,message) SELECT $2::uuid,$3,$4 FROM allowed RETURNING id`,
        [fingerprint, randomUUID(), name, message],
      );
      return rows.length === 1;
    },
    async moderate(action, id) {
      if (!["approve", "reject", "remove"].includes(action))
        throw Error("Unknown action");
      const rows =
        action === "approve"
          ? await run(
              "UPDATE public.portfolio_guestbook SET published=true WHERE id=$1 AND NOT published RETURNING id",
              [id],
            )
          : await run(
              "DELETE FROM public.portfolio_guestbook WHERE id=$1 AND published=$2 RETURNING id",
              [id, action === "remove"],
            );
      return rows.length === 1;
    },
    async start(token, account) {
      await run(
        `WITH cleanup AS (DELETE FROM public.portfolio_admin_sessions WHERE expires<=now())
 INSERT INTO public.portfolio_admin_sessions(digest,account,expires) VALUES ($1,$2,now()+interval '8 hours')`,
        [digest(token), account],
      );
    },
    async account(token) {
      const [row] = await run(
        "SELECT account FROM public.portfolio_admin_sessions WHERE digest=$1 AND expires>now()",
        [digest(token)],
      );
      return row?.account;
    },
    logout(token) {
      return run(
        "DELETE FROM public.portfolio_admin_sessions WHERE digest=$1",
        [digest(token)],
      );
    },
  };
}
