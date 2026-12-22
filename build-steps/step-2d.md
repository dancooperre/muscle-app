## Step 2D: Start screen, start loop, partners, spotter and set suggestions

Needs Step 2C. Adds to gym mode (src/components/GymMode.tsx, src/lib/gym.ts, src/lib/blocks.ts, src/lib/progress.ts). Keep the manual "Done" mode, all saved data and the current quiz working. Do not copy RackCoach's design, sounds or wording.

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
- Running weights are only saved for now. Do not plan weighted running yet, never offer it under 14, and say "coming later" if they ask.
- People who already finished the quiz keep their answers and get one card: "Tell us what else you have." Until they answer, use no-equipment cardio and warm-ups.
- Settings, then Equipment, shows the same groups. Changing it updates future workouts and never past ones.

**Questions before each workout** (one short screen, last answers pre-filled, one tap to accept)
- "How many people are training today?" Just me, 2, 3 or 4. Optional first names, kept on this phone only.
- With 2 or more: "Will someone spot you on the big presses?" Yes or No.
- Just me: "Do you have a spotter or safety bars?" Spotter, Safety bars, or Neither. For Neither, say: "That's okay. We'll go a little lighter so you don't have to fail."
- Only ask about a spotter when today has a lift that uses one. Save the answers with that day's workout.

**Warm-up and cool-down choice** (on that same screen, every time a workout starts)
- "What are you doing today?" Full workout (default), Skip warm-up, Skip cool-down, or Just the main workout. Show the total time next to each choice.
- If a warm-up or cool-down is included, list the equipment it uses, for example "Easy bike", and ask "Do you have these available right now?" Yes, or tap the ones that are missing. Swap each missing one for something that needs no equipment, such as marching on the spot, a brisk walk or moving stretches. This changes today only, not the saved equipment.
- Don't ask about equipment if nothing in those parts needs any.
- Skipping the warm-up drops the cardio and stretches but offers "Keep the light sets of your first big lift? About 2 min." Yes is the default for heavy barbell lifts.
- The choice is for today only and never changes the default times. No guilt messages. A skipped part never counts as a missed or unfinished workout.
- In gym mode, a "Skip to main workout" button shows during the warm-up, and "Finish now" shows once the main workout is done, for people who run short of time.

**Set your weights before you start**
- After the questions, show one list of today's exercises with sets, reps and weight already filled in. Use the user's set weight (the one they last chose or used), or the app's estimate the first time, marked "Our guess. Change it if you know better."
- Plus and minus buttons on every number, only weights they can load. "Looks good" accepts the whole list in one tap. The user's number always wins and becomes their set weight.
- The gym mode screen and the start loop then use these numbers without asking again.
- Save the plan and what they really did separately for every set.
- After the workout, the finish screen has "Change what I did" for sets, reps and weight. Finished workouts can be fixed later too. Any fix updates the next targets, records and suggestions, and never changes the original plan numbers.

**First week: find your starting strength**
- Week 1 is a "Find your strength" week for new users. Everyone else gets the offer once after the update, and it can be skipped or run again from Settings. Say why: "This week we learn what you can lift, so every weight after this fits you."
- Test each lift the first time it comes up that week. No more than 2 hard tests in one workout. Do the rest of that day's sets as normal, a little lighter. A lift that is not tested in week 1 gets tested the next time it comes up.
- Work up in steps: a light set, a medium set, then the test set. Give 2 to 3 minutes of rest before the test set. Ask how the medium set felt to pick the test weight.

| Who | Big lifts | Smaller lifts, machines and dumbbells |
| --- | --- | --- |
| New, under 18, or a sore spot | No max test. 8 to 10 clean reps, stop with 2 to 3 left | Same |
| Beginner and Intermediate | The heaviest weight they can do for about 5 clean reps, stop when the next rep would not be clean | 8 to 10 clean reps, stop with about 1 left |
| Advanced | 5-rep test, or choose a true 1 to 3 rep max with a spotter or safety bars | 8 to 10 clean reps, stop with about 1 left |

- No spotter and no safety bars: test with dumbbells or a machine instead of a heavy barbell press or squat. Never test a true max alone.
- Work out the estimated max from the test: divide the weight by 0.87 for 5 reps, 0.80 for 8 and 0.75 for 10 (NSCA training load chart), and use the reps in between the same way. Count the reps they had left. Call it "estimated max". Bodyweight exercises save best clean reps instead, with no percentages.
- From week 2, starting weights come from the estimated max, rounded down to what they can load: big lifts start at 70% to 75% and build to 80%, smaller lifts 65% to 75%. Keep the rep ranges: big lifts 6 to 10, others 8 to 12. New lifters start at the low end.
- If they set their own weight on the start list, theirs wins. Point it out once if it is above 85% of the estimated max.
- Update the estimate from later good sets of 10 reps or fewer, so nobody needs another test week. Show it on the exercise with a "Why this?" note.
- Only Beginner level and above see "New record" for an estimated max.

**Steady weeks and push weeks**
- Most weeks the weight stays at the user's set weight, and only the reps build up.
- When an exercise has earned more weight under the progression rules, offer it instead of changing it silently: "Push week: try 140 lb on bench? You hit every rep at 135 lb twice." Buttons: "Let's go" and "Stay at 135".
- At most one weight push per exercise every 2 weeks. Spread pushes out, no more than 2 exercises in one workout. No pushes in a deload week, on a Spent day, or after a Hard rating.
- "Stay" is remembered for 2 weeks, with no nagging. If a push goes badly, go back to the set weight and try again in 2 weeks.
- The New level is the exception: small weight increases can come every session while it moves well, but still show the offer.
- This changes the Step 2 rule that raises weight automatically. Update the progression text in this file and its tests to match.

**Already lifted today** (src/components/ActivityLogCard.tsx)
- Bug to fix: the "Log your sport" card filters out lifting, and people who only lift never see the card. Rename it "Log a workout or sport", show it to everyone who works out, and always include Lifting.
- Picking Lifting asks what they trained (Full body, Upper, Lower, Push, Pull, Legs, or pick muscles), minutes, and Fresh, Okay or Spent. Adding exercises, sets and weights is optional.
- If a workout is planned that day, ask: "Does this count as today's workout?" Yes marks it done, and it never shows as missed. No moves today's workout to the next free day, or keeps it if they want both.
- Never plan the same muscles hard the next day after a logged lift. Show a "Why this?" note for any change.
- Also show a small "I already lifted today" button on the Workout tab before starting. It opens the same card.
- Logged lifting counts as a workout day, not a sports day, so it is not added to the activity level twice. Weights typed in update history and targets.
- Leave older logs unchanged.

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
- [ ] One tap on Start runs a 4-exercise, 3-round circuit from top to bottom, rests, goes back to the top and finishes, with no other taps except ratings.
- [ ] "Just the main workout" starts at the first big lift, updates the total time, and leaves the default times unchanged.
- [ ] Marking the bike as missing swaps it for a no-equipment warm-up today only.
- [ ] Weights set on the start list are the ones used all the way through the workout.
- [ ] Fixing a finished workout updates the next target. The planned numbers are still saved.
- [ ] A user with gym machines but no bike never sees a bike in a warm-up, cool-down or cardio plan. Same for every other item.
- [ ] A test fails if any exercise, warm-up or cardio option has no equipment tag, or needs something the quiz never asks about.
- [ ] Existing users keep their old equipment answers.
- [ ] Someone who ticked only Lifting in the quiz can log a lift. Saying it counts marks today's workout done and does not count the day twice.
- [ ] Week 1 has no more than 2 hard tests per workout, and never a heavy barbell test without a spotter or safety bars.
- [ ] A 5-rep test at 174 lb gives an estimated max of 200 lb, and week 2 starts at 140 to 150 lb, rounded down to loadable weights.
- [ ] New lifters, under-18s and sore spots never get a max test.
- [ ] An earned increase is offered, not forced. "Stay" keeps the weight for 2 weeks.
- [ ] Closing the app mid-loop and coming back 10 minutes later logs nothing extra and asks "Still going?"
- [ ] A 3-person rotation gives everyone every exercise once a round, and always gives the bench a spotter.
- [ ] No spotter and no safety bars: an Advanced lifter is offered a dumbbell press, and keeping the barbell lowers it by about 5% to a loadable weight. The saved barbell target stays the same.
- [ ] A push set is only offered with a spotter, and never to the New level or under 18. Only Advanced can go up to 5% heavier in more than one step.
- [ ] Two Hard workouts in a row suggest one set fewer. A manual change beats the suggestion.
- [ ] Workouts saved before this step still show correctly.
- [ ] Tests cover the loop, rotation, spotter weights and set suggestions. All tests and the build pass.
