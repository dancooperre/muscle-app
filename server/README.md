# Our small server

A Cloudflare Worker named `muscle-app`, on the free plan, in Dan's own Cloudflare account. It does four things:

1. **Reminders while the app is closed.** Per phone it stores the push address the browser made, when to send, and short texts with empty places ("Hey {name}, time for {workout}."). No name, weight, calories or names of events. The phone fills in the text itself (`public/push-sw.js`). A phone that has not opened the app for two weeks is deleted.
2. **Calendar links.** Browsers may not open the private calendar links of Google, Apple and Outlook, so the server gets them and passes them on. It saves and logs nothing, only opens the addresses in `src/calhost.ts`, and only answers our own app.
3. **Kroger cart** (`src/kroger.ts`). Finds the shopping list at one Kroger store and adds it to the person's own cart. It saves nothing: the person's Kroger key is locked with our secret and kept on their phone. It can not pay or order. Without the two Kroger secrets below, this part answers "not found".
4. **Watches** (`src/tracker.ts`). Reads sleep, heart rate and steps (also in half hours for the last 7 days, and the heart rate by the minute for one day at a time) and workouts of a Fitbit or Pixel Watch from the Google Health API and passes them on to the person's phone. It saves and logs nothing, and can only read. The person's Google key is locked with our secret and kept on their phone. Without the two Google Health secrets below, this part answers "not found".

The phones are kept in one Durable Object with a small database inside. It makes its own push keys the first time, so there is no secret to copy anywhere. Never delete the Durable Object: with new keys every phone has to allow notifications again.

## Switch it on

1. In Cloudflare: Compute, Workers, Create, connect the GitHub repository `dancooperre/muscle-app`. Project name `muscle-app`, root directory `server`, no build command, deploy command `npx wrangler deploy`.
2. Put the address it gets in `SERVER` in `src/lib/pushsync.ts`. The address is public.

Done on December 24, 2026: https://muscle-app.dancooperre.workers.dev. Cloudflare may only use this one repository. Every push to `main` now updates the server by itself.

To test: allow notifications in the app under More, Reminders, tap "Test reminder" and close the app. For links: Plan, My calendar, Connect your own calendar.

Limits of the free plan: 100,000 requests a day. One run can send 45 reminders, and the rest follow a minute later. Over the limit it stops until the next day and costs nothing. With many users, move to the paid plan and raise `BATCH` in `src/index.ts`.

## Kroger keys

1. At developer.kroger.com, make an app for the Public API with Products, Locations and Cart, in the Production environment. The redirect address must be exactly `https://muscle-app.dancooperre.workers.dev/kroger/back`.
2. In Cloudflare: Workers, `muscle-app`, Settings, Variables and Secrets. Add `KROGER_CLIENT_ID` and `KROGER_CLIENT_SECRET`, both of the type Secret. Never put them in this repo, in GitHub or in a chat.
3. Open the app at `/#/kroger?test=1` to switch it on for one phone (`?test=0` switches it off). For everyone: `KROGER_LIVE` in `src/lib/kroger.ts`.

A new client secret signs everybody out of Kroger, and they sign in again. Limits reported for the free Kroger account: 10,000 product searches, 5,000 cart calls and 1,600 store searches a day, for all users together. One shopping list is about 25 searches. To try it on Kroger's practice server, add `KROGER_API` with `https://api-ce.kroger.com`.

## Google Health keys (Fitbit and Pixel Watch)

1. In Google Cloud, make a NEW project, such as `muscle-health`. Never use the calendar project `muscle-app-518604`: health permissions need a much stricter review, and would hold up the calendar one.
2. Switch on "Google Health API". Under Google Auth Platform: External, status Testing, and add each tester's own Gmail under Audience. Work or school accounts do not work.
3. Under Data Access, add `googlehealth.sleep.readonly`, `googlehealth.health_metrics_and_measurements.readonly` and `googlehealth.activity_and_fitness.readonly`.
4. Under Clients, make a Web application. The redirect address must be exactly `https://muscle-app.dancooperre.workers.dev/tracker/google/back`.
5. In Cloudflare: Workers, `muscle-app`, Settings, Variables and Secrets. Add `GOOGLE_HEALTH_ID` and `GOOGLE_HEALTH_SECRET`, both of the type Secret. Never put them in this repo, in GitHub or in a chat.
6. It is on for everyone from 18 (`TRACKER_LIVE` in `src/lib/tracker.ts`). `/#/tracker?test=1` also opens it under 18 on one phone (`?test=0` switches that off). After Google's review, set `TESTERS_ONLY` to false.

While the status is Testing, Google ends each sign-in after 7 days. Without Google's review at most 100 people can connect. A new secret signs everybody out.
