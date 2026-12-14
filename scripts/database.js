import { neon } from "@neondatabase/serverless";
import { randomUUID, createHash } from "node:crypto";

export const digest = (value) =>
  createHash("sha256").update(value).digest("hex");
export const connection = () =>
  process.env.DATABASE_URL || process.env.POSTGRES_URL;
let store;
export function database() {
  const url = connection();
  if (!url) throw Error("Missing Neon connection");
  if (!store) {
    const sql = neon(url);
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
    ready ??= init().catch((err) => {
      ready = undefined;
      throw err;
    });
    await ready;
    return query(text, values);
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
