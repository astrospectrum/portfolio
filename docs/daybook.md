# Daybook

Open `/diary` on the canonical portfolio domain or follow Private journal in Studio. Both approved Google identities share the same journal and the existing eight-hour admin session. Signing out also signs out of Studio. The public photography redirect at `/journal` is unchanged.

## Production setup

1. Use the portfolio's existing Neon and Google configuration. Set `DATABASE_URL` or `POSTGRES_URL`, `GOOGLE_CLIENT_SECRET`, and the matching `GOOGLE_CLIENT_ID` if overriding the existing ID. The canonical `ADMIN_ORIGIN` defaults to `https://www.astrospectrum.art`. The authorized Google redirect URI remains that origin plus `/api/admin`.
2. The database role can create the journal table on first access. For a restricted runtime role, provision it with a migration and grant only the server role access. Keep this table out of any public data API.

   ```sql
   CREATE TABLE IF NOT EXISTS public.private_diary (
     key text PRIMARY KEY, revision integer NOT NULL, data jsonb NOT NULL
   );
   ```

3. Set server-only production secrets in Vercel. Keep these out of Git and all VITE_ variables.

   | Variable | Value |
   | --- | --- |
   | CRON_SECRET | A long random secret for Vercel's bearer token |
   | RESEND_API_KEY | Resend key with permission to send |
   | JOURNAL_FROM | A sender on a verified domain |
   | JOURNAL_TO | Exactly one of the two approved Google email addresses |

4. Deploy the portfolio with vercel.json. Confirm the daily job for `/api/diary-reminder` appears in Vercel. Its schedule is 16:00 UTC, targeting 21:00 in Tashkent. Execution can vary by hosting plan. If email is enabled, only missing categories and the link are sent. Delivery is skipped when nothing is missing. The provider receives a per-day idempotency key. Check the deployment logs and Resend delivery status for the first scheduled message. No automatic retries are configured.
5. Check access in a signed-out browser, sign in with one approved account, write an entry, and confirm the second approved account can see it. Preferences controls the shared reminders, gym weekdays and rituals.

Journal content is stored as server-readable JSON in PostgreSQL. This is not end-to-end encryption. No diary content goes into public pages, browser local storage, or email. The optional JSON export includes the selected date and preceding 30 days plus preferences. Protect downloaded copies.

## Daily use

- Add an activity with a start time. Edit it later and choose End now. For overnight entries, use an end time earlier than the start. The duration is attributed to the start date. Daily totals merge overlaps. Category totals count each activity separately.
- Paste schedule accepts lines like `08:00–13:10 School #Study`. Choose Plan for future tasks. Review the school-day template before saving. Check plans off or edit their actual times.
- Daily log accepts minutes, `7:17`, or `7h 17m`. Paste one app per line, for example `Instagram 1h 20m`. Enter the complete StayFree total if listing only some apps. There is no direct watch or StayFree sync.
- Dreams and Archive search 31 days at a time. Use the arrows to browse earlier periods. Dates follow Tashkent time. Save before leaving the page. If another device changed a day, copy your draft, refresh and reapply it.
- The API accepts up to 96,000 bytes per daily document, 100 entries, 100 app rows, and 30 rituals. Keep a single reflection or entry under 40,000 characters.

## Checks

Run `npm run build`, start `npm run preview -- --host 127.0.0.1 --port 5182`, then run `node tests/diary-test.mjs` with Chrome installed. The test uses an in-memory database and synthetic entries. An optional DIARY_TEST_RECIPIENT set to an approved email enables mocked delivery tests. The test does not send mail.
