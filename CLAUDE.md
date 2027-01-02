# Muscle gain website: build routine

Put this file in the root of an empty folder and open Claude Code there. Claude Code reads it first in every session.

First prompt: "Read CLAUDE.md. Do Step 1 only. When every "Done when" check passes, show me how to open the site on my phone, then stop and wait for me."
For each later step: "Do Step N from CLAUDE.md." The order is 1, 2, 2B, 2C, 2C fixes, 2D, 2E, 2F, 3, 4, 4B, 5, 6, 7, 7B, 8. When Dan says "complete", do Step 8.

## What we are building

A free, dark, mobile-first website for people trying to gain muscle and weight. It plans workouts and eating, has a shake builder, tracks progress, and fits the plan around the user's day with reminders and their calendar. No app accounts: all data stays on the user's phone. Step 7 adds a small notification server and optional Google sign-in for the calendar only.

Full approved overview: https://claude.ai/artifact/7jGz7BwcpYPxbt8KNTUwnW

## Rules for Claude Code

- Stack: Vite, React, TypeScript, Tailwind, React Router, Zustand with localStorage persist, Recharts, Vitest.
- Light and dark mode: Settings > Appearance (Auto, Light, Dark; src/lib/theme.ts, saved under localStorage key muscle-theme, applied before first paint). Use only the colour tokens in src/index.css (bg, surface, surface2, line, text, muted, accent, accent-ink, danger), never hard-coded colours, so both themes keep working. Stickers and holiday looks are the exception.
- Colours of the app (Dan, December 24, 2026): `STYLES`, `TEXTS` and `ACCENTS` in src/lib/look.ts, picked at `/look`: the whole app, the text and the buttons. A new style is one line with the button colour that comes with it and the text colours that suit it. The softer text colour is worked out from the text. look.test.ts checks every text and button colour on every style for AA in light and dark. The normal one is called "Default" (Dan): it follows the holiday and season looks. Any other colour they picked stays during a holiday look, and only the scene is added.
- Mobile first: design for a 390 px wide screen, bottom tab bar with 5 tabs, tap targets at least 44 px.
- Dark theme: near-black background, one bright accent colour.
- Save to localStorage after every change. Never lose user data.
- Simple layout (Dan, January 1, 2027: "start implementing the better test app"): src/lib/simple.ts, src/components/Simple.tsx. It goes live one step at a time: raise `LIVE` by one (1 Plan and Workout, 2 five tabs with the settings behind a gear, 3 part buttons on the other tabs, 4 week, month, year and total). It only moves things: every feature stays reachable, and each step gets an update that says what moved. Plan has the season switch, rings, today's workout, "Needs your answer" (`Inbox`: a new question for the person goes in there, never as a card of its own), Today's list (the name opens, the box checks off), "How are you today?" and the week. The + button (`AddButton`) is the one place to log: a new thing to log is a line there. The day's goal, calories, streak and goals are behind a tap on the rings. `ON_PLAN` in src/lib/look.ts says which parts people can move or hide. Settings (`/more`, src/pages/More.tsx) has 6 buttons, `MORE_PARTS`, at `/more?part=`, and a search that finds any help topic. A new settings section needs a place there, and a test checks it. Link to the part, not to `/more`. Eat and Progress have four parts (`EAT_PARTS`, `PROGRESS_PARTS`, `?part=`), and a new card goes in the part it belongs to, folded when it is long. Help finds the part through `HOME` in simple.ts. Exercises has two tabs, see "Exercises tab". On Workout, list view, sets and rest, workout time, moving and plates are in the three dots. `VITE_SIMPLE=1 npm run build` with tools/simple-preview.cjs makes the test page with made-up people.
- Week, month, year and total (Dan, December 31, 2026: the same everywhere): src/lib/spans.ts and src/components/Spans.tsx. This week is Monday to Sunday, a month has its own length. Every weight, lift, waist, measurement and sleep number uses it, and a new number over time does too. Sleep shows the average, and `sleepWord` in src/lib/sleep.ts says from 3 nights on if it is good for their age.
- Break from gaining (Dan, December 31, 2026): `breakOffer` in src/lib/weekcheck.ts. Adults who gained for 6 months or are 10% heavier get an offer in the Sunday check: 4 weeks at the same weight, or "Gain muscle, same weight". A no lasts 12 weeks. Never under 18 and never below the healthy weight for their height.
- Room on the phone (January 1, 2027): a browser keeps about 5 MB for the app, and a hard trainer filled that in 2 years. src/lib/slim.ts takes the block order and the notes off finished workouts older than 8 weeks, when the app opens. Every exercise, set, weight, target and rating stays. When saving fails, src/components/RoomCard.tsx says so and offers a backup. Anything new that is saved for each day must stay small.
- "Update app" (Settings, and the "New version available" banner; src/lib/update.ts) swaps the app's files for the newest ones and never touches saved data. "Erase all my data" is separate and asks twice. A phone with no data can import a backup from the Home page.
- Named updates: every update people will notice gets a number and a short name, such as "Update 8: Bigger Bulk". Add it at the top of src/data/updates.ts with 2 or 3 plain lines. The newest one shows once as a "What's new" card, and Settings, App updates keeps the full list.
- Put all fitness maths in src/lib/ as plain functions with Vitest tests.
- Put all shakes and exercises in src/data/ as typed data files.
- Units: the first quiz question picks US (lb, feet and inches) or metric (kg, cm); Settings can switch later. Show every weight, height, food amount and shake amount through the helpers in src/lib/units.ts (fmtWeight, fmtHeight, fmtAmount), never hard-coded kg, cm, ml or g. Store metric internally.
- Names: the quiz asks for the user's first name first. It is stored only on the phone (localStorage). Greet with greet(name) from src/lib/name.ts on Home, My plan and the Sunday check-in, and personalise reminder text on the phone only. Reminder templates keep a {name} placeholder (src/lib/reminders.ts); the notification server in Step 7 must only ever see the template, never the name, and the service worker fills {name} in on the device.
- Birth date (Dan, December 22, 2026): the first quiz question, before anything else, with nothing filled in. It is stored only on the phone (`profile.birth`), and `profile.age` is worked out from it when the app opens (src/lib/age.ts). At 14 the bigger goals open, and at 18 the adult goals, food logging and creatine, with one card that says so. Under 13 the quiz stops kindly and saves nothing. People from before get the question once on the Plan tab. Never send a birth date anywhere.
- Plans are only ever added, never taken away (Dan, December 22, 2026). Every goal always shows in All plans and in the goal question. One that does not fit someone's age or weight stays in the list as "Not open" with the reason (`closedWhy` in src/lib/goals.ts), and a test checks that none is missing.
- Log a meal (Dan, December 23, 2026): `/meal`, src/pages/MealLog.tsx, src/lib/mealtext.ts, src/components/PickFood.tsx. Any meal in their own words, looked up in our food list on the phone, never sent. Dishes that are not one food are built from foods in src/data/dishes.ts (add a line for more). What we do not know is never made up: they search our list, Open Food Facts after a tap, or type the numbers of a menu. A logged meal takes the place of a planned one (`Eaten.what`), so nothing counts twice, or counts as extra. `aimText` and `standing` in src/lib/dayline.ts say how the plan sees the goal line: go over, land close, or stay at it. Under 18 only the words are kept, with no numbers.
- Make a meal from what I have (Dan, January 1, 2027: "this is what I have, make me a meal that has blank calories and fits my meal plan"): `/make`, src/pages/MakeMeal.tsx, src/lib/makemeal.ts, opened from Eat and Meals. They type, search or scan what is at home and say how much (`food.have`; no amount means plenty, and eating it takes it off). The calories start at those of that meal in their plan (`mealsFor`), and they can type any number. `roleOf` says what a food is for, so a new kind of food needs a line there or it is left out with a reason. `makePlates` fits the portions: calories first, then protein, at most two small things to add (`ADD`), and none with "Only use what I have". `matchMeals` finds library meals that need at most two more things; `plainKind` matches the names. Everything goes through `notForYou` and `mealFor` (allergies, diet, dislikes, age). Powder stays in shakes. Under 18 or with numbers hidden they pick a size, never a smaller one than the plan, and see no numbers. `plateSteps` has the USDA safe temperatures: a test fails when a meat or fish has no line.
- Names of ingredients (Dan, January 2, 2027: "you shouldn't change them to more simple ingredients", "You should know what every single ingredient is, what it tastes like, and what it's good for"): src/lib/knowfood.ts finds a food only when its whole name fits. Yum yum sauce is never barbecue sauce, and "sauce" alone asks which one. `readHave` always keeps the name they typed (`as` on a `Food` is what it is counted like), and what we do not know stays on the list, not counted, until they look it up. Our foods are in src/data/foods.ts, more in src/data/morefoods.ts, and src/data/foodguide.ts has what each is, its taste and its uses (FoodGuide.tsx). The last two are made by `python3 -I tools/food/build.py <USDA SR28 folder>` from tools/food/*.txt: add a line there, never in the made files. A mix or a borrowed number is marked `about` and called an estimate. `?` means known without numbers, never guessed. Allergens the name does not tell go in `has`. Spices go in the steps (`isSeasoning`), sauces on the plate that suits them (`goesWith`).
- Scanning is for everyone (Dan, December 23, 2026): barcode, label and front of the pack, at every age. Under 18 a scan shows src/components/TeenFood.tsx (src/lib/teenscan.ts): allergens, "Good for protein" or "Good for energy", and whether it is for their age. No calories, no score, no compare. "I ate this" saves only the name. The only numbers a teen sees are the ones they copy from the label.
- Scan and amounts everywhere (Dan, December 23, 2026): src/components/ScanFood.tsx is the one scanner, used by `/scan` and by `ScanSheet` wherever a food is added (meals, shakes, recipes). src/lib/scanadd.ts decides what a scanned product becomes in a shake. src/components/HowMuch.tsx asks how much, in every measure, and src/lib/howmuch.ts knows the weights. A cup or piece we do not know the weight of is never offered and never guessed. New places that add a food use both.
- Barcodes on a photo (Dan, December 23, 2026): src/lib/codephoto.ts looks at a photo in several ways (smaller, up close in parts, turned), because one look missed many. The phone's own reader gets one look and our library does the rest. It read 60 of 66 real pack photos from Open Food Facts, where one look read 53.
- Not found means a picture, not typing (Dan, December 23, 2026): when a barcode gives no numbers, the first button is "Take a picture of the nutrition facts" (`PhotoRead` with `facts`, which passes over a barcode on the same picture), and "Type it in instead" comes second. `NumbersForm` has the same picture button on top, so every place where numbers can be typed has it. What is saved keeps its barcode and is found again with no internet.
- Log it once, then it is one tap for good (Dan, December 23, 2026): src/lib/again.ts and src/components/EatAgain.tsx on the Eat tab (drinks under "Drink it again", food under "Eat it again": you drink a shake, so say drink everywhere), and "You had these before" in Log a meal. The order comes from `store.food.usual`: `remember` puts the last food at the end. A new way to log a food must call `logFood`, `eatFood` or `remember`. Eat it again has three tabs (Dan, December 25, 2026): Recent, Most common (at least twice, by snacks, desserts and meals) and All (everything they ever put in, with a search). src/lib/past.ts works it out from the log of every day, nothing new is saved. A meal goes back in its own place when that is free, recipes and meals in their own words are logged the way they were the last time, and what they can not have is left out.
- Every logged workout can be changed, and counts (Dan, December 23, 2026): `/history`, src/pages/History.tsx, src/lib/history.ts. All workouts of every week, the app's and the ones they logged, with day, exercises, sets, reps and weight to fix, and delete. Every change goes through `editBook` in the store, so targets, records, maxes and badges follow. `weekCount` is the one place that counts the workouts of a week: planned, extra and logged. A logged lift always counts, other things when `workout` is ticked. A badge still counts one a day.
- A shake for each day (Dan, December 24, 2026): src/lib/defaultshake.ts, src/components/TodayShake.tsx. "Pick a different shake today" is on the Eat tab ("Drink it again" has only other drinks; past shakes are in My shakes). The same shake on 3 days of a week asks "Do you want this as your default shake?", a no is kept for 60 days. The default (`food.main`) only starts a new day, today's own pick always wins. Without a default the day starts with the last one they had.
- Ready-made shakes (Dan, December 25, 2026: "log already made shake"): src/lib/madeshake.ts, src/components/MadeShake.tsx, on the Eat tab and in the shake builder. A scan of any brand, never a list of brands, logs as kind `shake` with the `food` id of the product, so it is today's shake everywhere. The ones from before are one tap in the same sheet, and stay out of "Drink it again" and "Eat it again" (`madeIds`). A QR code counts when it has a product number in it (`codeInLink`, GS1 Digital Link); the link is never opened. Under 18 no numbers are saved, and a shake with 15 g of protein or more counts as scoops of powder (`scoopsIn`): under 14 the parent step comes first, and over the limit it is still logged, with the reason. A tub of powder is sent to the shake builder.
- Shake builder and My shakes (Dan, December 26, 2026: starts "with nothing on it", every shake they create stays, and no "popping up a bunch of things"): src/pages/ShakeBuilder.tsx, src/lib/shakebook.ts, src/components/MyShakes.tsx. The glass starts empty and is empty again after "I drank this" or "Save it for later". `food.draft` is a shake they are still making, kept for that day only; `food.shake` is today's shake and only changes when they drink or save one. Every new mix is saved, with the name they typed or one from its ingredients (`autoName`), and the same mix is never saved twice (`twin`). My shakes is a panel from the side (Eat and the builder) with three folders worked out from the log: Most made (at least twice), Recent and All shakes. Their shakes are also at the bottom of the builder. A tap on any shake asks one thing, "Did you change it, or is it the same?" (`ShakeAsk`): the same is logged at once, changed opens the ingredients. Do not add other questions there. A change counts for today only, unless they tap "Save the changes"; `usualOf` in src/lib/myshakes.ts still takes an amount they used at least 3 of the last 5 times. Our own shakes are behind "Need an idea?". "Fill my gap" is never saved as a new shake. Links: `/shake?my=` and `?mix=` ask, `?change=` opens the ingredients. Every way to drink a shake goes through `drinkShake`, which keeps the powder limits.
- Servings (Dan, December 23, 2026): foods and shake ingredients with a label can be counted in servings (`serving` in src/lib/measure.ts, src/lib/serving.ts). The size comes only from a scan, a picture of the label or numbers they typed. Without a label it is never offered.
- Form check (Dan, December 23, 2026): `/form`, src/pages/FormCheck.tsx. People film a few reps, and the app names the one thing to fix and the muscle that should work. It runs on the phone with no paid AI: src/lib/pose.ts follows the body (MediaPipe, its usage counts are taken out in vite.config.ts), src/lib/form.ts measures, and every rule is data in src/data/form.ts. The video is never sent or kept. A new exercise that moves like one we have is one line in `FORM_OF`; a new way of moving is one entry in `PLANS`, with a source for each rule (also on Credits) and a broken rep in form.test.ts, which fails without one. Our own figure, filmed from the side (form.tracks.json), must get no corrections. `blind` says what one camera can not judge, such as a round back. Say nothing when it is close or not seen well. Only how someone moves, never how a body looks, the same at every age. The plan is to grow to every exercise the camera can judge.
- Coupon codes (Dan, December 23, 2026): `/code` is only the place for them. Nothing is checked, saved or sent until payments exist, and no code is ever written in this repo.
- After every Save the app goes on (Dan, December 23, 2026): the box closes, `toast` (src/lib/toast.ts) says what was saved, and the next thing they should do is ready. After the last one the screen closes. Never leave the same form open as if nothing happened. `BodyInput` does this for weights and measurements.
- Changing any answer updates everything at once (Dan, December 22, 2026). Work things out from the profile where you can. Anything saved that depends on an answer (prepared workouts, moves, days off, saved weights, the shake in the builder, the shopping list) is put right in `ripple` in src/lib/ripple.ts, which every change of the profile goes through (`changed` in src/store.ts). Started workouts, logs and records never change. After an edit, Your answers says what changed (`whatChanged`).
- Maxes (Dan, December 23, 2026): a max is ONE clean rep at the heaviest weight, for everyone, at every age and level. It replaces the 5-rep tests below. Only the main lifts have one (`MAIN_LIFTS` in src/data/mainlifts.ts: add an id for more), free weights only (Dan, December 24, 2026: machines, cables and bands never get a max, power cleans do), and their sets use a percentage of it. Extra exercises (cables, bands, curls) have no max: the most weight they can do for the reps. Dumbbells count one hand, a barbell counts bar and plates, a machine counts the weight set on it, and the screen says so (`countText`). The flow keeps it safe, not a ban: 3 lighter sets, one rep at a time with 3 minutes of rest, at most 5 tries and 2 lifts a workout, stop when form breaks, a spotter or safety bars for barbell presses and squats, never on a sore spot or an easy day. Under 18 it asks every time if a trained adult is next to them. People new to a lift are told to learn it for 2 or 3 workouts first, but can say yes. Code: `buildTest` and `answerTry` in src/lib/strength.ts, src/components/TestPrompt.tsx, MaxWhy.tsx and `MaxSheet` in QuickAdd.tsx. Sources are on Credits.
- Badges (Dan, December 22, 2026): src/lib/milestones.ts. Workouts are counted as a total, at most one a day, and never as a streak. Landmarks 1, 10, 25, 50, 100, 250, 500, 750, 1,000, then every 500 and later every 1,000, worked out by a rule so they never run out. Time: 1 month, 6 months, then every year with at least 12 workouts. 100, 500, every 1,000 and years 1, 5, 10, 15 and so on are the big ones: bigger dots on the bar, a bigger badge and more confetti. Badges for gains (Dan, December 22, 2026): src/lib/gains.ts. New bests as a total, 50% stronger, double and triple against their own start (best of the first 3 times, after 4 weeks), 3 or 5 bests in one day, breaking through after 6 weeks stuck, and steady weeks with 2 workouts as a total. Their pictures come from tools/badges-more.py too. Never a badge for body weight, for training more days or for a certain weight. Under 18: badges only, no sharing. Rewards (vouchers from year 1, gifts at 15 and 20 years) wait for accounts and payments. Do not promise them in the app.
- All badges in one place (Dan, January 1, 2027: "all in one place by clicking on a tab"): `/badges`, src/pages/Badges.tsx, src/lib/badgebook.ts. Two tabs: All badges (the ones they have, newest first, then "Not earned yet" in groups, each with how to earn it) and My road (`?view=road`). Opened with "My badges" at the top of Progress and "All my badges" in the tracker. A new kind of badge needs a place in `badgeBook`, and a test fails when an earned badge is missing.
- Quick ab workout (Dan, December 25, 2026: "they can just press a button"): `/abs`, src/data/abs.ts, src/lib/abs.ts, src/components/AbsButton.tsx (Workout and Plan) and AbsRunner.tsx. One tap starts it, no equipment, every age, on any day. 69 moves and 76 workouts from the sources in `ABS_SOURCES` (also on Credits), plus a surprise mix, and another one each time. Every move once, then a minute of rest, 3 rounds in all (Dan, December 25, 2026; `ROUNDS`, `ROUND_REST`); they can pick 3 or 4 moves a round instead of all (`prefs.abs.count`). A new move is a line in ABS_MOVES with a source, and an exercise marked `extra`; a new workout is an entry in ABS. A move that is too hard or on a sore spot becomes its `easy` one. The clock is worked out from the start time (`store.abs`) and stops by itself when the app was asleep. It is logged as "Quick abs" (`isAbs`), also when they pick Abs in "Log a workout or sport" (Dan, December 30, 2026): it counts for the streak, but never as a workout of the week, never as busy, and it is never missed. Never say that it burns belly fat. Change one or make your own (Dan, December 26, 2026): src/lib/myabs.ts, src/components/AbsEditor.tsx (`/abs?edit=1`), `store.myAbs`, and `store.absDraft` for what is not saved yet. Any workout can be changed: swap, add, take out, order, then save it under a name, used once, or start it without saving. Ours stay as they are. Their own picks run whole and as picked, also on a sore spot (it says so); only a move that is not for their age becomes its `easy` one. Finding one (Dan, December 26, 2026): src/lib/absgroups.ts puts all of them together by body part, level, how long or style, each workout once in every view. Six levels (Dan, December 26, 2026: `LEVEL_NAME`): Beginner, Easy, Intermediate, Hard, Expert, Challenge. `level` is what people see, `hard` decides which moves become easier ones. `levelsFor` says which levels we recommend: never above Intermediate under 14 (and that only when they pick the Normal pace). On top of that, under 18 one pick is always a Challenge (Dan, December 26, 2026: "they're the ones who want to be pushed to their limit"; `pushRule`), except on a rough day or after 4 ab days in a week. It is never the first one, moves above their pace are still swapped for easier ones, and under 14 never a move with `hard: 3`. Every body part has at least 2 workouts at every level, and a test fails without. A body part, a level and a style can be picked together (`filterAbs`), alone or not at all, and `showAbs` sorts by how hard or how long. What they picked is in the address. The line under a name says the parts it works, worked out from the `kind` of its moves; `part` is only for one where counting does not say it. Recommended for you (Dan, December 26, 2026): `/abs` is "Quick abs workout options" with three parts: Recommended for you, Create your own (with their saved ones) and All ab workouts. src/lib/abspick.ts picks 3 or 4 of our own workouts, each with its own reason: a rough day (bad sleep, very sore, spent, abs already done today: all easy, at the easy pace), the workout of today (before or after it, or a rest day), sore spots, goal, sport, time of day and level. A new reason is one rule there. The first pick is what the Quick abs button starts. Never above their level, no goal named under 14. Every ab move has an animation (Dan approved them, December 31, 2026); their camera angles are in tools/demo-clips.cjs.
- "Do another workout" (Dan, December 22, 2026): src/lib/another.ts. One workout a day is the default. At the bottom of a finished workout people can add another one for muscles that did not work yet, smaller each time. Most in one day: 1 under 14, 2 for teens and the New level, 3 for Beginner, 5 above that. Extra workouts are saved as "2026-12-22#2" in store.sessions with `no: 2`, never change the week, and never count as missed. After an extra workout on the same weekday 3 weeks in a row, the Sunday check-in asks "Do you want me to add a second workout on Tuesday?" Added only on yes (`planner.doubles`), and a no is kept for 12 weeks.
- My workouts (Dan, December 25, 2026: "save it and name it so they dont have to re create it every time"): src/lib/myworkouts.ts, src/components/SaveWorkout.tsx, `/workouts` (src/pages/MyWorkouts.tsx), `store.myWorkouts`. Any workout they changed or finished can be saved under a name, and is one tap on the Workout tab from then on, also as an extra workout. A saved one is a `DDay`, so `PlanBuilder` edits it and `toSession` runs it. A draft made from one has `saved: {id, at}`: after a change it asks "Save the changes" or "Save as a new workout", and nothing changes the saved one without that tap. Edits on `/workouts` wait in `edit` until Save. Weights are not frozen (`fromSaved` uses `progress`), a weight typed there becomes their weight, and a lighter day never lowers the saved number of sets (`toSaved`). A name is used once.
- Use my own workout (Dan, January 1, 2027: "They want to click on day, say I'm going to do this, this, and this, and have it ready"): `/day`, src/pages/OwnDay.tsx, src/lib/ownday.ts, src/components/OwnDayButton.tsx (Plan, Workout and the + button). Three steps on one page: tap a day, type the exercises, save. Keep it that short. `readMoves` reads their words (also spoken into the keyboard) with `extract` and `matchExercise`. A close match is asked ("Did you mean one of these?") and never swapped, a move we do not know is kept as theirs, and cardio is timed. The workout itself is one of their `myWorkouts`; `planner.own` only says which one is on which date (`once`) or weekday (`weekly`, from a date on, never in the past). `auto` marks a name we made up, and such a one leaves the list a month after its day. `planWeek` puts it in place of what was planned (`own`), so Plan, calendar and reminders follow. Days they leave empty keep the plan, or are rest when they say so (`only`). `listOf` finds the exercises of a day in the week. A list that is not saved yet waits in `typing`, for each date.
- "I don't have it" (Dan, December 22, 2026): src/lib/missing.ts and src/components/MissingSheet.tsx. It is on every exercise that needs equipment and has no sets yet: in the checklist (Change), on the exercise card and in gym mode. It asks what is missing, then "choose an exercise, or should I recommend one?", and goes on until they have what it needs. The missing thing comes off their equipment, other exercises today that needed it are replaced too, and their own plan uses the new exercise from then on. Swap stays for a machine that is only taken.
- Photos and name search (Dan, December 22, 2026): pictures of food are read on the phone and never sent. Only a barcode number, or the words in the search box after a tap on Search, go to Open Food Facts.
- "Other" ingredients (Dan, December 22, 2026): src/lib/ownfood.ts and src/components/OwnIngredient.tsx. What people type is matched with our food list on the phone and saved in `store.food.mine`, never sent. The app says how it helps. Only helpful ones can go into every suggested shake (`usual`), and only when they say yes. Supplements and caffeine are never added under 18, raw egg and dangerous drugs never. Unknown numbers are "not counted", never guessed.
- Meals (Dan, December 22, 2026): src/pages/Meals.tsx, src/components/Dish.tsx, src/lib/library.ts. Picture cards, tap for the whole recipe. Effort: Pre-made (Dan, December 29, 2026: "not easy because easy implies cooking"; `PREMADE` in src/data/mealtimes.ts, only food that comes ready), easy to 15 minutes, medium to 35, hard above that. Size: snacks, regular meals, larger meals from 600 kcal. Shakes are a group of their own (Dan, December 23, 2026; src/lib/shakelist.ts): their named ones, ours and the shake recipes, with the same star and X. The Meals page has columns (Dan, December 28, 2026): Breakfast, Lunch, Dinner, Sides, Snacks and Desserts, each from A to Z (src/lib/mealgroups.ts, with the lists in src/data/mealtimes.ts). A meal can stand in more than one. A new meal that is a breakfast, a lunch or a side needs its id there, or `SIDES` in tools/more_meals.py. A side is never planned as a meal. No column shows a label on the meal itself. The data and pictures come from `python3 -I tools/recipes.py <recipes folder>`: run it again when there are new pictures. Phones keep a picture for good, so the script gives a replaced one a new number in src/data/redone.json. Recipes for children under 9 are left out. Under 18: no numbers, no powder, creatine or caffeine. Anything typed under dislikes also counts as an allergy. "Other" ideas (`store.food.ideas`) stay on the phone and move meals like them to the top.
- Exercises tab (Dan, December 22, 2026): src/pages/Exercises.tsx and src/lib/browse.ts. The library has its own place in the bottom bar (Plan, Workout, Exercises, Eat, Progress; the settings are behind the button at the top right since January 1, 2027). Maxes has no tab (Dan, December 25, 2026): its box is always at the top of Workout, also during a workout. Search, muscle, part of a muscle, equipment, level and "Only what I can do now" work together, are kept in the address, and Back returns to the same spot. Look an exercise up from the workout screen in one tap. Two tabs at the top (Dan, January 2, 2027: "make sure in exercise it still shows all the exercises", "you can also keep recommending ones", "just keep it in a tab"): All exercises comes first and always lists every one, open, never folded or cut short. Recommended (`?for=you`) has their plan, the body picture (`BodyPick`, our own drawing), the best 6 for a muscle and one new idea for each muscle (`ideasFor`).
- Animation or real video (Dan, December 22, 2026): every exercise with our own clip also offers "Real video" (`videoFor` in src/data/demos.ts, src/components/Demo.tsx). A video plays only from `start` to `end` seconds, with "Watch the full video" beside it. Fill in times only after someone watched the video, with the unlinked page `/#/trim` (src/pages/Trim.tsx). Never guess them.
- Health check (Dan, December 24, 2026): src/lib/health.ts, src/components/HealthCheck.tsx. Asked before the first workout, for everyone and at every age, and again after a year. Any tick leads to "Talk to your doctor first", and the workout starts once they say their doctor agreed. Only the date and `see` and `ok` are saved, never which box. While `see` is set we do not ask for a max. The wording still needs a doctor's review.
- Are you sore? (Dan, December 30, 2026: "ask, are you sore and what is sore?"): src/data/sore.ts, src/lib/sore.ts, src/components/SoreCard.tsx, on the finish screen of gym mode and on a finished workout on the Workout tab. One optional question, never a popup: tap the spots, and easy moves and stretches (the ones in src/data/warmups.ts) and a foam roller show below. Saved on the workout as `sore` ([] means not sore, undefined not answered). It never changes the plan; the daily check does that. A roller is always "if you have one", and never for the lower back, the neck or a joint. `SORE_AVOID` leaves out what an injury from their answers rules out. Never say it cures soreness: a roller eases it a little, stretching hardly. Under 18 the warning sends them to an adult first. The wording still needs a doctor's review. A new spot is one entry in `SORE_SPOTS`.
- Recovery (Dan, December 30, 2026: "for like on rest days", "say what feels off", laid out like Quick abs): `/recovery`, src/data/recovery.ts, src/lib/recovery.ts, src/pages/Recovery.tsx, `RecoveryCard` on Workout, a button on Plan on rest days and in SoreCard. First "Does something feel off?" (`store.feelsOff`, that day only), then Recommended for you, then All recovery options by body part and kind. `recoveryPicks`: what they said comes first, without an answer what they trained in the last 3 days (`lately`: workouts, logged lifts, sports, abs, and what they tapped as sore), then a rough night, a rest day or the evening. "Something hurts" or "I feel sick" shows rest and when to get help, an adult first under 18, and nothing to start. Moves come from warmups.ts and the rollers of sore.ts, with whole steps; `avoid` leaves out what an injury rules out. src/components/Runner.tsx is the one hands-free clock, for abs too. Logged as "Recovery" (`isRecovery`): it counts for the streak, never as a workout, never as busy, never missed. Never say it heals or speeds anything up. The wording still needs a doctor's review. A new option is one entry in RECOVERY. Every stretch, easy move and foam roll has an animation and a real video (Dan, December 31, 2026: "so they don't do the wrong stretch incorrectly"), also in warm-ups, cool-downs and SoreCard: `MoveDemo` in src/components/Demo.tsx, by the id of the move in `CLIPS` and `VIDEOS` (src/data/demos.ts). A new move needs both, and a test fails without. Dan reviewed the stretch animations four times: the two he named the fourth time (overhead triceps, butterfly) were fixed and wait for his look, the rest is good. Nobody has watched the videos from start to end.
- Streak (Dan, December 24, 2026, "like Duolingo"; it stands next to the badges, which stay totals): src/lib/streak.ts, src/components/Streak.tsx in the tracker. A day counts when they entered a workout, a meal, a shake, a weigh-in or the daily check on that day, from the day they set up the app (Dan, December 24, 2026: only days they "actually used and inputted stuff"). What is filled in later for an earlier day counts for the day it was typed (`on` in a check, `weighOn` for a weigh-in, the time in food, sessions and log ids). It starts over only after 4 days in a row with nothing (`QUIET`), and holidays off do not count, so rest days never break it and it never asks for training on a rest day. A second workout adds nothing. Weigh-ins count since December 25, 2026 (Dan), but not the weight from the first questions, and the app never asks for one to keep a streak. Kind words only. `prefs.streak: false` hides it. It is worked out from the logs, nothing is saved.
- On your home screen (Dan, December 24, 2026): `/home-screen`, src/pages/HomeScreen.tsx, src/lib/glance.ts, src/components/GlanceSync.tsx. iPhone and Android do not let a web app make a widget, and the app says so. What works: a number on the icon (installed iPhone app, needs the notification permission), a silent card in the notifications (Android, tag `today`; public/push-sw.js starts the new day with `periodicsync` when Android allows it), app shortcuts (Android, `shortcuts` in vite.config.ts, first three only) and the calendar's own widget. Never a name, weight or calories on it. A real widget needs an app in the stores. `HomeAsk` offers this once in the installed app.
- Next set on the lock screen (Dan, December 26, 2026: "so you don't have to log back into your phone"): src/lib/lockcard.ts, public/lock-sw.js, src/components/LockAsk.tsx, `prefs.lockCard`. Android only: a notification (tag `set`) with two buttons, the most Android allows a web app. No music-style player: it needs sound that plays all the time and would stop their music. When gym mode goes out of sight it sends every step that is left to the service worker, which moves on by itself, so it works offline and when Android closed the app. Taps wait in IndexedDB and `withTaps` logs them when the app is back; until then gym mode holds still (`lockHeld`), so nothing is logged twice. A try at a max, a blank weight and training with partners need the app. The buzz at the end of a rest is a bonus: Android may stop it, so never promise it. lock-sw.js is plain JavaScript, tested from lockcard.test.ts.
- Meal reminders name the meal and skip what is logged (`had` in src/lib/reminders.ts). The server only sees `{meal}` and `{streak}`. The streak reminder comes on 3 evenings at most, then stops.
- Holidays (Dan, December 24, 2026): src/data/holidays.ts, src/lib/holidays.ts, src/lib/festive.ts, `/holidays`. New Year's Day, Easter, the Fourth of July, Thanksgiving, Christmas Eve and Christmas are off days unless the person changes it (`planner.holidays`: `off` is their list, `train` the dates they train on anyway). `planWeek` moves the workout to a later free day of the week or leaves it out, and it never counts as missed. src/components/HolidayCard.tsx says hello and shows RestAsk. Looks (`SEASONS`) come by themselves for the first few days of each season and around special holidays, at most 5 days, then the normal look is back. Each one has all colours of the app for dark and light (`look`), a scene along the top (src/components/Stage.tsx), something on the top edge of every card (src/data/trims.ts), something for the logo to wear (src/components/Logo.tsx, the logo itself never changes) and something that falls (`falls`). It falls once when the app opens, piles up on the bottom bar and stops (Dan's idea; src/lib/heap.ts, src/components/Pile.tsx: 30 pictures a second, off while the app is hidden). Movement in the scene ends by itself, and with less motion switched on nothing moves. All drawings are our own: ideas from other apps, never their art. A colour they picked stays, and `look.festive: false` switches looks off. Stickers are our own drawings in src/components/Sticker.tsx. A new holiday is one entry. A new look needs an entry in SEASONS, Stage, TRIMS and WEARS (TypeScript says so), and holidays.test.ts checks dates and contrast.
- Rest days ask (Dan, December 24, 2026): src/components/RestAsk.tsx on Plan, Workout and the holiday card: "Do you want to work out today?" Yes, I just want to train; No, I want to relax and hang with my family; I already worked out. No is rest for that day (`planner.asked['rest:date']`) and never asked again that day. Yes on a holiday opens the planned workout, on a normal rest day an extra workout for rested muscles, and under 14 the next workout moves to today. On a rest day the Workout tab opens on today.
- Holiday badges (Dan, December 24, 2026): src/lib/holidaybadges.ts, one for each id in src/data/holidays.ts, earned once by any workout that day, also in the past. A new holiday needs a drawing in tools/badges-more.py (`HOLIDAYS`), and a test checks it. Always a bonus: resting is just as good.
- Not medical advice (Dan, December 24, 2026): src/components/NotMedical.tsx on the first page and Plan, and `/safety` (src/pages/Safety.tsx). Terms of Use and the support email are empty in src/data/legal.ts until Dan and a lawyer have them. Never write them ourselves.
- A shake with no milk in it never gets milk as a swap (`personalise`), and "Dairy-free" with milk added is called "My shake" (`honestFrom`).
- No calorie or gram goals under 18, and none for people who hide numbers, on any page: use `isMinor(p) || food.hideNumbers` and `inWords` (src/lib/plain.ts) for notes that hold numbers. The phone test "no page shows calories to reach" checks Plan, Eat, Plans, the check-in, Progress and Workout.
- Allergies (Dan, December 22, 2026): src/lib/allergens.ts. Never suggest a food, shake, meal or tip without `blockedBy`, `suits`, `canHave`, `mealFits` or `safeLines`, and always have something else ready. Never say a food is safe: say "May have" and "Read the label".
- How people eat (Dan, December 24, 2026: "make sure you have meals for those plans too"): `profile.eats` (all, fish, vegetarian, vegan; undefined means never asked), src/lib/diet.ts. It hooks into `safeFor`, so everything that goes through `safeFor`, `canHave`, `suits`, `mealFor`, `shakeFor` or `safeLines` follows it. Meals for vegans and vegetarians fit as they are written, never with a stand-in. A dairy swap counts only when it is a real one (`REAL` in src/lib/library.ts); `adapt` puts it in the ingredients, the shopping list and the numbers. Our own recipes for diets and allergies are in tools/more_meals.py (`python3 -I tools/more_meals.py`), which works the numbers out from USDA data. diets.test.ts fails when any restriction has too few meals: add a recipe there, never lower the test.
- Snacks and desserts (Dan, December 24, 2026): `/snacks`, src/pages/Snacks.tsx, src/lib/bites.ts, first button after "Log a meal" on Eat. Good picks for today, things to grab, things to make, and one tap to log what they ate at any time. Everything in the day's log that is not a shake counts as "Snacks, desserts and extras" (`extrasOf`), so nothing is counted twice. Every recipe has "I ate this" with servings (`eatDish`): under 18 only the words are saved. Our desserts are in tools/desserts.py (run `python3 -I tools/more_meals.py`): at most 10 g of added sugar a serving, no powder, sweetener, coffee or alcohol, no raw flour, and eggs cooked to 160 F. desserts.test.ts checks that and that every restriction has at least 10.
- Meal plan (Dan, December 21 and 25, 2026): `/ahead`, src/pages/Ahead.tsx, src/lib/menu.ts, src/components/PickDish.tsx. After "Use this plan for next week" on Sunday it asks about the meals of that week, and the Eat tab offers the rest of this week. Time to cook by weekday (`menu.time`), then "Choose for me" or "Pick my own meals". `rankFor` gives points for stars, goal, budget, protein, calories (adults), carbs on leg and full body days and food already on the list, and takes them away for repeats. Allergies, diet, dislikes and Xs go through `mealFor` first. Leftovers (`left`) are at most 3 days old and never more than the recipe makes. Their own picks are `mine` and stay. The library has no breakfast label, so src/data/mealtimes.ts lists the breakfasts: add a new one there. `syncShopping` keeps the plan's part of the shopping list (`plan`, and `gone` for what they took off). MenuKeeper.tsx replaces meals that no longer fit a new answer. "Do you like most foods, or only some?" is `profile.tastes` and `foodsLiked`, with the foods in src/data/tastes.ts. Under 18 it is the same planner with one serving and no numbers.
- Skipping (Dan, December 27, 2026): the Sunday meal question starts with "Rather go with the flow?" (skip this week, or `menu.off`). Groceries are a step of their own, src/components/Groceries.tsx on `/ahead` and `/shopping`: skip once or always (`menu.noShop`), and the meals stay. The shopping list has Undo, "I always have it at home" (`food.pantry`), amounts they can change (`set` on an item, which the plan then leaves alone) and "Add what I bought last time" (`food.bought`).
- Cooking little (Dan, December 27, 2026): `menu.time` has Pre-made as well (`none` in code: only `PREMADE` meals, and other meals without a stove when too few fit someone), and `menu.kitchen` is a full kitchen, a microwave only or nothing (`heatFor`, `NO_HEAT` and `MICROWAVE` in src/data/mealtimes.ts). A new meal that needs no stove goes in one of those lists. Ready-made food is a kind, never a brand, and reheated to 165 F.
- Toppings and add-ons (Dan, December 27, 2026: for ALL foods, meals, snacks and drinks): src/data/addons.ts, src/lib/addons.ts, src/components/AddOns.tsx. After a food that says too little is logged, `AddOnAsk` asks once what was on it: taps, search or a scan for each. A new kind of food is one entry in ADDONS. They are kept on that food (`adds`, with its own numbers in `base`), and `own` means they made it, so only the parts count. After two times "Nothing else" we stop asking about that food. Log a meal asks the same before saving. Under 18 only the names are kept.
- Food prices and the weekly limit (Dan, December 21, 2026): src/data/prices.ts, src/lib/prices.ts, src/components/FoodCost.tsx (on `/ahead`), PriceSheet.tsx (tap a price on the shopping list) and MoneyCheck.tsx. Dollars for 100 g you can eat: `BLS` and `USDA` come from public lists on Credits, `OURS` is our own estimate. A new ingredient needs a price, and a test fails without one. Always say "about" or "estimate". A price of their own store (`food.prices`) goes before ours everywhere. `food.limit` is dollars a week, a shorter week gets its part, and the shakes count. `fitLimit` swaps the dearest meals the app chose, never one they picked and never by planning less food; `swapIdeas` says what to swap. On the first Sunday of the month the check-in asks how money is (`food.money`), and `thrift` makes cheap meals come first until they change their budget answer. Prices are shown at every age.
- Family (Dan, December 21, 2026): `/family`, src/pages/Family.tsx, src/lib/family.ts, `food.family`. First name, age, allergies and how they eat, only on the phone, never sent. Dinner is shared on the weekdays they pick (`eatersOf`), and `allCan` leaves out a whole meal when one person can not have it, also one they picked before. Everything that cooks, buys or prices a planned meal goes through `toCook`, `menuNeeds` and `weekCost` with the family in it. A shared dinner is never a leftover. Portions by age (`usualPortion`) are a first guess they can change. `careFor` has the choking, honey and spice notes for small children. Never calories, weight or scores for anyone in the family.
- Send my list (Dan, December 21, 2026): src/components/SendList.tsx on the shopping list, `listText` in src/lib/food.ts, stores in src/data/stores.ts (one line each). Share, copy, or open a store with the list copied. Only plain links, no paid links. `food.store` remembers their store, and "Find each thing" opens that store's own search for one food after a tap (`find`), never the whole list. Cart filling (checked December 2026): Kroger can (below), Instacart needs a key, and Walmart, DoorDash and Uber Eats have nothing for us. Paying always happens at the store. Never say otherwise.
- Kroger cart (Dan, December 31, 2026: "Let's do the Kroger thing"): `/kroger`, src/pages/Kroger.tsx, src/lib/kroger.ts, server/src/kroger.ts. They sign in on Kroger's page, pick a store, check what we found for the list (change, amounts, leave out) and add it in one tap. Always skippable, never orders or pays, and never say it does. OFF for everyone while `KROGER_LIVE` is false; `/#/kroger?test=1` switches it on for one phone. To go live: Dan's yes, `KROGER_LIVE = true`, a line in TOPICS (help.ts) and in UPDATES, and TESTING.md. The Kroger key is locked by our server and lives in localStorage `muscle-kroger`, never in the store or a backup. A key that comes back without the random word this browser asked with is never used (`takeKey`); on an iPhone home screen app they may have to copy a code over. The two Kroger secrets are only at Cloudflare. We never pick a product with an allergen or against the diet of anyone in the family (`against`), but a name says little, so always say to check the label. 'unsure' means the answer got lost: never send again by itself, because Kroger adds everything twice. Prices by themselves (Dan, January 1, 2027: "immediately start a search for the item and find the price for all of it"): src/components/KrogerPrices.tsx and KrogerBits.tsx, `seeProducts`. After they pick a store, without signing in, the shopping list shows Kroger's price for everything and the total, and "Add anything" shows products while they type. Kept 6 hours on the phone, `food.kroger.quiet` hides it. Our own estimates stay for everyone without a store. A Shopper's Card or phone number for discounts belongs to their Kroger account: never ask for it. Home store (Dan, January 1, 2027): "Where do you shop most?" on the shopping list, Kroger first. `food.store`, src/lib/homestore.ts: prices they typed stay with the store they typed them for. Only Kroger gives prices and aisles to apps like this one. "Another store" lets them type any name (Dan, January 1, 2027): src/lib/findstore.ts, src/data/morestores.ts, src/components/StoreFinder.tsx. A name of the Kroger family leads to real prices, a known store to its own site, anything else is kept as typed (`my:` in `food.store`) with a map and a web search after a tap. We connect only to what a store opens to apps, never to its inside systems. Never read prices off the site of another store: their terms forbid it (H-E-B says so in words). "I am in the store" (`walk`, `Walk`) puts the whole list in order of the aisles. Kroger gives aisle numbers and no floor plan, so never call the strip a map of the store.
- Watches and bands (Dan, January 2, 2027: "it's more exact, and you can keep the exact time they slept"): `/tracker`, src/pages/Tracker.tsx, src/lib/tracker.ts, src/components/TrackerSync.tsx, TrackedNight.tsx, server/src/tracker.ts, `store.tracker`. The first one is the Google Health API (every Fitbit and the Pixel Watch; the old Fitbit Web API is gone). OFF for everyone while `TRACKER_LIVE` is false; `/#/tracker?test=1` switches it on for one phone. Nights go into `store.checks` with `by: 'google'`, `hours` to the minute (`okHours`, `hoursText` and `exactText` in src/lib/sleep.ts), so every sleep page follows. What people typed always wins (`nightsInto`), and a night they change is theirs (`setCheck` drops `by`). A short night of the watch changes nothing by itself: `isBadDay` skips it until they answer the question in the daily check (`asksFirst`, `ok`). By hand always works, with no watch and at every age (Dan, January 2, 2027: "give people chance for a manual input"): "Type in a day" on the same page, which is open for everyone while connecting is hidden. The night goes into `store.checks`, heart rate, HRV and steps into `store.numbers` (`NUMBERS`), `seenDays` puts typed before measured, and Disconnect never touches what they typed. Bedtime and wake time count to the minute (`hoursBetween`). What a watch sends never counts for the streak. Heart rate, HRV, steps and workouts get no scores and are never compared with other people, and a workout of the watch is not logged. Regular heartbeat and walking all day (Dan, January 2, 2027: "track heart rate and walking all the time", "track their regular heartbeat and stuff like that for fitness"): src/lib/heart.ts, src/components/Heart.tsx, src/data/heart.ts (sources), for typed and measured numbers alike and worked out each time, never saved. `regularOf` takes the middle of 30 days, from 5 days on. Clearly faster this morning (`up`) asks for a shorter workout on Plan and on the page (`asksHeart`, `heart` in the daily check), and nothing changes without a tap. `paceOf` gives an easy and a hard heart rate for cardio, only from 18, never while the health check says to see a doctor first. Without a watch people tap along with their pulse (`pulseOf`). The day of a watch is 48 half hours (`beats`, `walk`), kept for 14 days (`KEEP_LINES`). It is not live: new numbers come when the app opens. Never name an illness. A doctor should read the words before launch. Under 18 (or no age): a parent's yes first, and only the times of the night are asked for and kept (`careful`). Disconnect takes the permission away at Google and deletes what it brought, or keeps the hours. The locked key is in localStorage `muscle-tracker`, never in the store or a backup. To go live: Dan's yes, Google's review, a lawyer for under 18, a line in TOPICS and UPDATES, and TESTING.md. A second maker gets its own paths in server/src/tracker.ts and answers in the same shape (`Read`).
- Moving up a level (Dan, December 21, 2026): src/lib/levelup.ts, src/components/LevelOffer.tsx on Progress and in the Sunday check-in. `levelOffer` is the one rule for both reasons: "ready" (`READY`: weeks, workouts and 2 big lifts stronger on this level) and "stuck" (big lifts level for 3 weeks). One quiet date (`tuning.quiet.level`) for both, so nobody is asked twice, and `tuning.levelAt` is the day a level began. It shows now and new for training and eating (`levelRows` must say what the code really does) and changes nothing without a tap. Never Advanced under 18.
- What to buy (Dan, December 21, 2026): `/buy`, src/pages/Buy.tsx, src/components/BuyInfo.tsx, src/lib/buying.ts, and the words in src/data/buying.ts: what to look for, the best kind, a cheaper kind that holds up, and what to avoid with the reason. Kinds, never brands or shop links, and no paid links. Every entry names its sources (`BUY_SOURCES`, also on Credits). It also shows on an exercise that needs something they do not have, in "I don't have it", and on their own plan. Big machines name what does the same at home (`AT_HOME`). New equipment needs an entry in one of the two lists, and a test checks it. Recalls change: look at cpsc.gov again when you edit this.
- Running with a vest (Dan, December 25, 2026: "Adults only for now"): `/vest`, src/lib/vest.ts, src/components/VestCard.tsx, `store.vest`. Never shown under 18. Only for people who own a vest and turn it on. Never ankle or wrist weights, never on race day or in the week before a race. At most 10% of body weight or 20 lb, from age 51 walking first and 5% for running. Weight and time never go up in the same week, and every fourth week is off. A sports doctor still has to read it before launch.
- Pieces of snacks and desserts (Dan, December 24, 2026): src/data/pieces.ts says what one is (brownie, cookie, bowl) and how many are in a serving; every new snack or dessert needs a line, and a test checks it. src/lib/pieces.ts and src/components/HowMany.tsx ask how much (a quarter, half, 1 whole and up) with the estimate for one whole. Every logged food keeps its `piece`, so src/components/Logged.tsx can lower, raise or remove it and the day follows. "Add something else" (src/components/SomethingElse.tsx, src/lib/something.ts): search, scan, label photo or typed, with the food it looks like as an estimate they choose to use. Typed ones have `noSize` (no weight is ever shown) and `noKcal` when nobody knows the calories: it says not counted.
- Still in testing (Dan, December 22, 2026): src/components/Testing.tsx on the first page, in Settings and next to Google Calendar. `/feedback` (src/pages/Feedback.tsx, src/lib/feedback.ts) keeps problems, ideas, exercises and recipes in `store.notes` on the phone. Only the person shares them, with nothing about the person in it. No email address in the app: Dan still has to choose where notes should go.
- "We fixed it" (Dan, December 23, 2026): a note gets a random code when it is shared (`Problem K7M2QXA: ...`). When someone sends such a note, fix it, then add `{ "code": "K7M2QXA", "say": "one plain line about what changed" }` to src/data/fixed.json in the same update. The phone with that note then shows src/components/FixedCard.tsx and the note is off their list (src/lib/fixed.ts). Add the code only when it is really fixed. "Not right yet" gives the note back with a new code. There is no server in it, so notes still only arrive when people share them.
- Scale numbers (Dan, January 1, 2027: "fat percentage, BMI, visceral fat and other things", typed in "because not everyone has scales like that"): `/scale`, src/pages/Scale.tsx, src/lib/scale.ts, src/data/scale.ts, `store.scale`, and src/components/ScaleTrend.tsx under the weight trend on Progress. One form with weight and up to 11 numbers, every box optional. The + button on Plan goes straight to it (Dan, January 2, 2027: "just so it's not going straight to weight"), called "Weight and more", and Save goes back to Plan (`?from=plan`). ⇄ switches a number between percent and weight and is remembered (`scaleFlip`). BMI is worked out from each weigh-in from age 20, and a typed one goes first. Shown with Spans, the average of 7 days as the line, because one reading can be far off. Nothing in the plan, the goals or the badges reads these numbers: never make one a goal or a score. `typicalFor` says what is common, only from a source on Credits and never under 18; `adult` numbers are not shown under 18 at all. BMR is hidden for people who hide numbers. A new number is one line in SCALE_NUMBERS. Nothing connects to a scale yet, and the app says so. A way that fills them in later must call `setScale` and still let people check and type. The wording still needs a doctor's review. From a screenshot (Dan, January 2, 2027): src/components/ScalePhoto.tsx and src/lib/scaleread.ts fill the form from a screenshot of any scale's app, read on the phone with the same reader as food labels. Names, never brands: another word for a number is one change in `NAMES`. What is not clear stays empty, and nothing is saved before the person taps Save.
- Measuring: src/data/measure.ts has the steps and the place of the tape on the figure for every body part and the waist (src/components/MeasureHow.tsx).
- Personal bests (Dan, December 22, 2026): src/lib/best.ts and src/components/Best.tsx. People set their own first weight, and it stays for the next sets (`nextSet` in src/lib/session.ts). Before a set they see what there is to beat, and the moment they beat it the app cheers. It never asks for more reps than the range, a heavier weight still only comes from the offers in src/lib/coach.ts, and it is quiet on tests, lighter days, deloads and after a bad night. Light steps and sets nobody confirmed never count.
- A break from gaining (Dan, December 31, 2026): `breakOffer` in src/lib/weekcheck.ts. In the Sunday check, adults who gained for 6 months (at least 2%) or are 10% heavier are asked if they want 4 weeks at the same weight, or to stay there. It counts from the first weigh-in, or from the last break or non-gaining goal. The calories of the break use the weight of today. A no is kept for 12 weeks (`quietWeeks`), and the other offers go on. Never under 18, and never for someone who is still too light for their height. After any time at maintenance the scale is not judged for 2 weeks.
- Sleep over time (Dan, January 1, 2027): the sleep card shows This week, the month, the year and Total like weight does (`Spans` with `average`), always as the average hours a night. `sleepWord` in src/lib/sleep.ts says if that is good for their age, from 3 nights on. Kind words only.
- Projected path (Dan, December 22, 2026): src/lib/path.ts, saved in `store.path`. A line for body weight at the middle of the target range, shown on Progress for adults who gain or lose on purpose (never under 18, never for the same weight). The Sunday check looks at it without a word (src/components/WeightCheck.tsx): ahead means a new path from where they are, behind means the same path and the normal offers. It never moves back, and the pace never leaves the safe range. Each lift shows its next heavier weights with `liftPath`, which uses the real progression rules, for every age.
- Changing a workout while it is going (Dan, December 23, 2026): src/lib/midway.ts, src/components/MidWorkout.tsx, "End early" and "Add time" at the top of gym mode and in the list view. Ending early keeps the plan and the logged sets, and puts the blocks they leave out in `ended.rows` of the session, which `pending` and the partner turns pass over. It is not `missed` for set suggestions. Adding time gives more rounds of what is left (at most 5 sets an exercise, never on a try at a max) or new small exercises for today's muscles, measured to the minutes. Extra sets are marked `more` on the exercise and never judged (`askedSets`). The clocks wait while they choose.
- Kettlebells (Dan, December 23, 2026): a tab of their own in every exercise finder (`FINDER_TABS` in src/lib/picker.ts). A complex is a row of the rotation grid with only kettlebell moves and `moveSec: 0` (`setComplex` in src/lib/grid.ts, `complex` on a `DBlock`): one bell for all, so the lightest weight in the row counts, 6 reps a move, rest after the row. It is marked `lighter`, so saved weights never change. The new moves have no clip or video yet, only a YouTube search. "Belt to overhead" is the move Dan described.
- `extra: true` on an exercise (src/data/exercises.ts) means it is in the library, in search and offered as a swap, but the app never plans it by itself. `few: true` is for moves so hard that 3 to 5 reps are plenty (Nordic curls). `power: true` marks the explosive lifts (power clean, hang clean, power snatch, clean and jerk; Dan, December 24, 2026): 3 to 5 reps, fewer reps on the way to a max, first in the workout, only when people add them, never as a swap for another lift. Every animation of the 3D figure is in the app (Dan, December 25, 2026: "everything in being all the workouts"): 57 lifts were added as `extra`, with `inner thighs` as a muscle of its own and new gear nobody is assumed to have (sled, decline bench, preacher bench, hip machine, assisted pull-up). The mountain climber, farmer's carry and sled push are timed in seconds. On the assisted pull-up more weight means more help, so no weight is kept. Cardio has no sets, so it has its own list at the bottom of the Exercises tab (src/data/cardio.ts), and a test checks that no clip is left without a place.
- Goals and the year in review (Dan, December 31, 2026: "a year in review of all the goals that they set and which ones they've accomplished and which ones they're getting to"): src/lib/mygoals.ts, src/components/Goals.tsx, `/goals`, `/year?y=2026` (src/pages/Year.tsx), `store.goals`. Not the same as `profile.goal`, which is the eating and training plan. New people set goals as the last step after the quiz (`/goals?first=1`, can be skipped), everyone else is asked once on Plan. How far a goal is, is always worked out from the logs (`standing`), never saved; only goals in their own words are ticked by hand. In January and February Plan offers the look back at last year (`reviewDue`, answers in `planner.asked` as `review:` and `reviewlater:`), as things stood on December 31, and then new goals. An open goal goes on into the new year (`carryOn`) or they let it go: never call it missed or failed. A goal set from October on is for the next year. A goal never changes the plan, and never asks for more workouts than the plan has. Under 18 there is no goal for body weight or for a weight on the bar (`kindsFor`), only for beating their own past; under 14 only workouts, weeks, reps and own words. A body weight goal stays at a healthy pace (`weightRoom`). Nothing is shared or sent. A new kind is one entry in `KINDS`, with its rule in `standing`.
- Extra workouts for a goal (Dan, December 31, 2026: "help them achieve those goals with certain workouts they can implement into their schedule once in a while", "if that goal isn't on track with what you have already planned"): src/lib/goalhelp.ts, src/components/GoalHelp.tsx, `planner.boosts` (day and goal id, everything else is worked out again). `paceOf` says if a goal is behind: clearly under the pace after 2 to 4 weeks, or its exercise was not in the last 2 weeks. `helpFor` is what helps: practice of that exercise with 2 small ones (`helpWorkout`), an easy run, walk, ride or swim for a goal in their own words, or one more workout. Never for body weight (food and the Sunday check do that). Always an offer: they pick the day, one card on Plan at most every 2 weeks (`QUIET`) and "Help me get there" on `/goals`. At most one a week, never in a deload week, on a holiday, around a game, in season or for someone who stopped training, and at least 1 real rest day stays (2 under 18). Under 14 only the easy run, walk, ride or swim, on a rest day. It is the second workout of that day, marked `lighter` so normal weights never change, and it is never missed.
- Once a year, from the first Sunday after the anniversary, the Sunday check-in shows their answers and asks "Has anything changed from these?" (src/components/YearlyCheck.tsx).
- Workouts are saved to localStorage after every set (store.sessions), including the rest timer end time. Target weights always come from what the user owns (src/lib/loading.ts); never show a weight they cannot load.
- Rotations: the app's own workouts group 3 or 4 exercises for different muscles (src/lib/rotation.ts). One set of each, 20 seconds to move, 90 seconds of rest after a round, then back to the top until every set is done. A rotation is a circuit block, and on screen it is called a rotation. See "Workout picks and rotations" below.
- Show a short "Why this?" note next to every target or weight the app picks.
- The site runs without Claude (Dan, December 23, 2026): nothing at runtime, on a schedule or in a deploy may need a Claude session. RUNNING.md lists what runs by itself and what needs a person or a paid service. Keep it up to date.
- Law and health rules (Dan, December 23, 2026): the ages for creatine, protein powder, caffeine and alcohol, and stopped ingredients, are in src/data/rules.json (read through src/lib/rules.ts), so Dan can change them on GitHub without code. A test only lets them get stricter. `.github/workflows/rule-watch.yml` runs tools/watch on the first Sunday of the month: state bills (LegiScan, needs the `LEGISCAN_KEY` secret), FDA rules, recalls and the pages in tools/watch/sources.json. It writes public/checks.json (shown at `/checks`, linked from Credits) and opens a GitHub issue. It never changes a rule. A new rule that follows a law belongs in rules.json.
- When they like to train (Dan, December 23, 2026): `profile.trainTimes` (morning, afternoon, evening, night, or `any`, which stands alone), src/lib/traintimes.ts. Asked in the quiz and shown above the times in the Sunday check-in and in Workout times (src/components/TrainTimes.tsx). Not answered means any time. A new answer moves the usual time (`prefs.startTime`) only when it does not fit (`changed` in src/store.ts). `findSlot` and `findSlots` in src/lib/freetime.ts look in the parts they like first, and in the rest of the day only when those are full. Up to 3 free times show as chips (src/components/TimeChips.tsx). A time they set themselves always wins.
- "I'm at the gym" (Dan, January 1, 2027): src/lib/atgym.ts, src/components/GymButton.tsx, the big button of today's workout on Plan. `/workout?go=1` opens the start screen at once (also the Android app shortcut), or goes back into a workout that is going. The health check still comes first. It never uses location, works at every age, and never starts a clock by itself. On a rest day it is an extra workout; on a holiday, and under 14 on a rest day, the app asks first. People who train only at home read "Start workout". Noticing by itself that someone arrived waits for the app in the stores.
- Calendar button (Dan, January 1, 2027: "make the calendar easier to access"): `CalendarButton` in src/components/ui.tsx. `Screen` puts it at the top right of every tab in `TABS`, never on the pages under them. The calendar leads back to the tab they came from.
- My calendar (Dan, December 24, 2026: "all their stuff plus Muscle stuff in the Muscle calendar", never the other way around): `/calendar`, src/pages/Calendar.tsx, src/components/MyCalendar.tsx, src/lib/mycal.ts. Their events come in by hand (`planner.mine`, once or every week) or from an .ics or .zip file of Google, Apple or Outlook (`planner.file`, 8 weeks, read on the phone, a new file replaces the old one, a nudge after 6 days). `busyOf` gives the busy times that free workout times, clashes and bedtimes use. Their events get reminders (kind `event`), and the server only ever sees `{event}`. Live links (Dan, December 24, 2026): `planner.links`, src/lib/callinks.ts, src/components/LinkCalendar.tsx and LinkSync.tsx. They paste the private link of Google ("Secret address in iCal format"), Apple (Public Calendar) or Outlook (ICS) once, and it is read again when the app opens, when they come back to it and every 5 minutes while it is open. Only our server can open those links (server/src/calendar.ts), only for the addresses in server/src/calhost.ts, and it keeps nothing. An event in a file and a link shows once. Everything from our server is hidden while `SERVER` in src/lib/pushsync.ts is empty. Never say it is instant. Every calendar they added, linked or from a file, can be removed at every age (Dan, December 26, 2026): src/components/RemoveCalendar.tsx, a Remove button that asks first and says what leaves. Only our copy goes, never anything in Google, Apple or Outlook.
- Games in their calendar (Dan, December 24, 2026: adjust workouts and food "whenever you see sport dates coming up"): src/lib/gamedays.ts, src/components/GameCard.tsx on Plan. `looksLikeGame` reads the titles on the phone, up to a week ahead, and we ask "Are you playing in this?" first, because a family calendar has games of others too. Then it offers to move lifting off the day of the game and the day before (`gameOffer`), and gives food tips by time on both days (`gameFood`, never different calories). This is the one way a sport can move a workout, and only after a tap. Games typed in the sleep schedule count without asking. Answers are in `planner.asked` (`mygame:`, `notgame:`, `gamemove:`).
- Calendars, links and reminders are for everyone, never only for adults (Dan, December 24, 2026: ages 14 and over must be able to do it). Phone tests check it at 14. The "Connect Google Calendar" button (`GoogleConnect` in src/components/AutoCalendar.tsx) is always on My calendar and in Settings until it works, whatever calendar they picked.
- Muscle App calendar in Google (Dan, December 24, 2026): the app asks only for `calendar.app.created`, a calendar of its own, which needs no Google review. It can not read their calendars; never ask for more. `openCalendar` in src/lib/google.ts makes it, `planner.gcal` keeps its id. In it go workouts (`syncEvents`), typed events and the food plan (`calendarExtras` in src/lib/calextras.ts, no calories, `planner.gx`). Imported events stay out: Google already shows them. One yes (`planner.autoCal`, off by default) and no button after that: ticking it saves this week and next week, and `AutoSync` on the Plan tab saves whatever differs. Signed out, it waits for a tap, and after a failed sign-in it offers Try again. The plan is always saved, also when Google does not answer. Google ends a sign-in after an hour and we keep no key, so this only happens at a tap, never with the app closed. A second phone without the backup makes its own calendar. Apple and others get a calendar file. Our client ID is public, and no client secret may ever be in this repo. Without an ID, Google users get one Add button for each workout.
- Never use the domain, GoDaddy, website or email of Dan's company for this app (Dan, December 24, 2026).
- Every holiday in the calendar (Dan, December 24, 2026): the smaller ones are in src/data/moredays.ts (date rule, picture, colour, kind), next to the big ones in holidays.ts; src/lib/alldays.ts puts them together. They get a coloured banner in the calendar and on Plan (src/components/DayBanner.tsx), never an off day, badge or look for the whole app. Jewish, Muslim and Chinese dates come from the phone's own calendars. Holi has dates until 2031 and Diwali until 2035: add more to the table. `planner.hideDays` has the kinds they switched off. alldays.test.ts checks dates and contrast.
- Pages for Google's review: public/about.html and public/privacy.html, plain HTML with public/pages.css. They must say what the code really does. Change privacy.html in the same update when the app stores, sends or reads something new.
- Finish one step at a time. Run npm test and npm run build before saying a step is done.
- Commit to git at the end of each step with a clear message.
- A ticked "Done when" box means an automatic test proves it. An open one needs a real phone, a real account or a look by a person: build-status.md lists them.

## Fitness rules (use these numbers)

### Calories
- BMR (Mifflin-St Jeor): men 10×kg + 6.25×cm − 5×age + 5, women ... − 161.
- Activity: 2 to 3 days a week × 1.45, 4 days × 1.55, 5 to 6 days × 1.65.
- Surplus: lean bulk +300 kcal, hard gainer +500 kcal.
- Target gain: 0.25 to 0.5% of body weight a week.
- Weekly check (from the 7-day average weight): under target for 2 weeks, +150 kcal. Over 0.5% a week, −150 kcal.
- Protein: 1.8 g per kg of body weight a day (range 1.6 to 2.2).

### Max bulk (goal: "Gain a lot of weight and a lot of muscle")
Dan's biggest plan: the most calories of the four goals, high protein, lots of carbs. The numbers live in src/lib/nutrition.ts, who can pick which goal in src/lib/goals.ts.

| | Adults (18+) | Teens (14 to 17) |
|---|---|---|
| Max bulk | +600 kcal, 2.2 g protein per kg | +500 kcal, 2 g protein per kg |
| Gain weight | +500 kcal | +400 kcal |
| Build muscle and stay lean | +300 kcal | +300 kcal |

- Protein is capped at 250 g. Carbs are what is left after protein and a quarter of the calories from fat, shown on My plan.
- Target gain is the top of the normal range, 0.5% of body weight a week. The Sunday check offers "Build muscle and stay lean" when it runs faster for 2 weeks (Step 5).
- Teens: real food first. Creatine, caffeine and every other supplement stay 18+.
- Protein powder under 18 (Dan, December 23, 2026: "Kids under 18 can have protein powder", with the parent note only for kids under 14): from 14 anyone can add it, with no switch and no parent step. Under 14 they turn it on first, after a health note and a parent's OK. The question on the Eat tab has Yes and No and is asked once (Dan, December 30, 2026): any answer, or powder in a shake, takes it away for good. People start and stop, so Settings (`PowderSetting`) changes it both ways any time, and under 14 the parent step comes each time it is turned on. From 14 to 17 it is at most 2 scoops a day (Dan, December 23, 2026: "Make sure he can have 2 scoops a day"), under 14 one (`powderCap`), counted over all shakes of the day, and the screen says why (`capText`). Adults have no such limit. Plain whey, milk or pea protein with a third-party seal, and no mass gainers. Our own suggested shakes stay real food until they use powder (`weOffer`, `profile.teenPowder`): adding it to a shake or a Yes to the question says so. The health note (kidney disease, a milk allergy, an eating disorder) is on the question, shows once when they add it to a shake, and stays in Settings. It counts toward the protein goal and never raises it. No shop links, and no claims that a powder builds muscle. The age is `proteinPowder` in src/data/rules.json.
- Any powder counts (Dan, December 30, 2026: "there are a lot of protein powder companies"): src/lib/powder.ts. `scoopsOf` says how many scoops are in a food, from the label first (a lot of protein for its weight), so brands nobody listed count too. The list of brands there is only for names without numbers: add a line for more. `hadPowder` adds up shakes, scans, searches, meals (also in their own words, `textScoops`) and add-ons (`powder` on each). A new way to log food must save `powder` (`entryFor` and `powderPart` do) and say `overWith` when it is over the limit: it is still logged, with the reason. We never offer powder as a tap when no scoops are left. Under 18 a tub in the shake builder always goes in as the powder of our list.
- Everyone who can have powder: protein powder and milk are the first two ingredients, on screen and in the shopping list (`inOrder` in src/lib/shakes.ts). Code: `needsParent`, `powderOk`, `teenPowderOn` and `capPowder` in src/lib/shakes.ts, src/components/TeenPowder.tsx.
- Under 14 there are no goal choices. Under 18 there is no fat-loss goal: a saved one becomes "Build muscle and stay lean".
- **Before launch: a sports dietitian or pediatrician must review the teen version** (calories, the 2 g per kg on Max bulk together with powder, wording and the weekly check).

### Fat loss with muscle (goal: "Build muscle and lose fat")
Quiz goal choices: Gain weight (+500), Max bulk (+600), Build muscle and stay lean (+300), Gain muscle at the same weight (0), Build muscle and lose fat. Teens see smaller numbers, above.
- Calories: maintenance minus a modest 300 to 500 kcal (300 under 2,200 maintenance, 500 from 3,000), never more than 25% of maintenance, never below 1,500 (men) or 1,200 (women) or BMR. No crash diets.
- Protein: 2.2 g per kg (range 1.8 to 2.4), capped at 250 g.
- Loss target 0.5 to 1% of body weight a week. Every 2 weeks, from weekly average weight: under 0.5% a week, -150 kcal (not below the floor); over 1%, +150 kcal (src/lib/nutrition.ts cutCheck; wired up in Step 5).
- Training: 3 to 4 lifting days (full body or upper/lower) built on big compound lifts, plus 2 to 3 cardio days on rest days: zone 2 for 30 to 45 minutes and, when there is room and the user is past the New level, one short interval session (src/lib/cardio.ts). Daily step goal 7,000, +1,000 every 2 weeks, up to 10,000.
- Heavier beginners (New or Beginner with BMI 30 or more) get joint-friendly picks for weeks 1 to 5: incline push-ups, goblet squats, machines, no lunges, and walking, cycling or swimming for cardio. Heavier lifts join from week 6, and the plan page says so.

### Same weight, more muscle (goal: "Gain muscle, same weight")
Adults only: under 18 it becomes "Build muscle and stay lean", because a growing body should gain. In code it is the goal `same`.
- Calories: maintenance. Protein: 2.2 g per kg (range 1.8 to 2.4), capped at 250 g. 3 to 4 lifting days.
- Target: within 0.25% of body weight a week. Two weeks outside it offers 150 kcal more or less, never below the floors for fat loss. If the waist keeps growing, the second offer includes fat loss. If big lifts fall at a steady weight, it offers more food.
- Progress shows "Is it working?" from the waist and the big lifts, because the scale will not move much.

### Workouts
Levels (the app works for all of them):
- New (under 3 months): full body 3 days, machines and simple moves, technique notes on every exercise, add weight every session while it moves well.
- Beginner (3 to 12 months): full body 3 days or upper/lower 4 days, add reps then weight.
- Intermediate (1 to 3 years): upper/lower 4 days or push/pull/legs 5 to 6 days, more sets per muscle.
- Advanced (3+ years): push/pull/legs, one heavy top set plus lighter back-off sets, effort targets (reps in reserve), 4-week blocks ending in a deload.

Days a week overrides the split when they clash. Users can change level any time. Moving up a level is always a question: see "Moving up a level" in the rules.
Rep ranges: big lifts 6 to 10, other lifts 8 to 12, 3 sets each.
After each exercise the user rates it Easy, Ideal or Hard.
Progression: add reps until every set hits the top of the range with Easy or Ideal, then offer more weight (upper body +2.5 kg, lower body +5 kg) and go back to the bottom of the range once the user says yes. The app never raises a weight by itself: the start screen asks "Push week: try 140 lb?" (Step 2E, src/lib/coach.ts). Hard means keep the same weight and offer nothing.
Round every weight to what the user owns (plates, dumbbells).
Skip exercises that hit a sore spot the user listed.
Every 5th week is a deload: same exercises, 2 sets, about 60% of normal volume.

### Shake data
Dan's shake (Hard gainer): 250 ml whole milk, 2 tbsp honey, 40 g ground oats, 2 scoops whey, 2 tbsp peanut butter, 150 g Greek yogurt, 1 tbsp olive oil, 1/2 banana. About 1,180 kcal and 82 g protein.

| Shake | Best for | Recipe | kcal | Protein g |
|---|---|---|---|---|
| Starter | Beginners, small appetite | 300 ml whole milk, 1 scoop whey, 1 banana, 1 tbsp peanut butter | 510 | 39 |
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
- Setup questions at the end of the quiz (save the answers now; Step 7 uses them): which phone (iPhone, Android, other; pre-fill from the user agent); which calendar (Google, Apple, Outlook, none); how to remind (phone notifications, calendar alerts, in app, off); how many reminders (morning plan only, plan plus workouts, everything).
- My plan page: weekly schedule, daily calories, daily protein, each with a "Why this?" note.
- Settings: units, edit quiz answers, reset all data.
- Quiz also asks: units (first), body focus (upper, lower, both: the focus area gets 4 sets per exercise instead of 3), and "Do you play a sport or train outside this program?" with which one. It never asks which days, how many days or how long, and never asks whether to lift on top.
- Reminder question is choose-all-that-apply (phone notifications, calendar alerts, in-app, other with a text box, and Off). Off is exclusive: picking Off clears the rest, picking anything else unchecks Off (toggleMethod in src/lib/reminders.ts). Settings uses the same rule, and the reminder setup uses every option chosen.
- Sports: sport never moves or changes the schedule. The plan and the Sunday check-in ignore it. Only when the person taps "I'm spent today" does the plan change: they say what they did and for how long, that day's workout moves to a free day (or shrinks to 2 sets if there is none), and +200 kcal and +10 g protein are added that day. Two or more tapped Spent days in a week add 150 kcal a day to the next week (src/lib/week.ts, changesPlan). "Log a workout or sport" is only a note: its Fresh, Okay, Hard ("But I could do more"; Dan, December 26, 2026) or Spent never changes the plan. Older Spent logs saved before Step 2D still count.
- Equipment question: "What equipment do you have access to?" (barbell, dumbbells, machines, cables, bands, kettlebells, pull-up bar). "None of these, bodyweight only" is exclusive (toggleGear in src/lib/equipment.ts). Bodyweight exercises are always available: with equipment they are mixed in (push-ups, pull-ups, core, a short warm-up); bodyweight only builds the whole plan from bodyweight exercises. (Step 2D replaces this question with the grouped equipment list, but older saved answers are kept.)
- Choosing "Other" for phone, calendar or reminder app shows a text box and a Connect button (src/lib/connect.ts). Google Calendar really connects when VITE_GOOGLE_CLIENT_ID is set; Apple Calendar, Outlook Calendar and other calendars get a calendar file (.ics with alerts). Always show a clear Success or Failed message, Try again, and "Skip, use calendar file instead". Results are saved in the store and shown in Settings.

Done when:
- [ ] A new user can finish the quiz on a phone in under 2 minutes.
- [x] Refreshing the page keeps all answers.
- [x] Calorie and protein maths has passing tests.
- [x] npm run build passes.

As built: the quiz is src/pages/Quiz.tsx with its questions in src/data/quiz.ts, the numbers are in src/lib/nutrition.ts and src/lib/plan.ts, and everything is saved by one Zustand store (src/store.ts). What is loaded goes through src/lib/migrate.ts and src/lib/sanitize.ts first, so an old or damaged save never breaks the app. New saved data needs a line in both the store and sanitize.

## Step 2: Training

Build:
- Exercise library in src/data/exercises.ts (about 60 exercises): muscles worked, equipment, how-to steps, form tips.
- Program generator that follows the workout rules above.
- Workout page: log sets, reps and weight, rest timer, Easy/Ideal/Hard rating. Save after every set.
- Progression engine and plate rounding, with tests.
- Swap an exercise for one that hits the same muscle, and move a workout to another day, each in one tap.
- Deload every 5th week.

Done when:
- [x] Closing the tab mid-workout and reopening loses nothing.
- [x] Rating Easy at the top of the range earns a heavier weight, offered at the next workout (Step 2E).
- [x] Every target weight can be loaded with the user's own plates.
- [x] Progression and rounding tests pass.

As built: src/data/exercises.ts (the library), src/lib/program.ts (`generateSession`), src/lib/progress.ts (`nextTarget`, one place for progression), src/lib/loading.ts (what they can load), src/lib/session.ts (one workout, saved after every set). An own weight typed on one set stays for the next sets (`nextSet`).

## Step 2B: Gym mode and phone install

A full-screen mode that takes the user through a workout one exercise at a time and tells them what is next. It adds to the Step 2 workout page. Keep the existing log, progression rules, saved data, light and dark themes, US/metric units and all current quiz questions working. Build on what is there (src/pages/Workout.tsx, src/components/RestTimer.tsx, src/pages/Checkin.tsx, src/lib/session.ts, src/lib/week.ts) instead of rewriting it.

**Workout structure**
- A workout is an ordered list of blocks in three parts: warm-up, workout, cool-down.
- A block is one of: straight sets, circuit (2 to 6 exercises rotated for a set number of rounds; a superset is a circuit of 2), or timed (cardio, stretches, planks).
- Each exercise in a block stores its sets or rounds, reps or seconds, weight, rest, and move time (circuits only).
- Convert workouts already saved by Step 2 to this structure. Lose nothing.

**Time settings**
- Add three quiz questions, replacing the single session length question: minutes for warm-up (default 10), workout (default 45) and cool-down (default 5). For existing users, use their session length as the total and fill in the split.
- Also ask: "Should we check these times with you every Sunday?" Save the answer.
- If yes, the existing Sunday check-in also asks how much time they have next week and suggests a warm-up, workout and cool-down split. One tap keeps the default.
- In Settings the user can change the times and choose how long the change lasts: this week only, until a date picked on a calendar, or make it the new default.
- Show the active setting, for example "Busy week times until Jan 4", with a "Go back to default" button.
- When a change has ended, ask in the next Sunday check-in, or at the next app open if they skip it: "Go back to your default, or keep these times?" No answer means the default.
- Fit the workout to the time: drop smaller exercises or rounds first, keep the big lifts.

**The day table**
- Each day is a table. Every set or round is a column, and tapping "Done" fills in the next box. Each exercise can have its own number of columns.
- Users can add or remove set and round columns, and show or hide detail columns: weight, rest, move time, work time, speed and incline, tempo, effort left, notes.
- Show four or five narrow columns on a phone. The rest open when a row is tapped. Hiding a detail column never deletes logged data.
- Every block shows a start time and length, worked out from sets, work time, rest and move time (assume 40 seconds a set). The day total updates on every change.

**Gym mode screen**
- A bar at the top shows Warm-up, Workout or Cool-down.
- Large type: exercise name, set or round number, target reps and weight, two form cues, the clock, and a list of what is next.
- Reps and weight are pre-filled. One tap on "Done" logs the set, saves it and starts the clock. Plus and minus buttons fix the numbers.
- Two clocks: move time between circuit stations (default 20 seconds) and rest after a set or round (default 90 seconds, 2 to 2.5 minutes for heavy big lifts). Buttons for minus and plus 15 seconds.
- A 3-second countdown and beep end the rest. A voice prompt says what is next. Use the browser's speech for now, with voice and beep switches in Settings.
- Clear work and rest signal: a colour change plus the word, never colour alone.
- Buttons: Back, Skip, Do later, Swap, Pause. Skipping carries no penalty.
- Finish screen: sets done, total time, new records, next target weights.

**Warm-up and cool-down**
- Warm-up: easy cardio on equipment the user owns (or marching on the spot), moving stretches for the day's muscles, then 1 or 2 light sets of the first big lift. Light sets never count toward working sets, records or progression.
- Cool-down: slow walking or cycling, then stretches for the muscles trained, 10 to 30 seconds each on a timer.
- Both can be shortened or skipped. Never claim the cool-down reduces soreness.

**Circuits**
- Put the heaviest press or lift first in each round.
- If exercises in a circuit share a main muscle, show a hint, not a block: "These share muscles, so expect fewer reps in later rounds." Offer pairs that don't compete.
- If only the later rounds of a circuit fall short, keep the same weight. Don't lower it.

**Phone install (moved here from Step 6)**
- Installable on the home screen and works offline (vite-plugin-pwa). The site is served from a subfolder on GitHub Pages with hash routing and a relative base, so set the start URL and scope to match.
- Ask the user to install before the first workout. iPhone: show "Share, then Add to Home Screen" with pictures. Android: show an install button.
- An installed iPhone app does not share data with Safari. Add a simple export and import of all data now, so nobody loses what they entered in Safari.

**Phone limits to design around**
- Use the Screen Wake Lock API in gym mode and request it again when the app returns to view. If it isn't available (installed iPhone apps need iOS 18.4), tell the user to lengthen Auto-Lock.
- Store the time each clock ends and work out the time left from it. Never count ticks, because timers stop when the phone locks.
- Don't promise alerts while the phone is locked.
- iPhone browsers can't vibrate the phone. Use vibration on Android only.
- Set `navigator.audioSession.type = "transient"` where supported, so beeps don't stop the user's music.
- Call `navigator.storage.persist()`.

Done when:
- [x] A 4-exercise, 3-round circuit runs from warm-up to cool-down using only "Done" and the timers.
- [x] Closing the app mid-rest and reopening shows the right exercise and the right time left.
- [x] Adding a round adds a column and updates the day's total time.
- [x] A time change set until a date ends on that date and asks whether to go back to the default.
- [x] Workouts logged in Step 2 still show correctly.
- [ ] The site installs to a phone home screen and a whole workout works in airplane mode.
- [ ] Dan has checked on a real phone that the screen stays on and the prompts don't stop his music.
- [x] Tests cover block timing, circuit order, clock recovery and time settings. All tests and the build pass.

As built: src/lib/blocks.ts (blocks, times, fitting to the minutes), src/lib/gym.ts (steps and clocks, all from saved end times), src/lib/timeset.ts (time settings), src/components/GymMode.tsx, DayTable.tsx, RestTimer.tsx and InstallCard.tsx. Real phones still have to show that the screen stays on and music keeps playing (TESTING.md).

## Step 2C: My own plan

Three ways to start: "Make me a plan" (Step 2), "Build my own" and "I already have one". All three save the same block structure from Step 2B.

**Build my own**
- Pick a day, search the library, add exercises, drag to reorder, drop one exercise onto another to make a circuit.
- Every drag action also has a button version (move up, move down, add to circuit).

**I already have one**
- Paste text or upload a spreadsheet (.xlsx or .csv). Read it on the phone and never upload it anywhere. Use a maintained spreadsheet reader with no known high-severity security issues, and load it only when needed.
- Always show a review screen of what was understood. Save nothing until the user approves it.
- Never commit a real person's plan file to the repo. Write made-up plans for tests.

How to read a plan:

| In the plan | Result |
| --- | --- |
| One tab or heading per day | One workout per day |
| "3 × 8–10" | 3 sets, 8 to 10 reps |
| "85 lbs/hand" | 85 lb in each hand |
| "Normal 10-rep wt" | Blank, asked at the first set |
| "15–20% lighter than Mon" | Worked out from Monday's logged weight |
| "A or B" | User picks one, the other becomes the one-tap swap |
| "Warm-up" rows | Warm-up part |
| "Rd 1" to "Rd 4" columns | A circuit with that many rounds |
| "25–30 min", speed, incline | A timed cardio block |
| Notes | Kept on the exercise card, on the phone only |

- After import, ask: "Do you do any of these back to back?" and offer to add a warm-up or cool-down to days without one.

Matching exercise names:
1. Tidy the name (DB = dumbbell, KB = kettlebell, set bracketed notes aside).
2. Match on name or a known nickname, with the same equipment. Keep nicknames in the exercise data file.
3. Close match only: show it and ask. Never swap silently.
4. No match: keep it as the user's own exercise, which can be logged and timed.

Also add these to the library: machine row, kettlebell around-the-world, kettlebell side swing, kettlebell side bend, seated kettlebell pass, kettlebell toss, incline front raise, one-arm reverse-grip pushdown, single-arm pushdown, weighted plank, neutral-grip pulldown, reverse cable curl, reverse cable fly.

Done when:
- [x] A made-up 5-day spreadsheet with every pattern in the table imports correctly after review.
- [x] A plan can be built and reordered with buttons only, without dragging.
- [x] An unknown exercise is kept, logged and timed.
- [x] Imported and self-built plans run in gym mode.
- [x] Import and matching tests pass. All tests and the build pass.

As built: src/lib/planparse.ts (reading text and sheets), src/lib/exmatch.ts (matching names), src/lib/plandraft.ts (the plan on its way in, buttons and dragging, running it), src/components/PlanImport.tsx (the review) and src/pages/MyPlan.tsx (`/mine`, building). Spreadsheets are read on the phone and the reader loads only when needed. Tests use made-up plans only.

## Step 2C fixes (do these before Step 2D)

Found while testing the import with a real-world style spreadsheet. Fix all of them, with a test for each, using made-up plans only.

1. **Headers with extra words.** "Target Sets × Reps", "Target Weight", "Planned Reps" and "Form Notes" are not recognized, so every exercise loses its sets, reps and weight. Match headers by the words in them. "My Weight" and "Actual Weight" are logging columns: ignore them when blank and never let them replace the target weight. "Set 1", "Set 2", "Done" and checkbox columns are ignored.
2. **Only rows under the header are exercises.** When a tab has a row starting with "Exercise", skip everything above it: titles, subtitles, tempo lines and progress counters. Skip checkbox symbols, totals and "Items". Never invent 3 sets for a title.
3. **Tabs that are not a workout.** Leave a tab with no exercise table (overview, rules, how-to) out by default and say so: "Skipped: Overview. Tap to include." Every row and every day on the review screen gets a "Leave this out" button.
4. **More ways to write sets and reps:** "3–4 × 15–20" (use the lower number of sets, or the number of "Rd" columns in a circuit), "3 × 10 / arm", "/ side", "/ dir", "2 light × 12–15", "3–4 rounds", "3 x AMRAP" and "3 sets to failure" (as many clean reps as they can). Today "AMRAP" ends up inside the exercise name.
5. **More ways to write weights:** "80–85 lbs/hand" (start at the lower number), "Up to 85 lbs" (a limit, not a start), "Moderate KB" and "Normal KB wt" (blank, asked at the first set). A bare number at the end of a pasted line, such as "Bent over rows 4x8 135", is the weight.
6. **Speed and incline ranges:** "3.0–3.5 mph, 10–11%" in a weight column belongs to the cardio block.
7. **"Day" column in a .csv.** A sheet with Day, Exercise, Sets, Reps and Weight reads "Monday" as the exercise name. Use a Day column to split the rows into days.
8. **A lighter day is not lighter.** Monday bench at 135 lb, then "15–20% lighter than Mon" on Thursday: once Monday is rated, Thursday shows 135 lb instead of about 110 lb, because saved progress replaces the plan's weight (toSession in src/lib/plandraft.ts). The lighter weight must always win on that day, and that day must never change the target for the heavy day.
9. **Swapping back forgets the plan's weight.** Swap barbell bench for dumbbells and back: 135 lb becomes 80 lb. Swapping back restores the plan's sets, reps and weight.
10. **Weight for equipment not ticked in the quiz.** A 35 lb kettlebell swing in the plan becomes 0 lb. Keep the plan's weight and ask once: "Do you have a 35 lb kettlebell?" Yes adds it to their equipment.
11. **Fewer questions.** Treat these as exact matches: plural and singular ("Cable Crunches"), word order ("Triceps Overhead Extension"), and "Flat DB Bench Press", "Seated DB Military Press", "Heavy DB Shrugs", "Wide-Grip Lat Pulldowns". Still ask when it could be a different exercise. Suggest only exercises that use the same equipment first.
12. **Holds are timed.** Show planks in seconds, not reps, on the review screen and in gym mode, and start a new plank at 20 to 30 seconds, not 8 to 12.

Done when:
- [x] A made-up spreadsheet with an overview tab, title rows, "Target Sets × Reps" style headers, checkbox columns and "Rd 1" to "Rd 4" imports with the right sets, reps and weights, and asks no more than 5 questions for 40 exercises.
- [x] After a rated 135 lb Monday bench, a "15–20% lighter" Thursday shows about 110 lb and leaves Monday's target alone.
- [x] All tests and the build pass.

As built: all 12 are fixed, each with a test named after its number in src/lib/planfixes.test.ts.

## Step 2D: Equipment and the start screen

Needs Step 2C. Keep the manual "Done" mode, all saved data and the current quiz working. Do not copy RackCoach's design, sounds or wording.

**Start screen.** Tapping Start opens one short screen with the warm-up and cool-down choice, then today's weights. Last answers are pre-filled, so it takes one or two taps. Steps 2E and 2F add their questions to this same screen.

**Equipment questions: never assume**
- Today, ticking "Gym machines" makes the app plan an "Easy bike" warm-up, and the cardio plan names bikes, rowers and incline walks without asking. Fix that: nothing is planned unless the user said they have it.
- Ask in groups of clear yes or no chips, with "Select all" and "None of these" in each group. First ask where they train: Full gym (everything ticked, they untick what is missing), Home, or Both.

| Group | Items |
| --- | --- |
| Free weights | Barbell and plates, dumbbells, kettlebells, EZ curl bar |
| Benches and racks | Flat bench, adjustable bench, squat rack, safety bars, sturdy box or step |
| Machines | Each kind the exercise library uses, such as leg press, chest press, lat pulldown, leg curl, leg extension, row machine, plus cable machine |
| Cardio | Exercise bike, outdoor bike, treadmill, rowing machine, elliptical, stair climber, jump rope, pool |
| Body and bands | Pull-up bar, dip bars, resistance bands, ab wheel |
| Running weights | Weighted vest, ankle weights (ask how heavy) |

- Tag every exercise, warm-up, cool-down and cardio option with exactly what it needs. A bench press needs a bench, and a barbell squat needs a rack.
- If something is missing, use the closest thing they do have. Cardio falls back to brisk walking or marching on the spot.
- Running weights: only a vest is used, for adults (see "Running with a vest" in the rules). Ankle weights are only saved and never used for running.
- People who already finished the quiz keep their answers and get one card: "Tell us what else you have." Until they answer, use no-equipment cardio and warm-ups.
- Settings, then Equipment, shows the same groups. Changing it updates future workouts and never past ones.

**Warm-up and cool-down choice** (every time a workout starts)
- "What are you doing today?" Full workout (default), Skip warm-up, Skip cool-down, or Just the main workout. Show the total time next to each choice.
- If a warm-up or cool-down is included, list the equipment it uses, for example "Easy bike", and ask "Do you have these available right now?" Yes, or tap the ones that are missing. Swap each missing one for something that needs no equipment, such as marching on the spot, a brisk walk or moving stretches. This changes today only, not the saved equipment.
- Don't ask about equipment if nothing in those parts needs any.
- Skipping the warm-up drops the cardio and stretches but offers "Keep the light sets of your first big lift? About 2 min." Yes is the default for heavy barbell lifts.
- The choice is for today only and never changes the default times. No guilt messages. A skipped part never counts as a missed or unfinished workout.
- In gym mode, a "Skip to main workout" button shows during the warm-up, and "Finish now" shows once the main workout is done, for people who run short of time.

**Set your weights before you start**
- Next, show one list of today's exercises with sets, reps and weight already filled in. Use the user's set weight (the one they last chose or used), or the app's estimate the first time, marked "Our guess. Change it if you know better."
- Plus and minus buttons on every number, only weights they can load. "Looks good" accepts the whole list in one tap. The user's number always wins and becomes their set weight.
- Gym mode uses these numbers without asking again.
- Save the plan and what they really did separately for every set.
- After the workout, the finish screen has "Change what I did" for sets, reps and weight. Finished workouts can be fixed later too. Any fix updates the next targets, records and suggestions, and never changes the original plan numbers.

**Pick your rest days on Sunday** (src/pages/Checkin.tsx, src/lib/week.ts)
- Show the Sunday check-in to everyone, even with no sport and no weekly time question.
- Ask: "What days are you available this week to work out?" Show the seven days, all available unless rest days were picked before. Tap a day to make it a rest day. "Same as usual" is one tap, and "Make these my usual days" saves the choice.
- The week strip at the top of the Workout page and on the Plan page always shows all 7 days, Monday to Sunday, each with its workout, "Cardio" or "Rest day" (src/components/WeekStrip.tsx). Never skip a day.
- If the days they are available don't block any workout, the usual days stay exactly as they are.
- Move the workouts to the open days and show the new week before saving. Keep the same number of workouts if they fit. Avoid training the same muscles two days in a row, and say so when it can't be avoided.
- If there are fewer open days than workouts, offer: "Fit your week into 2 workouts" (keep the big lifts from every workout, drop smaller exercises) or "Just do the first 2". Never count the dropped ones as missed.
- Suggest at least 1 full rest day. If they pick none, say why rest helps, then let them choose.
- Works the same for their own imported or built plan. Cardio days move too. Sport days are never used.
- The change is for that week only, with "Make these my usual rest days". They can also change a rest day in the middle of the week from the Plan tab.

**Already lifted today** (src/components/ActivityLogCard.tsx)
- Bug to fix: the "Log your sport" card filters out lifting, and people who only lift never see the card. Rename it "Log a workout or sport", show it to everyone who works out, and always include Lifting.
- Picking Lifting asks what they trained (Full body, Upper, Lower, Push, Pull, Legs, or pick muscles), minutes, and Fresh, Okay, Hard or Spent (a note only: it never changes the plan). Adding exercises, sets and weights is optional.
- If a workout is planned that day, ask: "Does this count as today's workout?" Yes marks it done, and it never shows as missed. No moves today's workout to the next free day, or keeps it if they want both.
- Never plan the same muscles hard the next day after a logged lift. Show a "Why this?" note for any change.
- Also show a small "I already lifted today" button on the Workout tab before starting. It opens the same card.
- Logged lifting counts as a workout day, not a sports day, so it is not added to the activity level twice. Weights typed in update history and targets.
- Leave older logs unchanged.
- "I'm spent today" button (Plan and Workout tabs, for everyone): log what they did and for how long. It is the only thing that changes the plan for a hard day, and only when tapped. "Undo, I'm fine" removes it.

Done when:
- [x] "Just the main workout" starts at the first big lift, updates the total time, and leaves the default times unchanged.
- [x] Marking the bike as missing swaps it for a no-equipment warm-up today only.
- [x] Weights set on the start list are the ones used all the way through the workout.
- [x] Fixing a finished workout updates the next target. The planned numbers are still saved.
- [x] A user with gym machines but no bike never sees a bike in a warm-up, cool-down or cardio plan. Same for every other item.
- [x] A test fails if any exercise, warm-up or cardio option has no equipment tag, or needs something the quiz never asks about.
- [x] Existing users keep their old equipment answers.
- [x] Picking Tuesday and Friday as rest days on Sunday moves those workouts to open days for that week only, for app-made and imported plans.
- [x] A week with only 2 open days gives 2 workouts that keep the big lifts, and nothing shows as missed.
- [x] Someone who ticked only Lifting in the quiz can log a lift. Saying it counts marks today's workout done and does not count the day twice.
- [x] Workouts saved before this step still show correctly.
- [x] All tests and the build pass.

As built: src/data/gear.ts (groups, and what every exercise needs), src/lib/equipment.ts, src/lib/start.ts and src/components/StartScreen.tsx (the one screen before a workout), src/lib/fix.ts (changing a finished workout), src/lib/restdays.ts and src/pages/Checkin.tsx (available days), src/components/ActivityLogCard.tsx and SpentButton.tsx. The trap bar and the landmine were added to the free weights later.

## Step 2E: Smart weights, spotter and week 1

Needs Step 2D. Keep the manual "Done" mode, all saved data and the current quiz working. Do not copy RackCoach's design, sounds or wording.

**Spotter question** (on the start screen, only when today has a lift that uses one)
- "Do you have a spotter or safety bars?" Spotter, Safety bars, or Neither. For Neither, say: "That's okay. We'll go a little lighter so you don't have to fail."
- Save the answer with that day's workout.

**Spotter rules**
- Add a `spot` field to every exercise: `spotter`, `safety` or `none`. `spotter`: barbell and dumbbell bench presses (flat, incline, decline), overhead presses, skull crushers. `safety`: barbell squats (safety bars first, spotter if there are none). `none`: everything else.
- Never suggest a spotter for deadlifts, cleans, snatches or jerks. Say "Put the bar down if you can't finish."

| Today | Weight | Effort |
| --- | --- | --- |
| Spotter | Normal target, plus an optional push set | Stop with about 1 good rep left. On the push set, go until the next rep would not be clean |
| Safety bars | Normal target | Stop with about 2 reps left |
| Neither, keeping the barbell | About 5% lighter, rounded down to what they can load | Stop with 2 to 3 reps left |

- Training alone without safety bars, Intermediate and Advanced: suggest dumbbells for heavy presses, because they are easy to drop. If they own none, or have none heavy enough, suggest a machine press. "Keep the barbell, lighter" is one tap.
- Training alone without safety bars, New and Beginner: keep the planned lift at the lighter weight, with the dumbbell or machine swap one tap away.
- Heavy barbell presses are planned for days with a spotter or safety bars. Keep separate targets for the barbell and dumbbell versions, so switching never resets progress.
- A lighter day never lowers the saved target. Judge it against the weight that was asked for that day.
- Remind barbell lifters without a spotter to set safety bars if the rack has them.

**First week: find your starting strength**
- Week 1 is a "Find your strength" week for new users. Everyone else gets the offer once after the update, and it can be skipped or run again from Settings. Say why: "This week we learn what you can lift, so every weight after this fits you."
- Each main lift is tested the first time it comes up that week, or the next time after it. No more than 2 in one workout. The rest of that day's sets are at a percentage of the new max.
- Changed on December 23, 2026 (see "Maxes" in the rules): one clean rep for everyone. 8 reps at about 50%, 3 at 70%, 1 at 85%, then one rep at a time with 3 minutes of rest. "Yes, easily" goes up 10%, "with a little left" 5%, and a missed rep never counts.
- No spotter and no safety bars: test with dumbbells instead of a heavy barbell press or squat. Never test a true max alone.
- Work out the estimated max from the test: divide the weight by 0.87 for 5 reps, 0.80 for 8 and 0.75 for 10 (NSCA training load chart), and use the reps in between the same way. Count the reps they had left. Call it "estimated max". Bodyweight exercises save best clean reps instead, with no percentages.
- From week 2, starting weights come from the estimated max, rounded down to what they can load: big lifts start at 70% to 75% and build to 80%, smaller lifts 65% to 75%. Keep the rep ranges: big lifts 6 to 10, others 8 to 12. New lifters start at the low end.
- If they set their own weight on the start list, theirs wins. Point it out once if it is above 85% of the estimated max.
- Update the estimate from later good sets of 10 reps or fewer, so nobody needs another test week. Show it on the exercise with a "Why this?" note.

**Steady weeks and push weeks**
- Most weeks the weight stays at the user's set weight, and only the reps build up.
- When an exercise has earned more weight under the progression rules, offer it instead of changing it silently: "Push week: try 140 lb on bench? You hit every rep at 135 lb twice." Buttons: "Let's go" and "Stay at 135".
- At most one weight push per exercise every 2 weeks. Spread pushes out, no more than 2 exercises in one workout. No pushes in a deload week, on a Spent day, or after a Hard rating.
- "Stay" is remembered for 2 weeks, with no nagging. If a push goes badly, go back to the set weight and try again in 2 weeks.
- The New level is the exception: small weight increases can come every session while it moves well, but still show the offer.
- This changes the Step 2 rule that raises weight automatically. Update the progression text in this file and its tests to match.

**Set suggestions from past workouts**
- Suggest sets, reps and weight for each exercise from its last 3 workouts, with a "Why this?" note naming what it saw, for example "You hit every rep and rated it Easy twice."
- All target reps hit and rated Easy or Ideal in the last 2 workouts: follow the existing progression first (reps, then weight). If there is no heavier weight to load, or the target has stayed the same for 3 workouts, suggest 1 more set.
- Rated Hard or missed reps in the last 2 workouts: suggest 1 set fewer, never below 2.
- Change by 1 set at a time, at most 5 sets for an exercise. Never add sets in a deload week, on a Spent day, or when they do not fit the workout time.
- Push set: the last set of a `spotter` lift, offered only with a spotter and only if the last workout was rated Easy or Ideal. How far it goes depends on level:
  - Advanced: up to 5% heavier, rounded down to what they can load, for as many clean reps as they can do. They know where their limit is.
  - Intermediate: one loadable step, never more than 5%.
  - Beginner: same weight, a few extra clean reps.
  - New: no push set.
  - If no heavier weight fits, keep the weight and go for extra reps. No push set for anyone under 18, sore spots or deload weeks.
- Missing reps on a push set never lowers the next target.
- Everything is a suggestion. Sets, reps and weight have plus and minus buttons, and the user's change always wins. If they change sets the same way 2 workouts in a row, that becomes their new starting point. Show "Use the suggestion" to go back.

Done when:
- [x] Week 1 has no more than 2 hard tests per workout, and never a heavy barbell test without a spotter or safety bars.
- [x] A set of 5 at 174 lb gives an estimated max of 200 lb, and week 2 starts at 140 to 150 lb, rounded down to loadable weights.
- [x] A max is 1 rep for every age and level, only on main lifts, and never on a sore spot.
- [x] An earned increase is offered, not forced. "Stay" keeps the weight for 2 weeks.
- [x] No spotter and no safety bars: an Advanced lifter is offered a dumbbell press, and keeping the barbell lowers it by about 5% to a loadable weight. The saved barbell target stays the same.
- [x] A push set is only offered with a spotter, and never to the New level or under 18. Only Advanced can go up to 5% heavier in more than one step.
- [x] Two Hard workouts in a row suggest one set fewer. A manual change beats the suggestion.
- [x] Workouts saved before this step still show correctly.
- [x] Tests cover the estimated max, spotter weights, push weeks and set suggestions. All tests and the build pass.

As built: src/lib/spot.ts (who helps, lighter alone, safer swaps), src/lib/strength.ts (test week and estimated max), src/lib/coach.ts (push offers, push sets, number of sets). The tests are in src/lib/step2e.test.ts.

## Step 2F: Start loop and training partners

Needs Step 2E. Adds to gym mode (src/components/GymMode.tsx, src/lib/gym.ts, src/lib/blocks.ts). Keep the manual "Done" mode, all saved data and the current quiz working. Do not copy RackCoach's design, sounds or wording.

**How many people** (on the start screen)
- "How many people are training today?" Just me, 2, 3 or 4. Optional first names, kept on this phone only.
- With 2 or more, the spotter question becomes "Will someone spot you on the big presses?" Yes or No.

**Start loop**
- Gym mode gets one large Start button and a Hands-free switch (on by default, remembered). Off keeps the current tap "Done" mode.
- After Start: 5-second get ready, work, move, next exercise, and so on down the list. After the last exercise: rest, then back to the top for the next round. It repeats until the rounds are done, then goes to the next block. Straight sets loop work and rest the same way.
- Work time is the exercise's own work time, or 40 seconds. Rest and move times are the existing ones.
- When work time ends, log the set at its target reps and weight and show "Logged 10 × 135 lb. Fix" during the rest. Mark it as auto-logged until the user confirms or fixes it.
- "Done" ends a set early. "+15 s" gives more time. Pause, Back, Skip and Do later still work.
- The loop stops for a rating and at the end of the workout. If the app was closed or hidden for longer than the current clock, pause and ask "Still going?" Never log sets the user was not there for.
- Weight never goes up from auto-logged sets alone. The user must rate the exercise first.

**Partners (one shared phone)**
- Everyone has a role each turn: lift, second exercise, spot or rest. Show all roles in large type, for example "Dan: bench. Sam: triceps. Alex: spot Dan." The voice says who does what next.
- Everyone changes role at the same time. Each person does every exercise in the circuit once per round.
- When a lift needs a spotter, someone is given the spot role before anyone gets a second exercise. The person spotting has no exercise that turn. With 2 people, one lifts and one spots, then they switch.
- Before a heavy big lift each person still gets their full rest. If partners' turns are shorter than that, add the rest that is missing.
- Work out the block length and day total from the rotation.
- Partners can have their own weight for each exercise. Save it for next time under their name. Partner sets never change the phone owner's records, targets or progress.
- "Someone left" and "Someone joined" buttons rebuild the rotation without losing logged sets.
- As built: the loop is src/lib/loop.ts and the rotation is src/lib/crew.ts, both plain functions. The loop never logs a strength test, a push set or a weight that was left blank: it waits for the person. If a clock ended more than 5 seconds ago, nobody was there, so it asks "Still going?". The start screen always opens on "Just me", so nobody is counted on as a spotter by accident.

Done when:
- [x] One tap on Start runs a 4-exercise, 3-round circuit from top to bottom, rests, goes back to the top and finishes, with no other taps except ratings.
- [x] Closing the app mid-loop and coming back 10 minutes later logs nothing extra and asks "Still going?"
- [x] A 3-person rotation gives everyone every exercise once a round, and always gives the bench a spotter.
- [x] Workouts saved before this step still show correctly.
- [x] Tests cover the loop and the rotation. All tests and the build pass.

## Workout picks and rotations (added December 22, 2026)

Dan's ask: the Workout tab is a checklist. The app recommends a workout, then a second and a third, and the person can change everything.

As built:
- "Pick your workout": Best fit for today (Recommended), Same muscles with other exercises (2nd pick), Short on time with 4 exercises (3rd pick). `recommend` in src/lib/picker.ts. Below them, "Other: Create your own workout" starts today with an empty list (`pick: 'own'`). With the person's own plan, that plan is always first and keeps its own order.
- "Today's exercises": tick or untick, grouped by rotation. Unticked ones stay under "Not today". Change shows the three best replacements for the same muscle. A replacement for the same muscle is remembered, the way Swap is.
- Search by name, nickname, muscle, part of a muscle or equipment, or see all exercises by muscle with the best three marked. Exercises that need missing equipment or can bother a sore spot are last and say so, but can be added. During a workout exercises can be added, not removed.
- Rotations (src/lib/rotation.ts): the biggest lift leads. Two heavy leg lifts, two barbell lifts and the same part of a muscle are kept apart when possible. src/data/parts.ts names the part each exercise works (long head, upper chest, side shoulders). A strength test is done first on its own with full rest.
- Everyone in a rotation does the same number of rounds, so set suggestions follow the lift that leads it.
- "One at a time" switches rotations off (prefs.rotate).
- Before the start everything is a draft in store.sessions with `started: false`, `pick` and `off`.

## Step 3: Exercise demos

Every exercise gets a short looping demo of a muscular 3D figure showing good form. Never copy another app's art, animations or videos: use only clips we license or commission. Use YouTube how-to videos as a stopgap until each exercise has its own clip.

Before starting, ask Dan whether he has bought the licensed 3D pack (CGTrader "Muscle anatomy female and male pack with 43 exercise animations", about $79, royalty free) and whether any commissioned clips are ready. If not, build the player and the YouTube stopgap now and add clips later.

The look:
- One plain muscular 3D figure on a clean dark background, no logos.
- One or two clean reps, 2 to 4 seconds, looping, no sound. MP4 plus WebM, under 1 MB each, with a still poster image.
- Main working muscles tinted red or orange, helper muscles lighter.
- Three-quarter front view by default. Side view for squats, deadlifts, rows and presses.
- 2 or 3 short form cues under the clip (for example "Chest up", "Knees over toes"), plus muscles worked and equipment.

Build:
- Add a `demo` field to each exercise in `src/data/exercises.ts`: `{ type: "clip", src, poster, angle, source, license }` or `{ type: "youtube", videoId, startSeconds, channel }`, plus `cues` (2 or 3 short lines).
- Clips live in `public/demos/`. A `DEMO_CREDITS.md` file lists every clip with where it came from and its license or commission terms.
- An exercise demo card on the exercise page, the workout page and the gym mode screen: autoplay, muted, looping, `playsinline`, tap to pause. Lazy load, so only the visible clip downloads. Show the poster while loading and offline.
- YouTube stopgap: use the privacy-enhanced embed (`youtube-nocookie.com`), load it only when the user taps "Watch how-to", and only pick videos that allow embedding. Show a plain text fallback if the video is removed.
- A dev-only check page that lists exercises still on YouTube or with no demo, so Dan can see what to commission next.

As built: clips are recorded from our own approved 3D figure with `node tools/demo-clips.cjs <player folder> <out folder> <ids>` (needs the exercise player prototype and ffmpeg). To add one: put its mp4, webm and webp in `public/demos/`, add a line to `CLIPS` in `src/data/demos.ts` and one to `DEMO_CREDITS.md`, and raise `CLIP_VERSION` if an old clip changed. Moves that travel need a line in `ALONG` or `WHOLE` in that script. A clip always wins over a YouTube video. Clips are kept on the phone after they have been seen once, for offline use. Every exercise is in the library at `/exercises` (More, Exercise library). The check page is `/#/dev/demos` in `npm run dev`. The kettlebell toss and seated kettlebell pass only have a YouTube search, because no video shows exactly that move. Still to check on a real iPhone and Android: autoplay without full screen.

Done when:
- [ ] Every exercise in the library has either a clip or a working YouTube how-to, plus 2 or 3 cues.
- [ ] Clips autoplay muted and loop on iPhone Safari and Android Chrome without going full screen.
- [ ] Opening the workout page downloads only the clips on screen.
- [x] Every clip is listed in `DEMO_CREDITS.md` with its license. No clips or images copied from other apps.
- [x] A test fails if any exercise has no demo.
- [x] All tests and the build pass.

## Step 4: Eating

Build:
- Shake builder: starts empty (Dan, December 26, 2026), slider per ingredient, live kcal, protein, carbs and fat.
- Shake library with all 7 shakes. The quiz picks the starting one.
- "Fill my gap" button that scales the shake to today's remaining calories.
- Ingredient swaps (dairy-free options), add-ons (creatine 5 g, cocoa, berries), save favourites, shopping list.
- Eat page: daily targets, a quick meal checklist (tick off meals, no food-by-food logging), cheap high-calorie meal ideas and tips for small appetites.

As built: under 18 the Eat tab shows no numbers, and our own shakes have no powder until they use it (see Max bulk).

Done when:
- [x] Dan's shake shows about 1,180 kcal and 82 g protein.
- [x] A dairy-free user is never offered a dairy shake first.
- [x] "Fill my gap" lands within 50 kcal of the gap.
- [x] Shake maths tests pass.

## Step 4B: Food score, quick log and barcode scan

Needs Step 4. This adds optional food logging, so it changes the "no food-by-food logging" line in Step 4: the meal checklist stays the default, and logging is there for people who want it. Use our own names, look and formula. Never use the Weight Watchers, WW, Points, ZeroPoint or Yuka names or designs.

**Daily Fuel (0 to 100)**
- One ring on the Eat page that fills up through the day: protein up to 50, calories up to 30, fruit, vegetables and fiber up to 20.
- The aim is to reach your target, not to stay under a limit. Going well over the calorie target stops adding fuel but never takes any away.
- Each target comes from the user's plan. Show "Next best bite", for example "You need 32 g protein. Try Greek yogurt or a shake."
- Ticking a meal in the checklist fills the ring too, so logging is never required.

**Make it easy to stick with**
- "Staples": plain foods most people never need to weigh (fruit, vegetables, eggs, chicken, fish, beans, plain yogurt). One tap logs a usual portion with its calories and protein.
- Look at the week, not one day. Show "This week: 5 of 7 days on target." After a low day, offer to spread up to 250 extra kcal a day over the next days. After a big day, change nothing. Fat-loss plans never cut the next day to make up for it.
- "Easy week" for travel, holidays or a busy stretch: only the protein goal shows, until a date they pick.
- "Plan ahead": put meals and recipes on tomorrow or the whole week, then tap to log them. Planned food fills the shopping list.
- After adding a food, go straight back to the list so the next one is quick. Remember usual portions, and allow picking several foods at once.
- One short tip a day at most, under a minute to read, tied to what they did, for example "Protein was low 3 days in a row. Here are 3 quick fixes." Easy to turn off.

**Food score (0 to 100 per food, src/lib/foodScore.ts)**
Start at 40, then per 100 kcal:

| Adds | Takes away |
| --- | --- |
| Protein: 4 for each gram, up to 40 | Added sugar: 2 for each gram over 2, up to 25 |
| Fiber: 5 for each gram, up to 15 | Saturated fat: 3 for each gram, up to 15 |
| Fruit, vegetables, beans, nuts or whole grains: 10 | Sodium: 2 for each 100 mg over 150, up to 10 |
| Fish, nuts, seeds, avocado or a plant oil on its own: 15 for the fat. Fried or salted snacks don't count | |

- Goal fit: 10 more, only for foods that already score 50 or higher. Gaining: foods with 250 kcal or more per 100 g, or milk and shakes. Fat loss: foods under 150 kcal per 100 g with protein or fiber.
- Keep between 0 and 100. Drinks with calories and no protein or fiber can't score over 30.
- Labels: Great (70+), Good (50 to 69), Now and then (30 to 49), Treat (under 30). Always show the word with the number, never color alone.
- Always say why in one line: "High protein, but a lot of added sugar." Never call a food bad.
- If only total sugar is known, use it, except for plain fruit and plain milk. If data is missing, say "Not enough information" instead of guessing.

**Quick log**
- One big "+" with: Scan, Search, Quick calories (type calories, protein optional), Drink, My foods, and Yesterday again.
- Drinks: water, milk, shake, coffee, soda, juice, sports drink, alcohol. One tap for a usual size.
- Alcohol only for users 21 or older. Show its calories and one plain fact after training: "A lot of alcohol after lifting slows muscle building, even with protein." No scolding.
- A small food list (about 400 common foods from USDA FoodData Central, public domain) ships with the app, so search works offline.

**Barcode scan**
- Food packages have a barcode, so scan EAN-13, EAN-8, UPC-A and UPC-E. Read QR codes only to open recipes shared from this app.
- Use BarcodeDetector where it exists, otherwise a maintained barcode library loaded only when needed. iPhones need the library. Ask for the camera only from a tap, never save or send the picture, and always offer typing the number.
- Look the product up in Open Food Facts by barcode. Only the barcode number is sent. Say this before the first scan: "We look the barcode up at Open Food Facts. Nothing about you is sent."
- Respect its limit of 15 product lookups a minute, one lookup per scan, no search-as-you-type. Save results on the phone for 90 days.
- Its data comes from volunteers and can be wrong: show "Check the label" and let the user fix any number. Not found: type the numbers from the label and save it to My foods.
- Show Open Food Facts credit and its open database license on the result and on the credits page. Keep its data separate from our own food list. Check its terms again before launch.

**In the store**
- "Compare" puts 2 or 3 scanned products side by side: score, protein, calories, added sugar, and protein per dollar if the user types the price.
- "Better picks" suggests the same kind of food with a higher score, from our food list. Do not claim a store has it in stock, and take no payment to rank a product.
- "Add to shopping list" on every food.

**My recipes**
- Paste a recipe's ingredient list and the app reads the amounts and works out the numbers. Always show it for checking before saving.
- Users can save their own recipes. Work out calories, protein and a score from the ingredients.
- Share one as text or a QR code that another user can import. Nothing is uploaded. A public recipe feed comes later.

**Safety**
- Under 18: no food scores, no calorie logging, no alcohol and no fat-loss messages. Scanning is open to them, without numbers. Show only "good for energy" and "good for protein" ideas.
- A setting hides all numbers. No red warnings or shame, and a streak that ends is a fresh start, never a loss. If someone logs very low calories for several days, suggest eating more and talking to a doctor or dietitian.

As built: src/data/foods.ts (USDA SR28, generated once and checked by hand), src/lib/foodScore.ts, fuel.ts (ring, week, spread, tips), foods.ts (search, portions, better picks), barcode.ts (lookup, 15 a minute, 90 days), scanner.ts and zxing.ts (camera), recipe.ts. A day is on target from 80. SR28 lists total sugar only, so total sugar is used except for plain fruit, vegetables and milk. Scanned and typed foods are saved in store.food.products, never in our own list. Credits are on /credits (More, Sources and credits). Still to check before launch: Open Food Facts terms, a real lookup, and scanning on a real iPhone and Android.

Done when:
- [x] Tests lock the scores: chicken breast, plain Greek yogurt and oats are Great. Banana, whole milk, olive oil and peanut butter are at least Good. Chips are Now and then. Soda is a Treat.
- [ ] A user can log a drink in 2 taps, and search and quick calories work offline.
- [ ] Scanning works on iPhone Safari and Android Chrome. An unknown barcode or no internet leads to typing it in, not an error.
- [x] Only the barcode number leaves the phone, and a test checks it.
- [x] A user who never logs food can still fill the Daily Fuel ring from the meal checklist.
- [x] Under-18 users never see scores, calorie logging or alcohol. They can scan (Dan, December 23, 2026).
- [x] All tests and the build pass.

## Step 5: Progress

Build:
- Daily weight entry and a smoothed 7-day trend chart.
- Personal records per lift and strength charts.
- Weekly check that adjusts calories and moves the user between shake stages, with a note saying what changed and why.
- Improve the export and import from Step 2B: one tap, with a reminder to back up.

Done when:
- [x] 14 days of flat test weights trigger +150 kcal and the "Stalled" shake stage.
- [x] Export then import on a fresh browser restores everything.
- [ ] Charts are readable on a phone screen.

As built: src/lib/trend.ts (7-day average, target range), weekcheck.ts (what to offer), tuning.ts (what a weekly check changed, floors, undo; `targetsFor` is the one place every screen gets calories and protein from), records.ts (records, strength charts, are the big lifts going up). Saved in store.weights, store.waists and store.tuning. The rate is this week's average against last week's. Someone gaining, or anyone under 18, never goes below maintenance, and nothing is ever changed under 14. Max bulk that runs too fast is offered "Build muscle and stay lean" right away. Changing the goal by hand clears old corrections. The level-up hint shows after 3 level weeks with at least 6 workouts. Backup reminder: after 2 weeks, then every 30 days.

### Sunday weight check and plan changes (part of Step 5)

Uses the calorie rules at the top of this file and cutCheck in src/lib/nutrition.ts. Show it to everyone every Sunday, even people with no sports days and no weekly time question.

**Sunday question**
- "What do you weigh today?" Pre-fill it if they already logged a weight today. Suggest weighing in the morning, before eating. Skipping is fine.
- Show the answer in one line: "Up 0.8 lb this week. Your target is 0.4 to 0.9 lb." Then a small chart: weekly average, target range and goal.
- Judge the weekly average, not one weigh-in. With fewer than 2 weigh-ins that week, say it is a rough guess. Ignore the first 2 weeks after starting or changing a plan, because water moves the scale.
- Optional once a month: waist measurement. The scale alone cannot tell muscle from fat, so say what the app looked at: weight trend, waist, and whether the big lifts are going up.

**What to offer** (always an offer with a "Why this?" note, never a silent plan change)

| What happened | First offer | If it is still happening 2 weeks later |
| --- | --- | --- |
| Gaining too fast, over 0.5% a week for 2 weeks | 150 kcal less a day, lighter shake | Switch plan: Gain weight to Build muscle and stay lean. If the waist is growing and lifts are not, offer 2 to 4 weeks at maintenance |
| Not gaining, flat for 2 weeks | 150 kcal more a day, bigger shake | Second shake, or switch to Gain weight |
| Not losing fat, under 0.5% a week for 2 weeks | Ask what got in the way, then the best match below | A different mix from the list, or 2 weeks at maintenance and then try again |
| Losing too fast, over 1% a week | 150 kcal more a day | Switch to a smaller deficit |
| Losing weight and big lifts falling for 2 weeks | More food, protein at target, one less cardio day | Go to maintenance |

**When fat loss stalls, ask first:** "What was hardest these 2 weeks?" Pick any: hungry, busy, eating out, missed workouts, poor sleep, not sure what I ate, nothing.
- Hungry: more filling, high-protein meals with the same calories.
- Busy or eating out: quick meals and simple swaps.
- Missed workouts: shorter workouts or fewer days.
- Poor sleep: keep calories the same and make sleep the goal this week.
- Not sure what I ate: tick meals off for one week before changing calories.
- Nothing, all on plan: choose 150 kcal less, 1,000 more steps a day, or one more cardio day. Change one thing at a time.

**Limits**
- Calories never go below the floors in this file. No fat-loss plan for anyone under 18.
- When a plan changes, show old and new calories, protein and training side by side. "Use new plan" or "Keep my plan". "Keep" is not asked again for 2 weeks. The old plan can be brought back in one tap.
- Kind wording only, no blame. If weight drops more than 1% a week for 3 weeks without trying, or they feel unwell, suggest talking to a doctor.

Done when:
- [x] The Sunday check-in asks for weight and shows this week's change against the target.
- [x] Two weeks of gaining too fast offers fewer calories, and two more offers the leaner plan.
- [x] A stalled fat-loss plan asks what was hard and offers a matching change, never below the calorie floor.
- [x] Declining keeps the plan and stays quiet for 2 weeks.

## Step 6: Extras

Build:
- Daily check-in (sleep, soreness). A bad day cuts one set from each exercise.
- Plate calculator on the workout page and in gym mode.
- Progress photos (stored on the device) and body measurements.
- Optional reminders and streaks, with no guilt for missed days.

Done when:
- [ ] The installed app from Step 2B still opens with no internet.
- [x] A "bad sleep" check-in changes that day's workout.
- [x] All tests and the build pass.

As built: src/lib/daycheck.ts (check-in, trimming, weeks in a row, body parts), src/lib/photos.ts (photos in IndexedDB, shrunk to 1280 px, never in the backup file, erased by "Erase all my data"), src/components/PlateCalc.tsx, src/pages/Body.tsx (/body). Bad sleep or very sore takes one set off each exercise (never below 2), with "I want the full workout" one tap away, and no pushes that day. Photos are only offered from 18. Badges replaced the weeks in a row. The reminders themselves are Step 7. Both can be switched off in Settings.

## Step 7: Daily planner, reminders and calendar

Needs: Steps 2B and 6 done (the site must be installed on the home screen for iPhone notifications). Before starting, ask Dan for a Google Cloud project and OAuth client ID, and tell him to apply for Google's app verification early (unverified apps show a warning and are capped at 100 users).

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
- Google Calendar (optional): Google Identity Services in the browser. Scope: calendar.app.created only (since December 24, 2026). Keep the token in memory, not on the server.
- Free time finder: take the busy times of today and the next 7 days from their own events in the app, find free slots between wake and sleep times, pick a workout length that fits (full, 45 min or 30 min version that keeps the big lifts).
- Add to calendar button: Google Calendar event, or an .ics download for everyone else.
- Daily re-check on app open: calendar changes and anything missed yesterday, then offer an updated plan accepted in one tap.
- Sunday weekly review: evening notification opens a review of last week and a proposed next week with workouts placed in free slots. One tap accepts and adds them all to the calendar. Keep the weekly time question from Step 2B, and offer to put the end date of a time change on the calendar.

Done when:
- [ ] On an installed iPhone and an Android phone, the morning notification arrives at the set time with the app closed.
- [x] Ticking off nothing on a test day reschedules the workout and adds the missed calories to the next day's plan.
- [ ] With a test Google account, a 35 minute gap gets a 30 minute workout, and the button adds it to the calendar.
- [ ] The .ics file opens in Apple Calendar.
- [x] Moving a calendar event over today's workout makes the next app open offer a new time.
- [ ] The Sunday review shows last week and a full proposed next week.
- [x] The server stores no personal data beyond push subscriptions, reminder times and reminder text.
- [x] All tests and the build pass.

As built: src/lib/planner.ts (missed workout and missed food, always an offer), freetime.ts (gaps, 45 and 30 minute versions), reminders.ts (`buildSchedule` makes every reminder, for the in-app banner, the calendar file and push), pushsync.ts and public/push-sw.js (push), google.ts (our own calendar, token in memory only). Saved in store.planner. The server in server/ keeps the phones in one Durable Object with SQLite and makes its own push keys, so there is no secret to set up; see server/README.md. Phone notifications switch on when `SERVER` in src/lib/pushsync.ts has its address, and Google Calendar when `VITE_GOOGLE_CLIENT_ID` is set. Until then calendar alerts are used, and the app says so. Missed food is only offered to people who use the meal list, never on fat loss or under 18. Both are live since December 24, 2026. Still to do with Dan: test on real phones, then publish the Google sign-in.

## Step 7B: Walkthrough and Help

Do this after Step 7 and before Step 8, when every feature exists. Explain only features that are really in the app. Use plain words a first-time gym-goer understands, at most 2 short sentences per card.

**First open**
- The very first time the app opens, ask: "Welcome! Would you like a quick walkthrough?" Buttons: "Yes, show me" and "Not now".
- Yes: 3 or 4 cards on what the app can do for them (plans your workouts, coaches you at the gym, helps you eat enough, tracks your progress). Then the quiz, then the tour.
- Not now: go straight on, and say "You can find this any time under More, then Help."
- People who already use the app get the offer once after the update. Never ask again after an answer. Save it on the phone and include it in the backup.

**The tour**
- Runs on the user's real screens after the quiz. Highlight one thing at a time with a short note: what it does and when to use it.
- Order: Plan, Workout, Gym mode, Eat, Progress, Sunday check-in, then Settings.
- Settings gets its own part that goes through every section, one card each: workout times, gym mode, your data and backup, training and equipment, appearance, units, phone and calendar, reminders, reset.
- Buttons: Next, Back, Skip, and a count such as "3 of 12". Closing the app saves the place.
- The tour never logs a set, changes a setting or asks for a permission by itself.

**Small tips**
- The first time someone opens gym mode, circuits, partners, the plan import or the shake builder, show one short tip. "Got it" closes it for good.

**Help page (More, then Help)**
- "What can this app do for me?" at the top, in a few simple lines.
- "What does this do?" for every tab, button and setting, with a search box and a "Show me" button that opens that screen.
- "Start the walkthrough again" button.
- Common questions: How do I put it on my home screen? What if I miss a workout? How does it pick my weight? Where is my data kept?
- Keep all tour and help text in one data file (src/data/help.ts) so new features are easy to add.

Done when:
- [ ] A new user is asked once, on the very first open, and can say yes or no.
- [ ] The tour covers every tab and every Settings section, and can be skipped, resumed and replayed.
- [x] A test fails if a tab or Settings section has no help text.
- [ ] The tour changes no user data. It works offline, at 390 px wide, in light and dark mode, and with a screen reader.
- [x] All tests and the build pass.

As built: every word is in src/data/help.ts (TOUR, TIPS, TOPICS, FAQ). The bottom tabs and the Settings sections are listed in src/data/tabs.ts, and src/pages/More.tsx builds its sections with `<Section id>`, so src/data/help.test.ts fails when one has no help text. src/components/Tour.tsx points at things by their `data-help` name (`help` on a Card). Seen tips and the place in the tour are saved in store.help. A new feature needs a line in TOPICS.

## Step 8: Ready for all phones (run when Dan says "complete")

Check and fix, don't add features.
- Layout works from 320 px to 1024 px wide, portrait and landscape, with safe areas (env(safe-area-inset-*)).
- Text scales with large text settings. Colour contrast meets WCAG AA. Every button has a screen reader label.
- Playwright tests on phone profiles: iPhone SE, iPhone 15 Pro (WebKit), Pixel 7, Galaxy S (Chromium), small Android (360 px). Run the quiz, a gym mode circuit, a plan import, the shake builder and settings on each.
- Web app manifest: name, icons (192, 512, maskable), theme colour, display standalone. Apple touch icon and splash meta tags.
- Works offline after first load. Data survives closing the app and restarting the phone.
- Every reminder setting has a working path on each phone type and a clear message when unsupported.
- Lighthouse mobile: Performance, Accessibility, Best Practices all 90+.
- Write TESTING.md: a short checklist for Dan on a real iPhone and a real Android phone.

Done when:
- [x] All Playwright phone tests pass.
- [ ] Lighthouse scores are 90 or higher.
- [ ] Installs and opens offline on iPhone (Safari) and Android (Chrome), and works in Samsung Internet and Firefox.
- [ ] Every setup combination from the quiz gives working reminders or a clear fallback.
- [ ] TESTING.md exists and Dan has ticked it on his own phones.
- [x] All tests and the build pass.

As built: phone tests are in e2e/phone.spec.ts (`npm run build`, then `npm run e2e`; iPhones need WebKit, or set NO_WEBKIT=1 to use the iPhone sizes in Chromium). GitHub runs them with WebKit after every push to main (.github/workflows/phone-tests.yml); they do not hold up the deploy. Text follows the phone's text size setting: the `text-scale` tag on Android, a small script in index.html on iPhones, up to 200%. So size text in rem, let rows wrap, and use `repeat(auto-fit, minmax(...))` for button grids. Splash pictures are in public/splash. Still to do with Dan: tick TESTING.md on real phones, and pick the app's name.

## Step 9: Dan's list of December 22, 2026 (evening)

One part at a time, in this order. Each part: tests, build, phone-size check, push. Write "As built" under a part when it is live. The under-18 rules, the calorie floors and "always ask before changing the plan" stay in force in every part.

**9A. Shakes that add up**
- Type an exact amount for every ingredient, in the measure they use: cups, fluid ounces, tablespoons, teaspoons, ounces, grams, milliliters, scoops or pieces, with fractions such as 1/2 or 1 1/3. Sliders stay for quick changes.
- Show every amount in all the usual measures, also on "how to make it".
- Greens and everything else that is added counts in the numbers, not only a "good pick" note.
- "I drank this" adds the calories and protein to the day, shows the new total and a check mark, then offers another shake.
- Fruit by how much of it they used: a quarter, a third, half, three quarters or a whole one.

As built: src/lib/measure.ts (cups, spoons, ounces and back; the weights of a cup are from USDA and in `WEIGHT` in src/data/shakes.ts, and an unknown weight is never guessed), src/components/AmountRow.tsx (type or slide), src/components/DrankCard.tsx. Amounts are saved exactly as typed (`setExact`), up to 4 times the slider, but powder and creatine never go over their own limit. How they measure each ingredient is kept in `food.measures`. Recipe lines show the other measures under them (`recipeMeasures`).

**9B. Weigh in and new maxes any time**
- A "Weigh in" button within reach, with a date. Never a date in the future. The Sunday check-in and a reminder ask people who forgot.
- `/maxes` (Dan, December 23, 2026; src/pages/Maxes.tsx) is the one place for maxes: every main lift with its max, or a box to type it in. Opened from the Plan tab, the Workout tab and Progress. A new max any time, with its date, and every 6 months an offer to test again. The spotter, beginner and under-18 rules of Step 2E stay.

As built: src/lib/typedmax.ts and src/components/QuickAdd.tsx (`WeighButton`, `MaxButton`). No weigh-in, waist or max is ever saved for a day in the future (`okDay`, also checked in the store). Typed sets are in `store.typedMax`: they count for records, charts and the estimated max, never as a workout, and deleting one brings back the estimate from before it. Since December 23, 2026 a typed max is 1 rep, for everyone, and sets the working weight (`next`, taken back when it is deleted). `maxDue` offers new maxes 6 months after the last one.

**9C. Tracker first, better looking progress**
- The first thing people see is their tracker. New look for badges (approved art only) and for the progress bar.

As built: src/components/Tracker.tsx is the first card on the Plan tab (rings for calories, protein and workouts, and the streak; the next badge, weigh in and quick buttons moved with the simple layout). Under 18 or with numbers hidden the rings are meals and workouts. The new bar is `TrackBar` in src/components/badges.tsx. The badges themselves keep their look until Dan picks one of the new styles.

**9D. Make it yours**
- A good default. People can change the accent color, the font, the size of everything (zoomed in or out), and the order of the sections on Plan, or hide some. Every choice keeps enough contrast. "Back to the default" in one tap.
- Quick buttons to how-to videos and changing the plan.

As built: src/lib/look.ts and src/pages/Look.tsx (`/look`), saved in `store.look`, so it is in the backup. A new colour, font or size is one line there, and look.test.ts checks AA contrast for every colour in both themes. Fonts ship with the app and are opened only when picked. `--zoom` multiplies the phone's own text size (`--phone`), up to 200%. The Plan tab is built from `PLAN_PARTS`: a new part needs a line there, in `ON_PLAN`, and in `blocks` in src/pages/Plan.tsx. Today's workout and the week can move but not be hidden.

**9E. Build a workout with a list and search**
- A custom workout shows a list with empty places. Tap one, search, and the exercise goes in that place.

As built: the rotation grid (Dan, December 23, 2026), src/lib/grid.ts, src/components/RotationGrid.tsx and AddSheet.tsx. A row is one rotation, 4 places across, and the next row is the next rotation. Exercises and rows can be added, moved and deleted, and every drag has a button. More than 4 at once in an empty row, or more than 6 in a row, become new rows that mix muscles. The app's own workouts are shown in it too. Used by "Create your own workout" on the Workout tab and by the plan builder at `/mine`. People tick as many exercises as they want on one screen, across muscles and searches, and they go in together (Dan, December 23, 2026). Back keeps the ticks too. The list always shows every exercise, with no "Show all" button.

**9F. Allergies**
- Ask about the 9 major allergens (milk, eggs, fish, shellfish, tree nuts, peanuts, wheat, soy, sesame), the others that must be labelled elsewhere (celery, mustard, lupin, mollusks, sulphites, gluten) and anything typed. Research first. Every ingredient, meal and shake is tagged, and nothing with an allergen is ever suggested. Always have something else ready. Always say "check the label".

As built: src/lib/allergens.ts. `ALLERGENS` is the list people tick (the 9 of the FDA, the rest of the 14 of the UK and EU, and gluten), `RULES` reads the words of a food and leans to the safe side, and `readTyped` handles anything typed. Every suggestion goes through `blockedBy`: `canHave` (shakes), `mealFits` and `shakeFits` (recipes, also their steps), `suits` (plain foods) and `safeLines` (tips). A new tip or food list needs the same. Meals with an allergen are left out whole, never swapped. Search and scans still find everything, with "May have milk. Check the label." (src/components/Allergy.tsx). Scanned products use the allergens on the label (`Food.has`). Rice drink and hemp hearts were added so there is always a shake. allergens.test.ts checks every allergen against words written by hand. `profile.allergies` undefined means never asked, [] means none.

**9G. The day's goal**
- A chart of the day, kind words along the way, snack ideas in the evening when they are short, low-calorie ideas when they are done early.
- Going over depends on the goal: fine for a bulk, close to the target for the middle goals, not for fat loss. Never shame, never "make up for it", and no numbers under 18.

As built: src/lib/dayline.ts (the line, the words, how much room each goal has), src/data/snacks.ts (ideas by kind) and src/components/DayLine.tsx, on the Plan tab (part `day`) and the Eat tab. Ticked meals now save their time (`at`). `upperFor`: a bulk has 500 kcal of room above the target, because a bigger surplus mostly adds fat (Helms 2023), the middle goals 10%, fat loss 100 kcal. The words change through the day while the app is open. Every hour or two with the app closed needs the reminder server (Needs Dan).

**9H. Sleep**
- Hours of sleep in the daily check. Research how sleep changes training. A short night gives a kinder, lighter day and more encouragement.
- Watches and rings: see "Needs Dan".

As built: src/lib/sleep.ts (hours needed by age from the CDC, how short a night was, the week, bedtime), src/data/pep.ts (kind words and sleep tips: add a line for more variety), src/components/HoursPicker.tsx, DayCheckCard.tsx (Plan and Workout) and SleepCard.tsx (Progress). Hours are saved in `store.checks[date].hours`. More than an hour under what their age needs makes the workout one set shorter through the same `isBadDay` as before, with "I want the full workout" one tap away. The times they really kept are `bed` and `up` in the same check (Dan, December 22, 2026; src/components/NightTimes.tsx). Hours follow from them (less 15 minutes to fall asleep) and can be fixed. `realTimes` puts their real bedtime of the last 14 nights next to the best one for when they really get up, with a step of at most 30 minutes. Dan, December 23, 2026: more hours and times to pick from. One night has every half hour from 3 to 12 (`HOUR_CHOICES`), the wake time every half hour from 4 AM to noon (`WAKE_CHOICES`), and `bedtimesFor` lists every bedtime that gives enough sleep for their age, with the best one marked. Any other time can be typed. **Sleep schedule** (Dan, December 23, 2026): `/sleep`, src/pages/Sleep.tsx, src/lib/sleepplan.ts. People add what they must be on time for (work, school, sport, other: days, start, end, how long before they get up), saved as `planner.starts`, for every age and also night shifts. Sport can be before school, after school or a game (`when`), every week or on one `date`, and school can pause for a break (`from`). There is no free list with the start time of every US school, so the school form opens a web search with the words they type (never saved) or fills in the state average for high schools from src/data/schooltimes.ts, marked as a guess until they check it. `nightsFor` gives a wake time and bedtime for each night from those, their own workouts and their own events in the app. It keeps the same times every day and only moves a night when it has to: at most 1 hour later on free days, 2 under 18. A normal night is never planned shorter than their age needs. Nights saved before December 24, 2026 are in `planner.nights`. `TonightCard` on Plan shows the coming night, and the bedtime reminder follows it (`beds` in src/lib/reminders.ts). The bedtime reminder (kind `bed`) is off until they switch it on, and is the only one that may go off in the quiet hours.

**9I. Timeline**
- Day 1 to year 1, then 1 to 5 years, then 5 to 10, made one section at a time. Big badges with small ones between them. A button shows the whole story, and the year summary looks back on the milestones.

As built: src/lib/timeline.ts (`sections`: day 1 to year 1, year 1 to 5, 5 to 10, then steps of 5, each opened by the big badge that ends the one before), src/components/Road.tsx, src/pages/Badges.tsx and src/pages/Story.tsx (`/story`, also linked from the year badge and the yearly check). Earned badges sit on the day they were earned. Ones ahead are sorted by a guess from the days a week, and no date is shown. Badge art: Dan picked "Forged metal". The files are in public/badges, named in src/data/badgeart.ts. The 21 main ones come from the badge generator, the years and counts between them from `python3 tools/badges-more.py <folder with generate_badges.py> public/badges`. A badge without art gets a plain medal.

**9J. All plans, and sport plans**
- Everyone can see every plan and switch, always asked first.
- Sport and position: research first (sources in Credits), then what that position needs: strength, power, size, conditioning, injury-prone areas. Body weight is shown as what is common, never as a goal under 18.

As built: src/pages/Plans.tsx (`/plans`) and src/lib/plans.ts list every goal for their age and every training week. A tap shows what they have to do and now next to new, and only "Yes, use this plan" changes it, with Undo. `bestPlan` puts a badge on one plan: from the weight for their height for adults, always steady growth under 18. Fat loss is not offered below the healthy weight for their height (`tooLight`, also in the quiz). src/data/sports.ts has 12 sports with positions: needs (1 to 3), areas to protect, the smaller exercises that go first (`work`) and common weights. src/lib/sportplan.ts and src/pages/Sport.tsx (`/sport`) turn that into tips. Saved as `profile.sport` (null means skipped), asked in the quiz after "Which one?". Workouts follow it only when `on` is true: `slotsFor` in src/lib/program.ts keeps the big lifts and puts the smaller exercises of the position first. Days never change. Weights are shown only to adults of the sex that was measured, never for weight classes, always as "common" and with the pace that is healthy. No study found means no number. A new sport or position is one entry in sports.ts, and sports.test.ts checks it.

**9J, part 2. Seasons, sport tests and the full plan (Dan, December 23, 2026)**
- Check if someone is in season or off season and train for it: off season for size and strength, in season for running and stamina while strength stays. The season never changes the workout days.
- Not only tips: a whole plan for the months ahead with workouts, running, food and size, from their goal, age, sport, position and results such as a 40-yard dash.

As built: `profile.sport.season` ('off' or 'in') and `turn` (first or last game). src/lib/season.ts makes three phases: off, pre (the last 6 weeks before the first game) and in. The switch between them (src/components/SeasonCard.tsx) is the first thing on Plan and Workout and on the full plan, one tap at any time (Dan, December 23, 2026: easy, quick and easy to find). It is hidden during a workout. When the day comes the app asks, it never switches between in and off by itself. `volumeFor` gives `GenProfile.volume`: 'more' is one extra set on big lifts (not for new lifters, under 14 or fat loss, and only when no exercise is lost), 'less' is 2 sets, about 2 reps left and fewer exercises. Workouts only follow it when `sport.on` is true, and their own plan never changes. `extrasFor` has the running, sprints and jumps, `foodFor` the eating, `WHY` the reasons. src/lib/results.ts and src/data/tests.ts hold the tests (`/results`, saved as `store.results`): hand and electronic times are never mixed, and comparisons are only shown for males from 14, with the group named, because those are the players the studies tested. No readable high school 40-yard averages per position were found, so none are shown. src/lib/fullplan.ts and src/pages/FullPlan.tsx (`/full-plan`) work the whole plan out from the answers each time, so it always matches Plan and Workout; only `store.fullPlan` {since, kg} is saved. Under 18 it shows no weight, calories or size to reach, and sends them to their doctor for the growth chart. Sources are in src/data/seasonsources.ts and on Credits.

**9J, part 3. Run times by sport (Dan, December 24, 2026)**
- Each sport shows the run times people really record in it, timed by stopwatch or lasers. The times say how much goes to legs and sprints, to running or to muscle.
- A sport that is not there: "What other sport do you do?", then we research it and add it. Sports are only ever added.

As built: src/data/tests.ts has the tests, `FOR_SPORT` the list for each sport or position ("track:sprint"), and `usualFor` what we may compare with: same sex, from 14, about the same age or `grown`, and only numbers from a source in seasonsources.ts. `hand` on a test is what a stopwatch reads too fast; without it a stopwatch and lasers are never compared. A line drill is never compared, because courts differ. `adviceOf` in src/lib/results.ts turns the newest times into speed, stamina or muscle, and src/components/LeadCard.tsx (on `/results` and `/sport`) shows what each choice does to their week, worked out by the same code that builds it. Only a tap saves it, as `sport.lead`: speed puts leg exercises first (`sportWork`) with 4 sets (`sportFocus`, unless they picked upper body) and 2 sprint days off season, stamina gives a second running day and no extra lifting sets, muscle keeps sprints and running at once a week. Days, calories and children under 14 never change by it. src/data/drills.ts has a sprint and a stamina workout for each sport, shown under "Next to your lifting". 10 sports were added. To add one: a line in sports.ts (with `also`, the words people type), `FOR_SPORT` and drills.ts. The tests fail when something is missing. People ask for a sport with a note (kind `sport`).

**Every sport, every position (Dan, December 31, 2026: "include everyone and not single out specific groups of people", "for every sport, make sure you get every single position")**

As built: 73 sports in src/data/sports.ts and src/data/moresports.ts, checked against the high school (NFHS), college (NCAA), Olympic and Paralympic lists. Never sorted, named or hidden by boys or girls (a test checks the words): `SPORT_GROUPS` are kinds of sport. The picker (src/components/SportPicker.tsx) has a search (`findSports`) by sport, other words and position, then the groups. `old: true` is a sport or position from before that still works for people who picked it and is never offered again: never delete one. `like` lets a position use the tests, drills and studies of another one. `event` is what a competition is called, `kinds` asks "Which one do you do?". src/lib/bodycare.ts adds care cards next to the lifting: `bends` flexibility, `hands` wrists and shoulders, `grips` fingers (under 18 no campus board with the feet off). `leaps` counts the jumps of practice. `looks` is for sports judged on looks: never a size at any age, only "eat enough" and when to see a doctor. No comparisons for the new sports, because no fair study was found. Sports in a wheelchair are not there yet: they need workouts done sitting down. A doctor or physical therapist should read the care cards, and coaches the drills. To add a sport: a line in moresports.ts, `FOR_SPORT`, drills.ts, and the tests say what is missing.

**Kickers and punters (Dan, December 30, 2026: "they work on a lot of leg activities")**

As built: `kicks: true` on a position in src/data/sports.ts (now football `k`) adds two cards to `extrasFor`, on `/sport` and `/full-plan`: Kicking and Flexible hips (src/lib/kicking.ts). `KICK_CAP` is the most balls in a day, warm-up kicks included: 50 from 18, 40 from 14 to 17, 20 under 14. Off season and getting ready: 3 days a week, 2 under 14, never two in a row. In season one bigger day, then less every day until the game. Never raise the caps under 18. Those numbers come from kicking coaches, not from studies, and the ones under 14 are our own careful choice: a coach or sports doctor should read them. With a sore knee or lower back it says to stop kicking first. When `on` is true, leg exercises get 4 sets (`sportFocus`), from 14, unless they picked an area or something to put first. Workout days never change.

**9K. Exact ingredients**
- Scan the barcode of their own peanut butter, honey or powder, and use its exact numbers in every shake. Reading a photo of a food: see "Needs Dan".

As built: src/components/PhotoRead.tsx takes one photo and looks for a barcode, then a nutrition label, then the name on the front. src/lib/reader.ts reads the words on the phone with two small networks (PP-OCRv6 from PaddleOCR, in public/reader, made from 31 MB to 6 MB by tools/slim-reader.py; they run in reader.worker.ts, the plain maths is in textfind.ts, about 10 MB to download on first use). On 34 real US label photos from Open Food Facts it got all five main numbers right on 29, where tesseract.js got 10, and it also reads photos taken sideways. src/lib/readpack.ts goes back to tesseract.js (src/lib/ocr.ts, public/ocr) only on phones that can not run it, src/lib/labelread.ts turns them into numbers and checks them against the calories, and the person always checks the form before it is saved. Photos are never sent or kept. src/lib/namesearch.ts searches Open Food Facts by name: only after a tap, 10 a minute, only the words in the box. src/lib/exact.ts and src/components/UseInShakes.tsx put a product's numbers in place of ours for one ingredient in every shake (`store.food.exact`, applied by `registerExact`; `BASE` keeps our own numbers). Tested with made-up labels. Still to check: real labels on a real iPhone and Android, and a real name search. A photo of food without a label needs a paid AI service and a server: at the prices of December 2026 well under one cent a photo with a small model, plus an account and a key that only the server knows.

**Needs Dan before it can be built:** reading photos of food (a paid AI service and a server), watches and rings (Oura, Fitbit and others need accounts with each company and a server; Apple Health can only be read by a real iPhone app), and messages every hour or two with the app closed (the reminder server from Step 7).

## Later (not now)
Who has done the most workouts, side by side with other users (needs accounts and opt-in; not for under 18). Vouchers for the year badges.

A public feed where users share what they made: recipes, shakes and workouts (needs a server, reporting, and Dan or a moderator approving each one before others see it). Dan, December 23, 2026: always ask the person who made it first. A "Share this shake?" step says exactly what others would see, is off until they say yes, is asked for each thing on its own, and can be taken back at any time. Without a yes it stays on their phone. A shake is only offered for sharing when it helped someone move toward their goal. No names, and nothing from people under 18 until that is checked with a professional.

Learning from many users' results to improve and add plans (opt-in only, no names, adults only, needs a server and a privacy policy; Dan approves every new plan before it goes live). The same trends can guide research into new recipes and shakes that fit what helps people, so later users get more options. Dan approves each recipe and shake before it ships, and the age rules still apply. Everything shared stays anonymous: no names, emails or identifying details, group results only, and never one person's data shown to anyone else.

Account backup and phone-to-phone transfer: sign-in plus automatic cloud backup, so nobody has to export a file. Shares the server from Step 7 and the paid plans. Accounts hold health data, so sign-in needs strong verification: passkeys (fingerprint or face unlock) first, with a PIN or an email verification code as the other choices. Also an optional app lock and encrypted storage. Needs a server, a privacy policy and a health-data privacy review. Off for under 18 until checked with a professional. Keep the manual export and import as a fallback.

Reading a photo or PDF of a plan (needs an AI service and a server), accounts and syncing across devices, calendar checks while the app is closed, Outlook Calendar and Apple Calendar free-time reading, watch support, a friends feed.
