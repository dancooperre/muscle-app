# Running the site without Claude

The rule: once the site is live, nothing in it waits for Claude. Claude is only for adding new things. Every new feature has to keep to this.

## Runs by itself, for free

| What | How |
| --- | --- |
| The app: plans, workouts, meals, badges, weekly checks, yearly questions | On each person's phone. The Sunday check, the 6-month max offer and the yearly questions are worked out there from the date. |
| Everybody's data | On their own phone. There is no database to look after. |
| The form check | On the phone, with rules from src/data/form.ts. No AI service, no cost, no video sent. |
| Putting a change online | GitHub tests every change on `main` and only then puts it on the site. A change that fails a test never goes live. |
| Product lookups | Open Food Facts, straight from the phone. |
| The monthly law and ingredient check | GitHub, first Sunday of the month (`.github/workflows/rule-watch.yml`). |

## Needs a person now and then

| What | How often | What to do |
| --- | --- | --- |
| Reading what the monthly check found | Up to once a month, a few minutes | GitHub opens a note with links and steps, and can email it. The app keeps the strict rule until you change it. |
| Changing an age or stopping an ingredient | When a law or recall asks for it | Edit `src/data/rules.json` on github.com, also on a phone. Save on `main`. |
| Notes people send about the app | As they come | You read them. Where they should go is still open. When one is fixed, add its code and one line to `src/data/fixed.json` on github.com. The person who wrote it is told by their own phone, and the note leaves their list. |
| A YouTube how-to that was removed | Now and then | The app shows its written steps instead. A new link is a small update. |
| A big change in iPhones, Android or a service we use | Rarely | An update, with Claude or a developer. |

The check finds things. It can not judge what a law means, and it can miss a law that uses unusual words. Ask a lawyer before you start to charge money, and after that when a note is not clear.

## One time, before it is complete

| What | Cost | Then |
| --- | --- | --- |
| LegiScan key for the bills of all 50 states: make an account at legiscan.com, then add it on GitHub under Settings, Secrets and variables, Actions as `LEGISCAN_KEY`  (done December 23, 2026) | Free | Runs by itself |
| Our server for reminders with the app closed and for live calendar links (`server/README.md`)  (online since December 24, 2026) | Free Cloudflare plan to start, paid when many people use it | Runs by itself |
| Kroger developer account and its two keys at Cloudflare (`server/README.md`, done January 1, 2027) | Free, with a limit a day | Runs by itself |
| Google Calendar client ID. No review by Google is needed | Free | Runs by itself |
| Dates of Holi (until 2031) and Diwali (until 2035) in src/data/moredays.ts | Free | Add new years before they run out |
| A dietitian or pediatrician reads the teen version | Their fee | Again when those rules change |
| Testing on real phones (`TESTING.md`) | Free | Again after big updates |

## Would cost money every month

- An AI service: a plain summary of each law it finds, and reading photos of food without a label. Both are extras. The site works without them.
- Another host, when you start to charge. GitHub Pages is not meant for running a business.
