/**
 * What is new, in plain words. For each update people will notice, add one entry at the TOP with the next number:
 * a name of 2 to 4 words and 2 or 3 short lines. The newest one is shown once after updating, and Settings keeps the list.
 */
export interface Update { n: number; name: string; /** YYYY-MM-DD */ date: string; lines: string[] }
export const UPDATES: Update[] = [
  { n: 47, name: 'Watch My Form', date: '2026-12-23', lines: ['New: film a few reps of a squat, curl or push-up, and hear the one thing to fix.', 'It runs on your phone. The video is never sent, and thrown away right after.', 'It is a beta, so tell us when a tip is wrong.'] },
  { n: 46, name: 'Scan It Anywhere', date: '2026-12-23', lines: ['Scan while you log a meal, build a shake or add to a recipe.', 'Tell us how much in cups, spoons, ounces, fluid ounces, grams, milliliters or pieces.', 'A scanned peanut butter or milk counts its own numbers in your shakes.'] },
  { n: 45, name: 'Scan for Everyone', date: '2026-12-23', lines: ['Scan a food now works at every age, on Eat and on Plan.', 'Under 18 you see allergens and what a food is good for, without calories or scores.'] },
  { n: 44, name: 'Smoother Moves', date: '2026-12-23', lines: ['Every exercise animation is recorded again, with arms that bend more naturally.', 'Resistance bands are now one smooth, flat band.', 'Cable ropes hang and bend like a real rope.'] },
  { n: 43, name: 'Scan Up Front', date: '2026-12-23', lines: ['18 or older? Scan a food is now the first button on Eat, and on Plan too.', 'Point your camera at a barcode, or take a picture of the label.'] },
  { n: 42, name: 'Lights Out', date: '2026-12-23', lines: ['Write down when you went to bed and when you got up.', 'See your real bedtime next to the best one for you, with a small step for tonight.'] },
  { n: 41, name: 'Stronger Than You Were', date: '2026-12-23', lines: ['New badges for gains: your new bests, 50% stronger, double and triple.', 'Also for a big day, for breaking through, and for steady weeks.', 'What you did before counts too.'] },
  { n: 40, name: 'What Did You Eat?', date: '2026-12-23', lines: ['Type or say any meal, like "2 eggs and toast", and we look up the numbers.', 'From a restaurant? Search it, or use the numbers on the menu.', 'It goes on the line of your day, and says how you stand on your plan.'] },
  { n: 39, name: 'Saved, Next', date: '2026-12-22', lines: ['Tap Save and you see it is saved, then the next thing is ready.', 'After the last one the screen closes by itself.', 'Works for weigh-ins, new maxes, measurements, times and notes.'] },
  { n: 38, name: 'Every Plan, Always', date: '2026-12-22', lines: ['See every plan in the list, also "Build muscle and lose fat".', 'If a plan is not open to you yet, it says why.'] },
  { n: 37, name: 'Sharper Moves', date: '2026-12-22', lines: ['All 103 animations are recorded again, with better arms and grips.', 'Resistance bands now sit where they should.'] },
  { n: 36, name: 'New Moves', date: '2026-12-22', lines: ['9 new exercises, each with its own animation, from trap bar deadlift to wrist curl.', 'Animations for swimming, jump rope, the elliptical and the stair climber.', 'Have a trap bar or a landmine? Tick it under More, with your equipment.'] },
  { n: 35, name: 'Onward and Upward', date: '2026-12-22', lines: ['Progress shows a path for your weight, with your next round number.', 'Get ahead of it, and the path moves up with you.', 'Every lift shows its next heavier weights, and about when.'] },
  { n: 34, name: 'Beat Your Best', date: '2026-12-22', lines: ['Before each set you see your best so far, and what would beat it.', 'Beat it, and we cheer right away.', 'New exercise? You set the first weight, and it stays for your next sets.'] },
  { n: 33, name: 'Your Turn', date: '2026-12-22', lines: ['This app is still in testing. Tell us what is wrong or missing.', 'Suggest an exercise or a recipe. You choose who gets your notes.', 'See where the tape goes when you measure yourself.'] },
  { n: 32, name: 'Pick Your Position', date: '2026-12-22', lines: ['See every plan next to yours. Nothing changes until you say yes.', 'Tell us your sport and position, and see what to work on.', 'Say yes, and your workouts are built for that position.'] },
  { n: 31, name: 'Snap Your Label', date: '2026-12-22', lines: ['Take a picture of a nutrition label. Your phone reads the numbers for you.', 'No label? Search a product by its name.', 'Use your own peanut butter, honey or powder in every shake.'] },
  { n: 30, name: 'Forged in Metal', date: '2026-12-22', lines: ['Every badge has a new forged metal look, and opens its wings when you earn it.', 'See your road from day 1 to year 1. The next part opens when you get there.', '"See my whole story" looks back on your big moments.'] },
  { n: 29, name: 'Sleep Makes Muscle', date: '2026-12-22', lines: ['Tell us your hours of sleep. A short night gets a lighter workout and kind words.', 'Progress shows your week of sleep and when to go to bed.', 'You can switch on a bedtime reminder.'] },
  { n: 28, name: 'Your Day in One Line', date: '2026-12-22', lines: ['A line climbs toward your goal as you eat, next to your usual day.', 'Kind words along the way, and snack ideas when you are short in the evening.', 'Done early? It suggests light snacks, or more food when you bulk.'] },
  { n: 27, name: 'Safe on Your Plate', date: '2026-12-22', lines: ['Tell us your food allergies: the common ones, or type your own.', 'Shakes, meals and tips leave them out and always have something else.', 'Foods you search or scan warn you when they may have one. Still read the label.'] },
  { n: 26, name: 'Fill in the Blanks', date: '2026-12-22', lines: ['Your own workout now starts as a list with empty places.', 'Tap a place, search any exercise, and it goes right in.'] },
  { n: 25, name: 'Make It Yours', date: '2026-12-22', lines: ['Pick your color, your letters and how big everything is.', 'Move the parts of your Plan tab around, or hide what you do not use.', 'One tap brings the default back. Find it under More, Appearance.'] },
  { n: 24, name: 'Your Tracker', date: '2026-12-22', lines: ['Open the app and see your day, your week and your next badge right away.', 'Weigh in or add a new max any time, also for an earlier day.', 'Quick buttons for how-to videos and changing your plan.'] },
  { n: 23, name: 'Exactly How You Like It', date: '2026-12-22', lines: ['Shake builder: type exact amounts in cups, spoons, ounces or grams.', 'Every amount shows in all the usual measures, in recipes too.', '"I drank this" shows what it added to your day, and offers another one.'] },
  { n: 22, name: 'See It for Real', date: '2026-12-22', lines: ['Every demo lets you choose: our animation or a video of a real person.', 'The full video is always one tap away.'] },
  { n: 21, name: 'Find Any Move', date: '2026-12-22', lines: ['Exercises has its own tab in the bar at the bottom.', 'Search, or filter by muscle, part of a muscle, equipment and level.', 'Turn on "Only what I can do now" to see what fits your equipment.'] },
  { n: 20, name: 'Open Kitchen', date: '2026-12-22', lines: ['About 190 meals with pictures. Tap one for the whole recipe.', 'Sort by easy, medium or hard, and by snacks, regular or larger meals.', 'Star what you like, or type what you made and see more like it.'] },
  { n: 19, name: 'Your Secret Recipe', date: '2026-12-22', lines: ['Shake builder: tap "Other" and type anything you add yourself.', 'We tell you how it helps, and can use it in every shake.', 'What you type stays on your phone.'] },
  { n: 18, name: 'No Bench, No Problem', date: '2026-12-22', lines: ['Missing something? Tap "I don\'t have it" on any exercise.', 'Pick another one, or let us recommend until you have what it needs.', 'We remember, so it is not planned again.'] },
  { n: 17, name: 'Double Day', date: '2026-12-22', lines: ['Finished and still fresh? Tap "Do another workout" at the bottom.', 'It trains other muscles and leaves the rest of your week alone.'] },
  { n: 16, name: 'Badge Hunter', date: '2026-12-22', lines: ['Earn badges for your workouts and for every year with the app.', 'See how close your next badge is on the Progress tab.', 'Changing an answer now updates everything at once.'] },
  { n: 15, name: 'Happy Birthday', date: '2026-12-22', lines: ['Add your birth date and your plan keeps up with your age.', 'On your 18th birthday the adult goals and creatine open by themselves.', 'Your birth date stays on your phone.'] },
  { n: 14, name: 'Your Way', date: '2026-12-22', lines: ['Create your own workout for today from an empty list.', 'Clips for nine resistance band moves.', 'Ages 14 to 17 can add one scoop of protein powder a day, with an OK from a parent.'] },
  { n: 13, name: 'Same Weight, New You', date: '2026-12-22', lines: ['New goal: gain muscle and stay at the same weight.', 'The app watches your waist and your lifts, because the scale will not move much.', 'Pick it in Settings, under Training.'] },
  { n: 12, name: 'In Rotation', date: '2026-12-22', lines: ['Every workout day now gives you three workouts to pick from.', 'Search any exercise, and tick or swap what you want to do.', 'Exercises for different muscles take turns, so you wait less between sets.'] },
  { n: 11, name: 'Right on Time', date: '2026-12-22', lines: ["Today's list, reminders and calendar alerts.", 'Missed a workout? The app offers a new day for it.', 'A walkthrough and a Help page explain everything.'] },
  { n: 10, name: 'Watch It Grow', date: '2026-12-22', lines: ['Weigh in and see your trend, records and strength charts.', 'Every Sunday the app checks your pace and offers changes.', 'Log body measurements, and tell us how you slept.'] },
  { n: 9, name: 'See the Move', date: '2026-12-22', lines: ['Short looping clips show good form.', 'The exercise library has how-to steps and tips for every move.'] },
  { n: 8, name: 'Bigger Bulk', date: '2026-12-22', lines: ['Max bulk is our biggest eating plan, with lots of carbs and protein.', 'There is a gentler version for ages 14 to 17.'] },
  { n: 7, name: 'Fuel Up', date: '2026-12-22', lines: ['Tick off meals and fill your daily target.', 'Build a shake that fits what you still need today.', 'The shopping list writes itself.'] },
  { n: 6, name: 'Hands Free', date: '2026-12-22', lines: ['Tap Start once and the timer runs your workout.', 'Train with up to three partners on one phone.'] },
  { n: 5, name: 'Smart Weights', date: '2026-12-22', lines: ['Find your strength in week 1, so every weight fits you.', 'The app offers more weight when you have earned it. You decide.', 'We only plan with equipment you have.'] },
  { n: 4, name: 'Bring Your Plan', date: '2026-12-22', lines: ['Build your own plan, or paste one you already have.', 'Spreadsheets work too, and they never leave your phone.'] },
  { n: 3, name: 'Gym Mode', date: '2026-12-22', lines: ['One exercise at a time, with a rest clock and a voice.', 'Put the app on your home screen and use it with no internet.'] },
  { n: 2, name: 'Pick Up the Weights', date: '2026-12-21', lines: ['Your workouts, with weights you can really load.', 'Swap an exercise or move a workout in one tap.'] },
  { n: 1, name: 'First Rep', date: '2026-12-20', lines: ['Answer a few questions and get your plan.', 'Everything stays on your phone.'] },
]
export const LATEST = UPDATES[0].n
/** "Update 12: In Rotation" */
export const updateTitle = (u: Pick<Update, 'n' | 'name'>): string => `Update ${u.n}: ${u.name}`
/** The updates to show once. Someone whose phone never saved a number only gets the newest one. */
export const unseen = (seen?: number): Update[] => (seen === undefined ? UPDATES.slice(0, 1) : UPDATES.filter((u) => u.n > seen))
