# Our small server

A Cloudflare Worker named `muscle-app`, on the free plan, in Dan's own Cloudflare account. It does two things:

1. **Reminders while the app is closed.** Per phone it stores the push address the browser made, when to send, and short texts with empty places ("Hey {name}, time for {workout}."). No name, weight, calories or names of events. The phone fills in the text itself (`public/push-sw.js`). A phone that has not opened the app for two weeks is deleted.
2. **Calendar links.** Browsers may not open the private calendar links of Google, Apple and Outlook, so the server gets them and passes them on. It saves and logs nothing, only opens the addresses in `src/calhost.ts`, and only answers our own app.

The phones are kept in one Durable Object with a small database inside. It makes its own push keys the first time, so there is no secret to copy anywhere. Never delete the Durable Object: with new keys every phone has to allow notifications again.

## Switch it on

1. In Cloudflare: Compute, Workers, Create, connect the GitHub repository `dancooperre/muscle-app`. Project name `muscle-app`, root directory `server`, no build command, deploy command `npx wrangler deploy`.
2. Put the address it gets in `SERVER` in `src/lib/pushsync.ts`. The address is public.

Done on December 24, 2026: https://muscle-app.dancooperre.workers.dev. Cloudflare may only use this one repository. Every push to `main` now updates the server by itself.

To test: allow notifications in the app under More, Reminders, tap "Test reminder" and close the app. For links: Plan, My calendar, Connect your own calendar.

Limits of the free plan: 100,000 requests a day. One run can send 45 reminders, and the rest follow a minute later. Over the limit it stops until the next day and costs nothing. With many users, move to the paid plan and raise `BATCH` in `src/index.ts`.
