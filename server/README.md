# Reminder server

A small Cloudflare Worker that sends the phone notifications while the app is closed. It is **not deployed yet**: that needs a Cloudflare account (the free plan is enough to start).

What it stores per phone: the push address the browser made, when to send, and short texts with empty places ("Hey {name}, time for {workout}."). No name, weight, calories or calendar data. The phone fills in the text itself (`public/push-sw.js`). A phone that has not opened the app for two weeks is deleted.

It uses a D1 database instead of KV storage, because the free KV plan does not allow looking for due reminders every minute.

## Switch it on

1. `cd server` and `npx wrangler login`
2. `npx wrangler d1 create muscle-reminders`, and put the `database_id` in `wrangler.toml`
3. `npx wrangler d1 execute muscle-reminders --remote --file schema.sql`
4. `node keys.mjs`. Put the public key in `wrangler.toml`, and the private one in `npx wrangler secret put VAPID_PRIVATE`
5. `npx wrangler deploy`. It prints the address of the server.
6. On GitHub: Settings, Secrets and variables, Actions, Variables: add `VITE_PUSH_URL` with that address. The next push to `main` switches the feature on in the app.

To test: allow notifications in the app under Settings, Reminders, tap "Test reminder" and close the app.

On the free plan one run can send 45 reminders, and the rest follow a minute later. With more users than that at the same minute, move to the paid plan and raise `BATCH` in `src/index.ts`.
