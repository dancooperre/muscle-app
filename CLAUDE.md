# Muscle gain website: build routine

Put this file in the root of an empty folder and open Claude Code there. Claude Code reads it first in every session.

First prompt: "Read CLAUDE.md. Do Step 1 only. When every "Done when" check passes, show me how to open the site on my phone, then stop and wait for me."
For each later step: "Do Step N from CLAUDE.md." There are 7 steps. When Dan says "complete", do Step 7.

## What we are building

A free, dark, mobile-first website for people trying to gain muscle and weight. It plans workouts and eating, has a shake builder, tracks progress, and fits the plan around the user's day with reminders and their calendar. No app accounts: all data stays on the user's phone. Step 6 adds a small notification server and optional Google sign-in for the calendar only.

Full approved overview: https://claude.ai/artifact/7jGz7BwcpYPxbt8KNTUwnW

## Rules for Claude Code

- Stack: Vite, React, TypeScript, Tailwind, React Router, Zustand with localStorage persist, Recharts, Vitest.
- Light and dark mode: Settings > Appearance (Auto, Light, Dark; src/lib/theme.ts, saved under localStorage key muscle-theme, applied before first paint). Use only the colour tokens in src/index.css (bg, surface, surface2, line, text, muted, accent, accent-ink, danger), never hard-coded colours, so both themes keep working.
- Mobile first: design for a 390 px wide screen, bottom tab bar, tap targets at least 44 px.
- Dark theme: near-black background, one bright accent colour.
- Save to localStorage after every change. Never lose user data.
- Put all fitness maths in src/lib/ as plain functions with Vitest tests.
- Put all shakes and exercises in src/data/ as typed data files.
- Units: the first quiz question picks US (lb, feet and inches) or metric (kg, cm); Settings can switch later. Show every weight, height, food amount and shake amount through the helpers in src/lib/units.ts (fmtWeight, fmtHeight, fmtAmount), never hard-coded kg, cm, ml or g. Store metric internally.
- Names: the quiz asks for the user's first name first. It is stored only on the phone (localStorage). Greet with greet(name) from src/lib/name.ts on Home, My plan and the Sunday check-in, and personalise reminder text on the phone only. Reminder templates keep a {name} placeholder (src/lib/reminders.ts); the notification server in Step 6 must only ever see the template, never the name, and the service worker fills {name} in on the device.
- Workouts are saved to localStorage after every set (store.sessions), including the rest timer end time. Target weights always come from what the user owns (src/lib/loading.ts); never show a weight they cannot load.
- Show a short "Why this?" note next to every target or weight the app picks.
- Finish one step at a time. Run npm test and npm run build before saying a step is done.
- Commit to git at the end of each step with a clear message.

## Fitness rules (use these numbers)

### Calories
- BMR (Mifflin-St Jeor): men 10×kg + 6.25×cm − 5×age + 5, women ... − 161.
- Activity: 2 to 3 days a week × 1.45, 4 days × 1.55, 5 to 6 days × 1.65.
- Surplus: lean bulk +300 kcal, hard gainer +500 kcal.
- Target gain: 0.25 to 0.5% of body weight a week.
- Weekly check (from the 7-day average weight): under target for 2 weeks, +150 kcal. Over 0.5% a week, −150 kcal.
- Protein: 1.8 g per kg of body weight a day (range 1.6 to 2.2).

### Fat loss with muscle (goal: "Build muscle and lose fat")
Quiz goal choices: Gain weight (+500), Build muscle and stay lean (+300), Build muscle and lose fat.
- Calories: maintenance minus a modest 300 to 500 kcal (300 under 2,200 maintenance, 500 from 3,000), never more than 25% of maintenance, never below 1,500 (men) or 1,200 (women) or BMR. No crash diets.
- Protein: 2.2 g per kg (range 1.8 to 2.4), capped at 250 g.
- Loss target 0.5 to 1% of body weight a week. Every 2 weeks, from weekly average weight: under 0.5% a week, -150 kcal (not below the floor); over 1%, +150 kcal (src/lib/nutrition.ts cutCheck; wired up in Step 4).
- Training: 3 to 4 lifting days (full body or upper/lower) built on big compound lifts, plus 2 to 3 cardio days on rest days: zone 2 for 30 to 45 minutes and, when there is room and the user is past the New level, one short interval session (src/lib/cardio.ts). Daily step goal 7,000, +1,000 every 2 weeks, up to 10,000.
- Heavier beginners (New or Beginner with BMI 30 or more) get joint-friendly picks for weeks 1 to 5: incline push-ups, goblet squats, machines, no lunges, and walking, cycling or swimming for cardio. Heavier lifts join from week 6, and the plan page says so.

### Workouts
Levels (the app works for all of them):
- New (under 3 months): full body 3 days, machines and simple moves, technique notes on every exercise, add weight every session while it moves well.
- Beginner (3 to 12 months): full body 3 days or upper/lower 4 days, add reps then weight.
- Intermediate (1 to 3 years): upper/lower 4 days or push/pull/legs 5 to 6 days, more sets per muscle.
- Advanced (3+ years): push/pull/legs, one heavy top set plus lighter back-off sets, effort targets (reps in reserve), 4-week blocks ending in a deload.

Days a week overrides the split when they clash. Users can change level any time. Suggest moving up a level when progress stalls for 3 weeks.
Rep ranges: big lifts 6 to 10, other lifts 8 to 12, 3 sets each.
After each exercise the user rates it Easy, Ideal or Hard.
Progression: add reps until every set hits the top of the range with Easy or Ideal, then add weight (upper body +2.5 kg, lower body +5 kg) and go back to the bottom of the range. Hard means keep the same weight.
Round every weight to what the user owns (plates, dumbbells).
Skip exercises that hit a sore spot the user listed.
Every 5th week is a deload: same exercises, 2 sets, about 60% of normal volume.

### Shake data
Dan's shake (Hard gainer): 250 ml whole milk, 2 tbsp honey, 40 g ground oats, 2 scoops whey, 2 tbsp peanut butter, 150 g Greek yogurt, 1 tbsp olive oil, 1/2 banana. About 1,180 kcal and 82 g protein.

| Shake | Best for | Recipe | kcal | Protein g |
|---|---|---|---|---|
| Starter | Beginners, small appetite | 300 ml whole milk, 1 scoop whey, 1 banana, 1 tbsp peanut butter | 600 | 40 |
| Lean bulk | Gaining without much fat | 300 ml semi-skimmed milk, 1.5 scoops whey, 40 g oats, 150 g Greek yogurt, 1/2 banana | 650 | 60 |
| Hard gainer | Skinny build, struggles to gain | Dan's shake | 1,180 | 82 |
| Can't eat more | Feels full fast | 200 ml whole milk, 1 scoop whey, 2 tbsp peanut butter, 2 tbsp olive oil, 2 tbsp honey | 800 | 38 |
| Budget | No whey, low cost | 500 ml whole milk, 80 g oats, 2 tbsp peanut butter, 1 banana | 900 | 35 |
| Dairy-free | Lactose intolerant or vegan | 300 ml soy milk, 2 scoops pea protein, 40 g oats, 2 tbsp almond butter, 1 banana | 830 | 65 |
| Before bed | Overnight protein | 250 ml milk, 1 scoop casein, 200 g Greek yogurt, 1 tbsp peanut butter, cocoa | 580 | 55 |

Store each ingredient with kcal, protein, carbs and fat per unit, so totals are calculated, not typed.

### Shake stages (checked weekly from the weight trend)
1. Starting out: first 4 weeks. Starter, once a day.
2. Building: gaining 0.25 to 0.5% a week. Lean bulk or Hard gainer to fit the calorie target.
3. Stalled: weight flat for 2 weeks. Add about 250 kcal (oats, peanut butter or oil) or offer a second shake.
4. Too fast: over 0.5% a week. Cut honey and oil, move toward Lean bulk.
5. Heavier: up 5 kg or more. Raise protein with body weight, add whey, suggest Before bed.

If food already covers protein, shift the shake toward oats, banana and peanut butter.

## Step 1: Core (Home, quiz, My plan)

Build:
- App shell: dark theme, bottom tab bar (Plan, Workout, Eat, Progress, More).
- Home page that explains the app and has a "Start" button.
- Quiz, one question per screen: sex, age, height, weight, goal (lean bulk or hard gainer), experience, days a week, session length, equipment, exact plates and dumbbells owned, injuries or sore moves, appetite, meals a day, budget, diet (dairy-free or not), foods disliked.
- Setup questions at the end of the quiz (save the answers now; Step 6 uses them): which phone (iPhone, Android, other; pre-fill from the user agent); which calendar (Google, Apple, Outlook, none); how to remind (phone notifications, calendar alerts, in app, off); how many reminders (morning plan only, plan plus workouts, everything).
- My plan page: weekly schedule, daily calories, daily protein, each with a "Why this?" note.
- Settings: units, edit quiz answers, reset all data.
- Quiz also asks: units (first), body focus (upper, lower, both: the focus area gets 4 sets per exercise instead of 3), and whether they already work out (what, days a week, which days, minutes). Lifting days are placed around those days.
- Reminder question is choose-all-that-apply (phone notifications, calendar alerts, in-app, other with a text box, and Off). Off is exclusive: picking Off clears the rest, picking anything else unchecks Off (toggleMethod in src/lib/reminders.ts). Settings uses the same rule, and the reminder setup uses every option chosen.
- Sports: if the user already does sport or other exercise they are asked whether to lift on top (Yes, Yes on lighter days, No). Each Sunday check-in asks how many sports days they have next week and which days, then rebuilds next week's workouts around them. After a sports day they can log what they did and how hard it was (Fresh, Okay, Spent). Spent skips or shrinks that day's workout, moves it to a free day, and adds 200 kcal and 10 g protein that day. Two or more Spent days in a week add 150 kcal a day to the next week (src/lib/week.ts).
- Equipment question: "What equipment do you have access to?" (barbell, dumbbells, machines, cables, bands, kettlebells, pull-up bar). "None of these, bodyweight only" is exclusive (toggleGear in src/lib/equipment.ts). Bodyweight exercises are always available: with equipment they are mixed in (push-ups, pull-ups, core, a short warm-up); bodyweight only builds the whole plan from bodyweight exercises.
- Choosing "Other" for phone, calendar or reminder app shows a text box and a Connect button (src/lib/connect.ts). Google Calendar really connects when VITE_GOOGLE_CLIENT_ID is set; Apple Calendar, Outlook Calendar and other calendars get a calendar file (.ics with alerts). Always show a clear Success or Failed message, Try again, and "Skip, use calendar file instead". Results are saved in the store and shown in Settings.

Done when:
- [ ] A new user can finish the quiz on a phone in under 2 minutes.
- [ ] Refreshing the page keeps all answers.
- [ ] Calorie and protein maths has passing tests.
- [ ] npm run build passes.

## Step 2: Training

Build:
- Exercise library in src/data/exercises.ts (about 60 exercises): muscles worked, equipment, how-to steps, form tips.
- Program generator that follows the workout rules above.
- Workout page: log sets, reps and weight, rest timer, Easy/Ideal/Hard rating. Save after every set.
- Progression engine and plate rounding, with tests.
- Swap an exercise for one that hits the same muscle, and move a workout to another day, each in one tap.
- Deload every 5th week.

Done when:
- [ ] Closing the tab mid-workout and reopening loses nothing.
- [ ] Rating Easy at the top of the range raises the next target weight.
- [ ] Every target weight can be loaded with the user's own plates.
- [ ] Progression and rounding tests pass.

## Step 3: Eating

Build:
- Shake builder: starts on the recommended shake, slider per ingredient, live kcal, protein, carbs and fat.
- Shake library with all 7 shakes. The quiz picks the starting one.
- "Fill my gap" button that scales the shake to today's remaining calories.
- Ingredient swaps (dairy-free options), add-ons (creatine 5 g, cocoa, berries), save favourites, shopping list.
- Eat page: daily targets, a quick meal checklist (tick off meals, no food-by-food logging), cheap high-calorie meal ideas and tips for small appetites.

Done when:
- [ ] Dan's shake shows about 1,180 kcal and 82 g protein.
- [ ] A dairy-free user is never offered a dairy shake first.
- [ ] "Fill my gap" lands within 50 kcal of the gap.
- [ ] Shake maths tests pass.

## Step 4: Progress

Build:
- Daily weight entry and a smoothed 7-day trend chart.
- Personal records per lift and strength charts.
- Weekly check that adjusts calories and moves the user between shake stages, with a note saying what changed and why.
- Export all data as a JSON file and import it back.

Done when:
- [ ] 14 days of flat test weights trigger +150 kcal and the "Stalled" shake stage.
- [ ] Export then import on a fresh browser restores everything.
- [ ] Charts are readable on a phone screen.

## Step 5: Extras

Build:
- Daily check-in (sleep, soreness). A bad day cuts one set from each exercise.
- Warm-up sets and a plate calculator on the workout page.
- Progress photos (stored on the device) and body measurements.
- Installable on the phone home screen and works offline (vite-plugin-pwa).
- Optional reminders and streaks, with no guilt for missed days.

Done when:
- [ ] The site installs to a phone home screen and opens with no internet.
- [ ] A "bad sleep" check-in changes that day's workout.
- [ ] All tests and the build pass.

## Step 6: Daily planner, reminders and calendar

Needs: Step 5 done. Before starting, ask Dan for a Google Cloud project and OAuth client ID, and tell him to apply for Google's app verification early (unverified apps show a warning and are capped at 100 users).

Build:
- Daily checklist on the Plan tab: today's workout, each meal, the shake, protein goal.
- Catch-up planner: a missed workout moves to the next free day (never two hard days in a row). Missed calories are added to later meals or by scaling the shake. Explain each change in a "Why this?" note.
- Reminder settings: morning plan time, workout reminder, meal and shake reminders, quiet hours. All optional, all off until the user turns them on.
- Set up from the quiz answers:
  - iPhone: if not installed, show "Share, then Add to Home Screen" steps with pictures before offering notifications. Below iOS 16.4, use calendar alerts instead.
  - Android: show the install button, then the notification permission button.
  - Other phone or unsupported browser: check for PushManager support. If missing, use calendar alerts.
  - Google Calendar: "Connect Google Calendar". Apple Calendar or Outlook Calendar: "Add to calendar" .ics files with a built-in alert (VALARM) for each workout. None: keep the plan in the app.
  - Calendar alerts style: every reminder goes into the .ics or Google event as an alert, so it works without push.
  - In app: show reminders as banners when the app opens. Off: no reminders.
- Show the current setup in Settings with a "Test reminder" button.
- Notification server in server/: a small serverless backend (for example Cloudflare Workers with a cron trigger and KV storage) that sends Web Push with VAPID keys. The phone registers anonymously and sends only reminder times, time zone and short reminder text. No names, weights or calendar data.
- Ask for notification permission only from a button tap.
- Google Calendar (optional): Google Identity Services in the browser. Scopes: calendar.freebusy and calendar.events.owned only. Keep the token in memory, not on the server.
- Free time finder: read busy times for today and the next 7 days, find free slots between wake and sleep times, pick a workout length that fits (full, 45 min or 30 min version that keeps the big lifts).
- Add to calendar button: Google Calendar event, or an .ics download for everyone else.
- Daily re-check on app open: calendar changes and anything missed yesterday, then offer an updated plan accepted in one tap.
- Sunday weekly review: evening notification opens a review of last week and a proposed next week with workouts placed in free slots. One tap accepts and adds them all to the calendar.

Done when:
- [ ] On an installed iPhone and an Android phone, the morning notification arrives at the set time with the app closed.
- [ ] Ticking off nothing on a test day reschedules the workout and adds the missed calories to the next day's plan.
- [ ] With a test Google account, a 35 minute gap gets a 30 minute workout, and the button adds it to the calendar.
- [ ] The .ics file opens in Apple Calendar.
- [ ] Moving a calendar event over today's workout makes the next app open offer a new time.
- [ ] The Sunday review shows last week and a full proposed next week.
- [ ] The server stores no personal data beyond push subscriptions, reminder times and reminder text.
- [ ] All tests and the build pass.

## Step 7: Ready for all phones (run when Dan says "complete")

Check and fix, don't add features.
- Layout works from 320 px to 1024 px wide, portrait and landscape, with safe areas (env(safe-area-inset-*)).
- Text scales with large text settings. Colour contrast meets WCAG AA. Every button has a screen reader label.
- Playwright tests on phone profiles: iPhone SE, iPhone 15 Pro (WebKit), Pixel 7, Galaxy S (Chromium), small Android (360 px). Run the quiz, a workout, the shake builder and settings on each.
- Web app manifest: name, icons (192, 512, maskable), theme colour, display standalone. Apple touch icon and splash meta tags.
- Works offline after first load. Data survives closing the app and restarting the phone.
- Every reminder setting has a working path on each phone type and a clear message when unsupported.
- Lighthouse mobile: Performance, Accessibility, Best Practices all 90+.
- Write TESTING.md: a short checklist for Dan on a real iPhone and a real Android phone.

Done when:
- [ ] All Playwright phone tests pass.
- [ ] Lighthouse scores are 90 or higher.
- [ ] Installs and opens offline on iPhone (Safari) and Android (Chrome), and works in Samsung Internet and Firefox.
- [ ] Every setup combination from the quiz gives working reminders or a clear fallback.
- [ ] TESTING.md exists and Dan has ticked it on his own phones.
- [ ] All tests and the build pass.

## Later (not now)
Accounts and syncing across devices, calendar checks while the app is closed, Outlook Calendar and Apple Calendar free-time reading, watch support, a friends feed.
