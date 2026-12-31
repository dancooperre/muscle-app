# Build status

Everything in CLAUDE.md, steps 1 to 9, is built and live. December 25, 2026, update 114. What runs by itself and what needs a person is in RUNNING.md.

## Needs a decision or an account

1. **Reminders with the app closed and live calendar links**: our server is online since December 24, 2026 (server/README.md). Still to try on real phones: a notification with the app closed, and a real Google, Apple and Outlook link.
2. **Google Calendar**: the client ID is in (src/lib/google.ts), for test users only. Dan tries it with a real account. Before launch, ask Google to verify the app (GOOGLE-CALENDAR.md).
3. **Bills of all 50 states in the monthly check**: a free LegiScan key, saved as the repository secret `LEGISCAN_KEY`. Done December 23, 2026: the check reads the bills.
4. **Teen version**: a sports dietitian or pediatrician checks calories, protein, powder and wording before launch. Also the season food tips and the full plan page.
5. **The app's real name**.
6. **Where feedback notes should go**. Until then people choose themselves who they share a note with.
7. **Photos of food without a label**: a paid AI service and a small server.
8. **Watches and rings**: a developer account with each maker, and a server. Apple Health needs a real iPhone app.
9. Terms of Use and a support email (src/data/legal.ts): Dan and a lawyer. The page /safety says they are not ready yet.
10. Health check wording (src/lib/health.ts): a doctor should review it before launch.

11. Running with a vest (src/lib/vest.ts, adults only): a sports doctor should read it before launch.
12. Choices to look at: when times say speed, stamina or muscle first (`adviceOf`), what each one changes, and which groups we compare with (`usualFor`). A coach should read the sprint and stamina workouts in src/data/drills.ts.
13. **Filling a cart** (December 2026): Kroger can add food to a customer's cart, but needs a free Kroger developer account and our own server. Instacart needs a key from their developer dashboard, not tried yet. Walmart, DoorDash and Uber Eats have nothing for apps like this one. Paying always happens at the store.
14. Choices to look at: which meals stand under Lunch and Dinner (src/data/mealtimes.ts), and which toppings we offer for each food (src/data/addons.ts).
15. Recovery and stretching (src/data/recovery.ts): a doctor should read the wording and which moves an injury rules out. The moves have written steps only, no animations yet.

## Needs a person or a real phone

- Tick TESTING.md on a real iPhone and a real Android phone: installing, the screen staying on, music, notifications, camera, photos of labels.
- The form check on real people (TESTING.md, 2B). Its limits were only tried on our own 3D figure and on stick figures.
- Start and end times for the "Real video" clips: open the app with `/#/trim` at the end of the address.
- A real product lookup at Open Food Facts, and one more look at their terms before launch.
- Lighthouse scores of the live site.
- The walkthrough with a screen reader.

## Open boxes in CLAUDE.md

A ticked box is proven by an automatic test. The open ones are in the two lists above, or were only checked by eye.

## Pictures

Meals: 191 pictures are in (December 24, 2026). When more are ready, run `python3 -I tools/recipes.py <recipes folder>`.
Exercises: 101 of 120 have our own animation. The others show a YouTube how-to or a search.
- The 40 desserts (d001 to d043) get pictures after the recipes and shakes. The 97 meals and sides and 4 shakes from tools/more_meals.py have none planned yet. Until then they show an icon.
