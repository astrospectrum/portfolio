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
  async function initDiary() {
    await query(
      `CREATE TABLE IF NOT EXISTS public.private_diary (
        key text PRIMARY KEY, revision integer NOT NULL, data jsonb NOT NULL)`, [],
    );
  }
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
    await query(
      `ALTER TABLE public.portfolio_guestbook
 ADD COLUMN IF NOT EXISTS profile jsonb NOT NULL DEFAULT '{}',
 ADD COLUMN IF NOT EXISTS reply text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS hearts integer NOT NULL DEFAULT 0`,
      [],
    );
    await query(
      `CREATE TABLE IF NOT EXISTS public.portfolio_content(
 kind text, id text, value jsonb NOT NULL, image text, updated timestamptz DEFAULT now(), PRIMARY KEY(kind,id))`,
      [],
    );
    await query(
      `CREATE TABLE IF NOT EXISTS public.portfolio_views(
 day date DEFAULT current_date, page text, hits integer DEFAULT 1, PRIMARY KEY(day,page))`,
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
      if (!["42P01", "42703"].includes(error.code)) throw error;
      ready ??= init().finally(() => {
        ready = undefined;
      });
      await ready;
      return query(text, values);
    }
  }
  let diaryReady;
  async function diaryQuery(text, values) {
    try {
      return await query(text, values);
    } catch (error) {
      if (error.code !== "42P01") throw error;
      diaryReady ??= initDiary().finally(() => { diaryReady = undefined; });
      await diaryReady;
      return query(text, values);
    }
  }
  return {
    async checkDiary() {
      await diaryQuery("SELECT key, revision, data FROM public.private_diary LIMIT 0", []);
      const [row] = await query(
        `SELECT has_table_privilege('public.private_diary','INSERT')
          AND has_table_privilege('public.private_diary','UPDATE') AS writable`, [],
      );
      return row.writable;
    },
    diaryRead(from, to) {
      return diaryQuery(`SELECT key, revision, data FROM public.private_diary
        WHERE key BETWEEN $1 AND $2 OR key='settings' ORDER BY key DESC`, [from, to]);
    },
    async diarySave(key, revision, data) {
      const rows = revision === 0
        ? await diaryQuery(`INSERT INTO public.private_diary(key,revision,data) VALUES($1,1,$2::jsonb)
            ON CONFLICT DO NOTHING RETURNING revision`, [key, JSON.stringify(data)])
        : await diaryQuery(`UPDATE public.private_diary SET data=$2::jsonb,revision=revision+1
            WHERE key=$1 AND revision=$3 RETURNING revision`, [key, JSON.stringify(data), revision]);
      return rows[0]?.revision;
    },
    content(kind = null) {
      return run(
        "SELECT kind,id,value,updated FROM public.portfolio_content WHERE ($1::text IS NULL OR kind=$1) ORDER BY updated DESC",
        [kind],
      );
    },
    async image(id) {
      return (
        await run(
          "SELECT image FROM public.portfolio_content WHERE kind='photos' AND id=$1",
          [id],
        )
      )[0]?.image;
    },
    async save(kind, id, value, image = null) {
      await run(
        `INSERT INTO public.portfolio_content(kind,id,value,image) VALUES($1,$2,$3::jsonb,$4)
      ON CONFLICT(kind,id) DO UPDATE SET value=excluded.value, image=coalesce(excluded.image,portfolio_content.image),updated=now()`,
        [kind, id, JSON.stringify(value), image],
      );
    },
    remove(kind, id) {
      return run(
        "DELETE FROM public.portfolio_content WHERE kind=$1 AND id=$2",
        [kind, id],
      );
    },
    async reply(id, text) {
      return (
        (
          await run(
            "UPDATE public.portfolio_guestbook SET reply=$2 WHERE id=$1 AND published RETURNING id",
            [id, text],
          )
        ).length > 0
      );
    },
    async heart(id, address) {
      const result = await run(
        `WITH expired AS (DELETE FROM public.portfolio_guest_limits WHERE expires<=now() AND fingerprint<>$1),
      allowed AS (INSERT INTO public.portfolio_guest_limits AS limits(fingerprint,expires)
      SELECT $1,now()+interval '24 hours' FROM public.portfolio_guestbook WHERE id=$2 AND published
      ON CONFLICT(fingerprint) DO UPDATE SET expires=excluded.expires WHERE limits.expires<=now() RETURNING fingerprint)
      UPDATE public.portfolio_guestbook SET hearts=hearts+1 FROM allowed WHERE id=$2 AND published RETURNING hearts`,
        [digest("heart:" + id + ":" + address), id],
      );
      return result[0]?.hearts;
    },
    visit(page, arrival = false) {
      return run(
        "INSERT INTO public.portfolio_views(page) SELECT $1::text UNION ALL SELECT '@visits' WHERE $2::boolean ON CONFLICT(day,page) DO UPDATE SET hits=portfolio_views.hits+1",
        [page, arrival],
      );
    },
    stats() {
      return run(
        "SELECT page,sum(hits)::int AS total,coalesce(sum(hits) FILTER(WHERE day=current_date),0)::int AS today FROM public.portfolio_views WHERE day>current_date-30 GROUP BY page ORDER BY total DESC",
      );
    },
    list(state) {
      if (!["pending", "public"].includes(state)) throw Error("Unknown list");
      return run(
        "SELECT id,name,message,date,profile,reply,hearts FROM public.portfolio_guestbook WHERE published=$1 ORDER BY date DESC",
        [state === "public"],
      );
    },
    async submit(name, message, address, profile = {}) {
      const fingerprint = digest(address);
      const rows = await run(
        `WITH expired AS (
 DELETE FROM public.portfolio_guest_limits WHERE expires<=now() AND fingerprint<>$1
 ), allowed AS (
 INSERT INTO public.portfolio_guest_limits AS limits(fingerprint,expires) VALUES ($1,now()+interval '60 seconds')
 ON CONFLICT(fingerprint) DO UPDATE SET expires=excluded.expires WHERE limits.expires<=now() RETURNING fingerprint)
 INSERT INTO public.portfolio_guestbook(id,name,message,profile) SELECT $2::uuid,$3,$4,$5::jsonb FROM allowed RETURNING id`,
        [fingerprint, randomUUID(), name, message, JSON.stringify(profile)],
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
