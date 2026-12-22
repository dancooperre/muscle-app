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
- [ ] A test fails if a tab or Settings section has no help text.
- [ ] The tour changes no user data. It works offline, at 390 px wide, in light and dark mode, and with a screen reader.
- [ ] All tests and the build pass.
