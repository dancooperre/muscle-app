import { STEP } from '../lib/simple'
import { SETTINGS, type SettingId } from './tabs'

/**
 * Every word of the walkthrough, the small tips and the Help page. New feature? Add a line to TOPICS, and to TOUR if
 * people should see it on day one. `target` is the data-help name of the thing on the screen to point at.
 */
export const WELCOME: { icon: 'workout' | 'bolt' | 'eat' | 'progress'; title: string; text: string }[] = [
  { icon: 'workout', title: 'It plans your workouts', text: 'You get a week of workouts that fits your level, your days and the equipment you have.' },
  { icon: 'bolt', title: 'It coaches you at the gym', text: 'Gym mode shows one exercise at a time, counts your rest and says what is next.' },
  { icon: 'eat', title: 'It helps you eat enough', text: 'You get a daily target, a simple meal list and shakes that make it easier.' },
  { icon: 'progress', title: 'It tracks your progress', text: 'Weigh in and log your lifts. Every Sunday the app shows how you are doing and offers changes.' },
]

export interface Stop { id: string; path: string; target?: string; title: string; text: string }
const setting = (id: SettingId, text: string): Stop => ({ id: `set-${id}`, path: '/more', target: `set-${id}`, title: SETTINGS[id], text })
export const TOUR: Stop[] = [
  { id: 'plan', path: '/plan', target: 'tracker', title: 'Plan', text: 'Your day starts here. The rings fill up as you eat and train, and a tap on them shows your whole day.' },
  { id: 'today', path: '/plan', target: 'today', title: 'Today', text: 'What to train today. Tap the button to start.' },
  { id: 'list', path: '/plan', target: 'list', title: "Today's list", text: 'Tap a name to open it, or the box to check it off.' },
  { id: 'plus', path: '/plan', target: 'plus', title: 'Add anything', text: 'Food, a workout, your weight or your sleep: this one button adds them all.' },
  { id: 'calendar', path: '/plan', target: 'calbutton', title: 'My calendar', text: 'This button is at the top of every tab. It opens your events, workouts, meals and holidays in one place.' },
  { id: 'workout', path: '/workout', target: 'week', title: 'Workout', text: 'Your whole week, Monday to Sunday. Tap a day to see its exercises.' },
  { id: 'gym', path: '/workout', target: 'gym', title: 'Gym mode', text: 'Tap this button at the gym. It leads you through every set, saves as you go, and asks at the end if you are sore.' },
  { id: 'library', path: '/exercises', target: 'library', title: 'Exercises', text: 'Look up any exercise and see how it is done. Filter by muscle, equipment or level.' },
  { id: 'maxes', path: '/maxes', title: 'Maxes', text: 'The most you can lift once on each main lift. Open them with the Maxes box at the top of Workout.' },
  { id: 'eat', path: '/eat', target: 'eat', title: 'Eat', text: 'See how your eating is going today. Ticking off meals is enough, so you never have to weigh food.' },
  { id: 'progress', path: '/progress', target: 'progress', title: 'Progress', text: 'Weigh in here, in the morning before you eat. Your records, charts and My badges are here too.' },
  { id: 'sunday', path: '/checkin', target: 'days', title: 'Sunday check-in', text: 'Every Sunday, tell us which days you are available. Your workouts move to those days.' },
  { id: 'more', path: '/more', title: STEP.tabs ? 'Your settings' : 'More: your settings', text: STEP.tabs ? 'The button at the top right of every tab opens your settings. Let us go through them one part at a time.' : 'Here you can change anything about the app. Let us go through it one part at a time.' },
  setting('plan', 'Use the plan we make, build your own, or bring one you already have.'),
  setting('times', 'Choose how long you train. A change can last a week, until a date, or for good.'),
  setting('gym', 'Switch the voice, the beeps and the hands-free timer on or off.'),
  setting('checks', 'Hide the daily question about sleep, or your weeks in a row, if you do not want them.'),
  setting('data', 'Everything you enter is kept on this phone. Export a backup file now and then to be safe.'),
  setting('updates', 'Get the newest version of the app here. Your data stays as it is.'),
  setting('training', 'Change your goal, your level and the equipment you have. Your plan follows right away.'),
  setting('look', 'Pick light or dark, or let it follow your phone.'),
  setting('units', 'Switch between pounds and kilograms any time.'),
  setting('phone', 'Tell us your phone and calendar, so reminders work the right way.'),
  setting('reminders', 'Choose what we remind you about and when. Set quiet hours, so nothing wakes you up.'),
  setting('erase', 'This deletes everything on this phone, and it asks twice. To start fresh, export a backup first.'),
]

export const TIPS = {
  gym: 'Tap Done after each set and the rest timer starts by itself. With Hands-free on, tap Start once and the timer logs your sets.',
  circuit: 'In a rotation you do one set of each exercise, then go around again. The short clock between them is time to move.',
  partners: 'Everyone gets a job each turn: lift, spot or rest. Swap jobs when the screen changes.',
  import: 'Paste your plan or pick a spreadsheet. You check everything before it is saved.',
  shake: 'Tap what you put in, then slide to the right amount. Every shake you make is kept under My shakes.',
} as const
export type TipId = keyof typeof TIPS

export interface Topic { id: string; group: string; title: string; text: string; path: string; target?: string; /** extra words people may search for */ words?: string; /** only shown to people of 18 and older */ adult?: boolean }
const S = 'Settings'
const set = (id: SettingId, title: string, text: string, words?: string): Topic => ({ id: `${id}-${title}`, group: S, title, text, path: '/more', target: `set-${id}`, words })
export const TOPICS: Topic[] = [
  { id: 'plan', group: 'Plan', title: 'Plan tab', text: 'Shows today: your rings, your workout and your list, then your whole week. Tap the rings to see your day, your calories and your goal.', path: '/plan', target: 'today', words: 'home start' },
  { id: 'list', group: 'Plan', title: "Today's list", text: 'Tap a name to open it, and tap the box to check it off. It holds your workout, meals, shake and protein goal.', path: '/plan', target: 'list', words: 'checklist tick' },
  { id: 'plus', group: 'Plan', title: 'The + button', text: 'Add food, a workout, your weight or your sleep from one place. It floats at the bottom right of Plan.', path: '/plan', target: 'plus', words: 'log add enter scan drink snack weigh' },
  { id: 'inbox', group: 'Plan', title: 'Needs your answer', text: 'Every question we have for you, in one line with a number. Tap it to answer them one at a time, or leave them for later.', path: '/plan', words: 'questions cards bell' },
  { id: 'catch', group: 'Plan', title: 'Update my plan', text: 'If you miss a workout, a card under "Needs your answer" offers a new day for it. Tap "Update my plan" to use it, or "Leave it" to skip it.', path: '/plan', words: 'missed skip catch up' },
  { id: 'time', group: 'Plan', title: "Today's workout time", text: 'Tap the three dots at the top of Workout to set when you train today and add it to your calendar. If one of your own events is at that time, pick a free one.', path: '/workout', target: 'wmore', words: 'calendar busy schedule' },
  { id: 'check', group: 'Plan', title: 'How are you today?', text: 'On Plan. Fill in when you went to bed and got up, or just the hours, and how sore you are. After a short night the workout gets one set shorter, unless you want it all.', path: '/plan', target: 'feel', words: 'sleep sore tired' },
  { id: 'spent', group: 'Plan', title: "I'm spent today", text: 'For days when sport or work wore you out. Open "How are you today?" on Plan. Your workout moves to a free day, and you get some extra food.', path: '/plan', target: 'feel', words: 'tired exhausted' },
  { id: 'log', group: 'Plan', title: 'Log a workout or sport', text: 'Tap the + button on Plan, then Workout, for something you did outside this plan on any day. A lift counts in your workouts, and other things when you tick it.', path: '/plan', target: 'plus', words: 'running already lifted' },
  { id: 'why', group: 'Plan', title: 'Why this?', text: 'Tap it next to any number to see how we picked it.', path: '/plan', words: 'explain reason' },
  { id: 'calendar', group: 'Plan', title: 'My calendar', text: 'Tap Calendar at the top of any tab. Your events, workouts, meals, shopping and holidays are together there. Type events in, or connect Google, Apple or Outlook, and remove one any time.', path: '/calendar', target: 'calendar', words: 'events import link connect remove delete disconnect live sync google apple outlook ics holidays appointment schedule shopping widget month' },
  { id: 'game', group: 'Plan', title: 'Games in your calendar', text: 'A game, meet or tournament in your calendar shows up on Plan. We ask if you play, then offer to move a workout and tell you when to eat.', path: '/plan', words: 'sport match race tournament football' },
  { id: 'week', group: 'Plan', title: 'This week and Next week', text: 'All seven days, with rest days. Tap a day for its details.', path: '/plan', target: 'strip', words: 'calendar days' },
  { id: 'checkin', group: 'Plan', title: 'Sunday check-in', text: 'Weigh in, look back at your week and pick the days you are available. The card shows up on your Plan tab every Sunday.', path: '/checkin', target: 'days', words: 'weekly available rest days' },
  { id: 'midweek', group: 'Plan', title: 'Change my days this week', text: 'Something came up? Pick new days in the middle of the week, and your workouts move.', path: '/checkin?week=this', target: 'days', words: 'rest day move' },

  { id: 'workout', group: 'Workout', title: 'Workout tab', text: "Today's exercises with sets, reps and weights. Tap another day at the top to look ahead.", path: '/workout', target: 'week' },
  { id: 'picks', group: 'Workout', title: 'Pick your workout', text: 'Tap "Change workout" for other workouts that fit today, or tap Create your own workout to start from an empty list. You can change every exercise too.', path: '/workout', target: 'change', words: 'recommended recommendation second third choose other create own' },
  { id: 'saved', group: 'Workout', title: 'My workouts', text: 'Workouts you made and named. Tap one on the Workout tab to use it, or open the list to edit, rename or delete them.', path: '/workouts', words: 'save saved custom own name rename reuse again edit template favorite' },
  { id: 'checklist', group: 'Workout', title: "Today's exercises", text: 'Your rotations as a grid. Tap an exercise to see the best ones to do instead, to move it, or to leave it out today.', path: '/workout', target: 'checklist', words: 'checklist swap remove change' },
  { id: 'search', group: 'Workout', title: 'Find an exercise', text: 'Search by name, muscle or equipment and tap to add it. Or tap a muscle to see its exercises, best first.', path: '/workout', target: 'find', words: 'search add bench triceps biceps' },
  { id: 'places', group: 'Workout', title: 'Rotation grid', text: 'Each row is one rotation. Tap a + to add exercises, tap an exercise to move it or take it out, and tap the pencil to change or delete the row.', path: '/mine', words: 'custom create empty place build rows columns delete' },
  { id: 'kettlebell', group: 'Workout', title: 'Kettlebell complex', text: 'Kettlebells have their own tab when you add exercises. A complex is a row of moves with one bell and no pause between them.', path: '/workout', target: 'grid', words: 'halo swing clean snatch bell flow' },
  { id: 'abs', group: 'Workout', title: 'Quick ab workout', text: 'One tap starts ab moves with no equipment: every move once, a rest, and 3 rounds in all. The clock leads you. It is an extra, so your week stays the same.', path: '/workout', target: 'abs', words: 'core six pack plank crunch hollow hold bicycle kicks bodyweight' },
  { id: 'myabs', group: 'Workout', title: 'Quick abs workout options', text: 'What we recommend today and why, your own, and all of ours. Pick a body part and a level together, or just one, and sort by how hard they are.', path: '/abs', words: 'beginner easy intermediate hard expert challenge difficulty level sort my recommended for you make custom core own edit swap save name delete standing planks pilates' },
  { id: 'recovery', group: 'Workout', title: 'Recovery and stretching', text: 'For a rest day, or when you feel off. Say what feels off, or see ideas from what you trained lately. Below that are all options. It never changes your plan.', path: '/recovery', words: 'recover rest day stretch stretches stretching sore stiff tired stressed sick breathing breathe walk foam roller mobility yoga cool down' },
  { id: 'rotations', group: 'Workout', title: 'Rotations', text: 'You do a set of 3 or 4 exercises for different muscles, then start again at the top. One muscle rests while the next one works.', path: '/workout', target: 'checklist', words: 'circuit superset round straight sets rest' },
  { id: 'gym', group: 'Workout', title: 'Start gym mode', text: 'Goes full screen and takes you through the workout one step at a time. It saves after every set, so you can close the app.', path: '/workout', target: 'gym', words: 'timer rest coach' },
  { id: 'listview', group: 'Workout', title: 'Start in list view', text: 'Tap the three dots at the top of Workout. It shows all exercises at once, and you log sets in any order.', path: '/workout', target: 'wmore' },
  { id: 'startscreen', group: 'Workout', title: 'The start screen', text: 'Skip the warm-up or cool-down, say who trains with you and check your weights. Then tap "Looks good, start".', path: '/workout', target: 'gym', words: 'weights warm-up cool-down spotter' },
  { id: 'hands', group: 'Workout', title: 'Hands-free', text: 'The timer runs the workout and logs each set for you. Tap Fix if you did something else.', path: '/more', target: 'set-gym', words: 'loop automatic auto' },
  { id: 'lock', group: 'Workout', title: 'Next set from your lock screen', text: 'Android: lock your phone in gym mode and your next set shows there. Tap Done, or go up in weight, without unlocking. iPhones do not allow it.', path: '/more', target: 'set-gym', words: 'lock screen notification next button music unlock' },
  { id: 'gymbuttons', group: 'Workout', title: 'Back, Skip, Do later, Swap and Pause', text: 'These are in gym mode. Skip has no penalty, Do later puts the exercise at the end, and Swap gives you another one for the same muscles.', path: '/workout', target: 'gym', words: 'machine taken busy' },
  { id: 'endearly', group: 'Workout', title: 'End early', text: 'At the top of gym mode. Finish the rotation you are in, go to the cool-down or stop right away. What you leave out never counts as missed.', path: '/workout', target: 'gym', words: 'stop quit short time leave shorter' },
  { id: 'addtime', group: 'Workout', title: 'Add time', text: 'Makes a workout longer while you do it. Pick the minutes, then more of the same, new exercises, or your own choice.', path: '/workout', target: 'gym', words: 'extend longer more extra minutes sets' },
  { id: 'rating', group: 'Workout', title: 'Easy, Ideal or Hard', text: 'Rate an exercise after its last set. The app uses it to pick your next weight.', path: '/workout', words: 'rate feel' },
  { id: 'push', group: 'Workout', title: 'Push week', text: 'When you have earned more weight, we ask if you want to try it. "Stay" keeps your weight for 2 weeks.', path: '/workout', words: 'heavier increase progress' },
  { id: 'strength', group: 'Workout', title: 'Find your max', text: 'The heaviest weight you can lift once, on free-weight main lifts and power cleans. The start screen leads you to it, and you can run it again under Training.', path: '/more', target: 'set-training', words: 'max test 1rm' },
  { id: 'wmore', group: 'Workout', title: 'The three dots on Workout', text: 'List view, sets and rest, your workout time, moving to another day and the plate calculator are all in here.', path: '/workout', target: 'wmore', words: 'menu more options' },
  { id: 'table', group: 'Workout', title: 'Sets, rest and times', text: 'Tap the three dots at the top of Workout. Each box is one set. Tap an exercise to add or remove sets, change the rest or rotate it with the next one.', path: '/workout', target: 'wmore', words: 'columns circuit superset details' },
  { id: 'move', group: 'Workout', title: 'Move to another day', text: 'Tap the three dots at the top of Workout. One tap moves the whole workout to a rest day this week.', path: '/workout', target: 'wmore', words: 'reschedule' },
  { id: 'partners', group: 'Workout', title: 'Training partners', text: 'Pick 2, 3 or 4 people on the start screen. One phone tells everyone when to lift, spot or rest.', path: '/workout', target: 'gym', words: 'friends together spotter' },
  { id: 'plates', group: 'Workout', title: 'Plate calculator', text: 'Type a weight and see which plates go on each side of the bar.', path: '/workout', words: 'barbell' },
  { id: 'sore', group: 'Workout', title: 'Are you sore?', text: 'After a workout, tap what is sore and see easy moves, stretches and foam rolling for it. Sore a day later? Tap that day at the top of Workout.', path: '/workout', words: 'soreness pain hurt ache recovery recover foam roller rolling stretch stretching massage' },
  { id: 'fix', group: 'Workout', title: 'Change what I did', text: 'Fix the exercises, sets, reps, weight or day of any workout, also an old one. Your targets, records and counts follow.', path: '/history', words: 'edit mistake wrong date delete history my workouts forgot' },
  { id: 'library', group: 'Workout', title: 'Exercises tab', text: 'Every exercise with a demo and how to do it. Search, or filter by muscle, part of a muscle, equipment and level.', path: '/exercises', target: 'library', words: 'exercise library video how to form' },
  { id: 'cardio-list', group: 'Workout', title: 'Cardio list', text: 'Running, bike, rower, jump rope and more, each with an animation and what to watch. It is at the bottom of the Exercises tab.', path: '/exercises', words: 'run running treadmill swim elliptical stairs bike' },
  { id: 'own', group: 'Workout', title: 'Build or import your own plan', text: 'Pick exercises yourself, or paste a plan or spreadsheet you already have. It is read on your phone and never uploaded.', path: '/mine', words: 'custom excel csv' },

  { id: 'meal', group: 'Eat', title: 'Log a meal', text: 'Type or say what you ate in your own words. We look up each food, and you fix what is off. It takes the place of a meal of your plan, or counts as extra.', path: '/meal', target: 'meal', words: 'food track record restaurant nutrition calories eat' },
  { id: 'eat', group: 'Eat', title: 'Eat tab', text: 'Your meals and your shake for today. Tick them off as you eat.', path: '/eat', target: 'eat' },
  { id: 'again', group: 'Eat', title: 'Eat it again, drink it again', text: 'What you ate before, under Recent, Most common and All, with drinks below. Tap the plus to add it, or the name to change the amount.', path: '/eat', target: 'again', words: 'saved foods repeat same log quick history frequent often snacks desserts meals' },
  { id: 'today-shake', group: 'Eat', title: "Today's shake", text: 'Pick a different shake any day. Drink the same one often and we ask if it should be your default. Every new day starts with your default, and you can still change it.', path: '/eat', target: 'today-shake', words: 'default change shake other favorite' },
  { id: 'made-shake', group: 'Eat', title: 'Log already made shake', text: 'Scan a shake from the store, of any brand, and it counts as your shake today. The ones you had before are one tap.', path: '/eat', target: 'today-shake', words: 'ready made store bought bottle scan barcode qr camera ensure core power premier protein fairlife boost' },
  { id: 'default-shake', group: 'Eat', title: 'Your default shake', text: 'We ask when you had the same shake on 3 days of a week. Yes means every new day starts with it. Set it or take it off any time: tap the shake under My shakes.', path: '/shake', words: 'default usual same every day' },
  { id: 'myshake', group: 'Eat', title: 'My shakes', text: 'Every shake you make, under Most made, Recent and All shakes. Tap one and say if it is the same or changed. The same is logged with one tap.', path: '/eat', target: 'today-shake', words: 'name custom favorite save usual side folder list again' },
  { id: 'servings', group: 'Eat', title: 'Count in servings', text: 'Scan a package or take a picture of its label. Then you can say 2 servings, and we use the serving size on the label.', path: '/scan', words: 'serving size scoop amount powder protein' },
  { id: 'photo', group: 'Eat', title: 'Take a picture of a label', text: 'Your phone reads the numbers and you check them. A picture of the front finds the name to search. Pictures are never sent.', path: '/scan', target: 'photo', words: 'photo camera nutrition facts label ocr' },
  { id: 'exact', group: 'Eat', title: 'Your own products in shakes', text: 'Scan the peanut butter, honey or powder you use and tap "Use this one". Every shake then uses that one.', path: '/scan', words: 'brand exact ingredient whey product' },
  { id: 'plans', group: 'Plan', title: 'All plans', text: 'Every goal and training week in one list. One that is not open to you says why. Tap one to see what you need to do and what would change. You can undo it right away.', path: '/plans', target: 'plans', words: 'switch change bulk cut lean goal' },
  { id: 'sport', group: 'Plan', title: 'Your sport and position', text: 'Type your sport or position, or look by kind. Shows what your position needs and which areas to keep strong. If you say yes, your workouts put that first. Your days stay the same.', path: '/sport', target: 'sport', words: 'cheer dance gymnastics softball wrestling tennis skating football basketball soccer hockey volleyball rugby athlete team cross country track lacrosse golf cycling rowing skiing cheer gymnastics triathlon other sport' },
  { id: 'kicking', group: 'Plan', title: 'Kickers and punters', text: 'Pick football, then Kicker or punter, and say if you are in season. You get the most balls to kick in a day, rest days between, leg swings and stretches.', path: '/sport', words: 'kick punt field goal kickoff leg limit groin hip flexibility stretch' },
  { id: 'fullplan', group: 'Plan', title: 'My full plan', text: 'Your workouts, running, food and size for the months ahead, made from your goal, sport, season and test results. Look first, then say yes. You can undo it.', path: '/full-plan', words: 'program future months bigger off season' },
  { id: 'season', group: 'Plan', title: 'In season or off season', text: 'Got a sport? Tap In season or Off season at the top of Plan or Workout, any time. Workouts get shorter in season and bigger off season. Your days stay the same.', path: '/sport', words: 'games running stamina football soccer preseason' },
    { id: 'lead', group: 'Progress', title: 'Speed, stamina or muscle first', text: 'Your times show if you need more sprints and leg work, more running, or have room for more muscle. Pick one and see what changes first. Your days stay the same.', path: '/results', target: 'lead', words: 'faster legs sprint balance focus times priority' },
  { id: 'results', group: 'Progress', title: 'Sport test results', text: 'The tests of your sport: a 40, 100 meters, a mile, a 5K, a line drill and more. Say if it was a stopwatch or lasers, and see what changed and what to aim for.', path: '/results', target: 'results', words: '40 yard dash forty sprint speed vertical shuttle combine time' },
  { id: 'day', group: 'Eat', title: 'Your day', text: 'Tap the rings on Plan. The solid line is what you had today, the dashed line your usual day. Below it are snack ideas that fit what is left.', path: '/plan', target: 'tracker', words: 'chart progress goal snack evening line' },
  { id: 'fuel', group: 'Eat', title: 'Daily Fuel', text: 'A ring that fills up as you eat: protein, calories, fruit and vegetables. Going over your target never empties it.', path: '/eat', target: 'eat', words: 'ring score', adult: true },
  { id: 'addfood', group: 'Eat', title: 'Add one food or a drink', text: 'Search, type calories or pick a usual portion. This is optional, ticking meals is enough.', path: '/log', words: 'log calories track', adult: true },
  { id: 'scan', group: 'Eat', title: 'Scan a food', text: 'See what is in a package, also while you add to a meal, shake or recipe. Only the barcode number leaves your phone, or the name you search.', path: '/scan', words: 'barcode camera store allergens' },
  { id: 'score', group: 'Eat', title: 'Food score', text: 'From 0 to 100: how well a food fits your goal. Great is 70 or more.', path: '/log', words: 'points rating', adult: true },
  { id: 'shake', group: 'Eat', title: 'Shake builder', text: 'Starts empty. Tap what you put in, set the amounts, then tap "I drank this". It is saved, and the glass is empty again. Need an idea? Our own shakes are at the bottom.', path: '/shake', words: 'recipe protein empty new' },
  { id: 'checks', group: 'Settings', title: 'Rules and checks', text: 'The ages and laws the app follows, and what the monthly check for new laws and recalls found.', path: '/checks', words: 'law legal creatine recall state' },
  { id: 'birth', group: 'Settings', title: 'Your birth date', text: 'Your plan follows your age. At 14 more goals open, and at 18 the adult goals, food logging and creatine. It never leaves your phone.', path: '/quiz?edit=age', words: 'age birthday old 18' },
  { id: 'health', group: 'Workout', title: 'Health check', text: 'A few questions before your first workout, and again after a year. If one is true for you, talk to your doctor first. We only save if you should ask, never which one it was.', path: '/safety', words: 'doctor medical heart pregnant surgery safe terms disclaimer' },
  { id: 'allergies', group: 'Eat', title: 'Food allergies', text: 'Tick yours or type them. Shakes, meals and tips leave them out, and other foods show a warning. We can miss things, so always read the label.', path: '/quiz?edit=allergies', words: 'allergy peanut milk gluten celiac nuts egg soy sesame shellfish lactose' },
  { id: 'powder', group: 'Eat', title: 'Protein powder under 18', text: 'From 14 you can have 2 scoops a day. Under 14 it is 1, and a parent says it is OK first. Food comes first, so our shakes start without it. Started or stopped using it? Change it here.', path: '/more', target: 'powder', words: 'stop start change whey teen supplement creatine' },
  { id: 'other', group: 'Eat', title: 'Other: type your own', text: 'In the shake builder. Type what you add yourself and we say how it helps your goal. If it helps, we can use it in every shake we suggest.', path: '/shake', words: 'ingredient custom own add missing' },
  { id: 'gap', group: 'Eat', title: 'Fill my gap', text: 'Makes your shake bigger or smaller, so it covers what you still need today.', path: '/shake', words: 'calories left', adult: true },
  { id: 'skip-meals', group: 'Eat', title: 'Skip the meal plan', text: 'Rather go with the flow? On Sunday, tap Skip meals this week, or stop the question for good. You can still log what you eat.', path: '/ahead', words: 'no plan off sunday flow not cook' },
  { id: 'kitchen', group: 'Eat', title: 'Pre-made, microwave or no kitchen', text: 'In your meal plan, pick Pre-made for days you do not cook, and say what you can cook with. Meals has a Pre-made button too.', path: '/ahead', words: 'dorm microwave premade ready made frozen canned no stove hotel quick' },
  { id: 'skip-groceries', group: 'Eat', title: 'Skip groceries', text: 'Food at home already, or does someone else buy it? Skip the shopping list once or always. Your meals stay planned.', path: '/shopping', words: 'parents mom dad pantry no shopping list off' },
  { id: 'add-ons', group: 'Eat', title: 'Toppings and add-ons', text: 'Log a taco, burger, salad or snack mix and we ask what it had. Tap it, search it or scan each one. On a logged food, tap Add toppings.', path: '/eat', words: 'topping cheese sauce guacamole extra ingredient trail mix sandwich pizza scan' },
  { id: 'ahead', group: 'Eat', title: 'Meal plan', text: 'Your meals for the week. Say which days you have time to cook, then tap Choose for me or pick your own. Plan ahead for next week too, and change any meal.', path: '/ahead', words: 'meal prep plan ahead week sunday leftovers cook time dinner lunch breakfast menu' },
  { id: 'tastes', group: 'Eat', title: 'Most foods, or only some', text: 'If you only like some foods, tick them once. Your meal plan then stays with those.', path: '/quiz?edit=tastes', words: 'picky eater like dislike foods only some' },
  { id: 'eats', group: 'Eat', title: 'Vegetarian and vegan', text: 'Tell us how you eat, and shakes, meals, snacks and tips only show what fits. Other foods say when they do not. Always read the label.', path: '/quiz?edit=eats', words: 'vegan vegetarian pescatarian plant based meat fish diet dairy-free' },
  { id: 'something', group: 'Eat', title: 'Add something else', text: 'A snack or dessert that is not on our list. Type what it was, scan it or photograph the label, and say how much. Next time it is on your list.', path: '/snacks', words: 'own custom homemade not on the list type other snack dessert' },
  { id: 'snacks', group: 'Eat', title: 'Snacks and desserts', text: 'Good picks for today, things to grab and things to make. Tap + and say how much: a quarter, half, one whole or more. Minus or the X fixes it later.', path: '/snacks', words: 'dessert sweet treat snack cookie ice cream cake chocolate log extra' },
  { id: 'meals', group: 'Eat', title: 'Meals', text: 'Every meal in columns from A to Z: Breakfast, Lunch, Dinner, Sides, Snacks and Desserts. Tap a picture for the recipe, the star to keep it, or the X to hide it.', path: '/meals', words: 'recipe picture easy medium hard snack side sides breakfast lunch column alphabetical large shake smoothie theme food ideas dinner' },
  { id: 'howmuch', group: 'Eat', title: 'How much did you have?', text: 'Type any amount, such as 1.5 or 1/2, and pick cups, spoons, ounces, grams or pieces. The line below shows the same amount in every other measure.', path: '/meal', words: 'portion amount measure cups fluid ounces tablespoon teaspoon grams milliliters units' },
  { id: 'recipes', group: 'Eat', title: 'My recipes', text: 'Paste a list of ingredients to save a recipe. You can share it with a friend by QR code.', path: '/recipes', words: 'cook meals' },
  { id: 'send-list', group: 'Eat', title: 'Send my list', text: 'Share or copy your shopping list, or open your store with the list copied. At some stores you can look up each thing in one tap. You fill the cart and pay there.', path: '/shopping', words: 'walmart kroger costco instacart doordash uber eats pay order delivery text message' },
  { id: 'family', group: 'Eat', title: 'Family', text: 'Add the people you cook for, with their age and allergies. Shared dinners fit everyone, with a portion for each person and one shopping list.', path: '/family', words: 'kids children household partner cook for people portions baby' },
  { id: 'food-cost', group: 'Eat', title: 'Food cost and weekly limit', text: 'About what your planned week costs. Set a limit in dollars and we pick meals that stay under it, or show you what to swap.', path: '/ahead', words: 'price prices money budget cheap spend dollars limit' },
  { id: 'money-check', group: 'Eat', title: 'Money for food', text: 'On the first Sunday of the month we ask how money for food is. The tighter it is, the cheaper the meals we suggest.', path: '/checkin', words: 'budget tight cheap monthly' },
  { id: 'shopping', group: 'Eat', title: 'Shopping list', text: 'What you need for your shakes and planned meals. Tick things off in the store, change amounts, or tap the X for what you have. Tap a price to type what your store asks.', path: '/shopping', words: 'groceries' },
  { id: 'easy', group: 'Eat', title: 'Eating settings', text: 'Hide all numbers, switch off the daily tip, or start an easy week where only protein counts.', path: '/eat', words: 'holiday travel hide numbers', adult: true },

  { id: 'progress', group: 'Progress', title: 'Progress tab', text: 'Your weight, records and strength charts in one place.', path: '/progress', target: 'progress' },
  { id: 'path', group: 'Progress', title: 'Your path', text: 'The dashed line shows where your weight is headed at the pace of your plan, and each lift shows its next weights. Every Sunday the path is checked. It moves up with you, never back.', path: '/progress', words: 'trajectory projection goal future target line' },
  { id: 'weigh', group: 'Progress', title: 'Weigh in', text: 'Type your weight in the morning, before you eat. We look at the average of the week, because one day can jump around.', path: '/progress', target: 'progress', words: 'scale weight trend' },
  { id: 'quickmax', group: 'Progress', title: 'Maxes', text: 'All your maxes in one place. Type in the ones you know, or a better one later. It shows what to use for 3, 5, 8 or 10 reps, and sets your next weight.', path: '/maxes', words: 'new max add pr 1rm strength record' },
  { id: 'anyweigh', group: 'Progress', title: 'Weigh in any day', text: 'Tap the + button on Plan, then Weight. You can also add or fix an earlier day, but never one that has not come yet.', path: '/plan', target: 'plus', words: 'scale weight date' },
  { id: 'sleep', group: 'Progress', title: 'Your sleep', text: STEP.spans ? 'Your average sleep this week, this month, this year and in total, and if that is good for your age. Tap a night of a week to fix it.' : 'Your last 7 nights next to what your age needs. Tap a day to fix it. Pick when you wake up, then choose from the bedtimes that give you enough sleep.', path: '/progress', target: 'sleep', words: 'hours night bedtime tired rest wake up time schedule remind' },
  { id: 'sleepplan', group: 'Progress', title: 'Sleep schedule', text: 'Add work, school, and sports before or after it. You get a bedtime and wake time for each night. We help you find school times, and early events in your calendar count too.', path: '/sleep', words: 'wake up early shift night work school practice game alarm bedtime' },
  { id: 'records', group: 'Progress', title: 'Records and strength', text: 'Your best lift for each exercise, and a chart of how it grows.', path: '/progress', words: 'pr max chart' },
  { id: 'tape', group: 'Progress', title: 'How to measure', text: 'Next to every measurement. It shows where the tape goes and how to hold it, so your numbers can be compared.', path: '/body', words: 'tape waist arm chest thigh calf hips' },
  { id: 'weekly', group: 'Progress', title: 'Weekly check', text: 'If your weight goes too fast or too slow for 2 weeks, we offer a change. Nothing changes unless you say yes.', path: '/checkin', words: 'calories adjust' },
  { id: 'body', group: 'Progress', title: 'Photos and measurements', text: 'Measure your arms, chest and more. From 18 you can also take progress photos, which never leave your phone.', path: '/body', words: 'pictures tape waist' },
  { id: 'lack', group: 'Workout', title: "I don't have it", text: 'On any exercise that needs equipment, also in gym mode. Choose another or let us recommend one. We take the missing thing off your equipment.', path: '/workout', words: 'missing equipment machine bench replace swap broken' },
  { id: 'another', group: 'Workout', title: 'Do another workout', text: 'At the bottom of a finished workout. It trains other muscles than today. Do it on the same day 3 weeks in a row, and the Sunday check-in offers to plan it.', path: '/workout', words: 'second extra two a day double more' },
  { id: 'holiday-badges', group: 'Progress', title: 'Holiday badges', text: 'One for each holiday, for any workout on that day. They stay yours. It is a bonus: resting on a holiday is just as good.', path: '/badges', target: 'holiday-badges', words: 'christmas easter thanksgiving halloween new year' },
  { id: 'streak', group: 'Progress', title: 'Your streak', text: 'Days you used the app and logged a workout, meal, shake, weigh-in or daily check. Days filled in later do not add to it, and rest days never break it. It restarts after 4 empty days.', path: '/plan', target: 'streak', words: 'days in a row flame duolingo' },
  { id: 'badges', group: 'Progress', title: 'Badges', text: 'My badges, at the top of Progress, has every badge you earned. Below them are the ones still ahead and how to earn each one. Rest days never take anything away.', path: '/badges', target: 'badges', words: 'all earned locked streak milestone anniversary confetti trophy' },
  { id: 'buy', group: 'Workout', title: 'What to buy for home', text: 'What to look for in weights, benches, bands and more, cheaper kinds that hold up, and what to avoid. We sell nothing.', path: '/buy' },
  { id: 'vest', group: 'Workout', title: 'Running with a vest', text: 'For adults who own a weighted vest and turn it on. It starts light, tells you the best day, and stays off before a race.', path: '/vest' },
  { id: 'level-up', group: 'Progress', title: 'Moving up a level', text: 'When time, workouts and stronger lifts show you are ready, or your big lifts get stuck, the app offers the next level. It shows what changes, and you choose.', path: '/progress' },
  { id: 'gains', group: 'Progress', title: 'Badges for gains', text: 'You earn these by beating your own past: new bests, 50% stronger, double, triple, a big day, or getting unstuck. Steady weeks add up, and a week off takes nothing away.', path: '/badges', target: 'gains', words: 'badge max record stronger double consistent milestone' },
  { id: 'road', group: 'Progress', title: 'Your road', text: 'All badges on one line: the ones you have and the ones ahead. "See my whole story" looks back on your big moments.', path: '/badges?view=road', target: 'road', words: 'timeline story milestones years' },
  { id: 'goals', group: 'Progress', title: 'My goals', text: 'Set what you want to reach this year, such as a number of workouts or something in your own words. The app keeps track. A goal never changes your plan by itself.', path: '/goals', words: 'goal target resolution new year reach achieve' },
  { id: 'goalhelp', group: 'Progress', title: 'Extra workouts for a goal', text: 'When a goal is behind, we offer a short extra workout that helps it, at most once a week. You pick the day, and it never counts as missed.', path: '/goals', words: 'behind on track help boost add schedule run pull-ups' },
  { id: 'review', group: 'Progress', title: 'Your year in review', text: 'Each January: what you did, the goals you reached and the ones you are getting to. Then you pick new goals. Find older years at the bottom of My goals.', path: '/year', words: 'new year january look back resolution recap wrapped summary goals' },
  { id: 'yearly', group: 'Progress', title: 'Yearly look at your answers', text: 'Once a year, the Sunday check-in shows your answers and asks if anything has changed.', path: '/answers', words: 'questionnaire quiz anniversary' },

  { id: 'form', group: 'Workout', title: 'Check my form', text: 'Film a few reps, and the app names the one thing to fix. The video stays on your phone and is thrown away right after.', path: '/form', words: 'camera video technique angle correct rep squat curl push-up' },
  { id: 'code', group: 'Settings', title: 'Enter a coupon code', text: 'The place for coupon codes. There are none yet, and everything is free right now.', path: '/code', words: 'voucher promo gift discount' },
  { id: 'best', group: 'Workout', title: 'Personal bests', text: 'Before a set you see the best you did with that weight. One more clean rep or a heavier weight is a new best. On easy days it stays quiet.', path: '/workout', words: 'record pr pb beat start weight' },
  { id: 'feedback', group: S, title: 'Help make it better', text: 'Write down a problem, an idea, an exercise or a recipe. It stays on your phone until you tap Share. When we fix it, the app tells you and takes it off your list.', path: '/feedback', target: 'feedback', words: 'bug report suggest contact testing beta' },
  { id: 'more', group: S, title: STEP.tabs ? 'Settings' : 'More tab', text: 'All your settings, this Help page and the exercise library.', path: '/more' },
  set('plan', 'Your plan', 'Switch between the plan we make and your own.'),
  set('times', 'Workout times', 'Minutes for each part, and the times of day you like to train. Pick how long a change lasts.', 'duration shorter longer busy'),
  set('gym', 'Voice and beeps', 'The voice says what is next, and beeps end your rest. Both work only while the app is open.', 'sound music mute'),
  set('checks', 'Check-in and badges', 'Switch the daily sleep question and your badges on or off.'),
  set('data', 'Export and Import', 'Export saves everything in one file. Import puts it back, for example on a new phone. If your phone is full, the app tells you and offers a backup.', 'backup transfer restore save'),
  set('updates', 'Update app', 'Loads the newest version and lists what changed in each update. It never touches what you saved.', 'version new features whats new changes history'),
  set('training', 'Goal, level and equipment', 'Change any of these and your plan follows right away.', 'bulk lean gym home'),
  set('training', 'Edit all my answers', 'Every quiz answer in one list. Tap one to change it.', 'quiz sore injury'),
  { id: 'home-screen', group: S, title: 'On your home screen', text: 'See what is left today without opening the app: a number on the icon, a card in your notifications, one-tap buttons or your calendar widget.', path: '/home-screen', target: 'home-screen', words: 'widget badge icon notification shortcut install' },
  { id: 'holidays', group: S, title: 'Holidays', text: 'Big holidays are off days, and the app and its logo dress up. Choose which ones are off, try a look on, or switch the looks off. You can always train on the day.', path: '/holidays', target: 'holidays-page', words: 'christmas thanksgiving easter halloween summer new year theme sticker day off' },
  { id: 'mylook', group: S, title: 'Make it yours', text: 'Pick a color for the whole app, for the text and for the buttons. Change the letters and the size. Move or hide parts of your Plan tab. One tap brings back the default.', path: '/look', target: 'look-page', words: 'theme font zoom bigger smaller layout order customize colour' },
  set('look', 'Light and dark', 'Auto follows your phone.', 'theme color'),
  set('units', 'Pounds or kilograms', 'Changes every number in the app. Nothing you saved is lost.', 'lb kg feet cm'),
  set('phone', 'Phone and calendar', 'Pick the phone and calendar you use. Your workouts and food plan can go in a Muscle App calendar of their own, if you switch that on.', 'google apple outlook'),
  set('reminders', 'Reminders', 'Pick how, when and about what we remind you. "Test reminder" shows if it works.', 'notifications alerts quiet hours'),
  set('erase', 'Erase all my data', 'Deletes everything on this phone. It asks twice, because it cannot be undone.', 'delete reset'),
]

export const FAQ: { q: string; a: string; path?: string; target?: string }[] = [
  { q: 'How do I put it on my home screen?', a: 'iPhone: open the site in Safari, tap Share, then "Add to Home Screen". Android: open the browser menu and tap "Install app". On an iPhone, export your data first, because the installed app starts empty.', path: '/more', target: 'set-data' },
  { q: 'What if I miss a workout?', a: 'Nothing bad happens. Your Plan tab offers a new day for it, and you can also just skip it.', path: '/plan' },
  { q: 'How does it pick my weight?', a: 'It starts with a safe guess or your test sets. Then it adds reps first, and offers more weight when you hit them all and it was not hard. You can always change it.', path: '/workout' },
  { q: 'Where is my data kept?', a: 'Only on this phone. There is no account. Export a backup file now and then, so you can bring it to a new phone.', path: '/more', target: 'set-data' },
  { q: 'Does it work without internet?', a: 'Yes, after you have opened it once. YouTube videos, looking up a new barcode and Google Calendar need internet.' },
  { q: 'Why did my calories change?', a: 'You said yes to a change in the weekly check, tapped "I\'m spent today", or changed your goal. Tap the rings on Plan, then the small i next to your calories.', path: '/plan' },
]
/** "What can this app do for me?" */
export const SUMMARY = ['Plans your workouts around your level, days and equipment.', 'Leads you through each workout, set by set.', 'Tells you how much to eat, and builds shakes to help.', 'Shows your weight and strength over time, and offers changes on Sundays.', 'Keeps everything on your phone. No account.']

/** Every word has to be found somewhere in the topic. */
export function searchHelp(text: string, adult: boolean): Topic[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  return TOPICS.filter((t) => adult || !t.adult).filter((t) => { const all = `${t.group} ${t.title} ${t.text} ${t.words ?? ''}`.toLowerCase(); return words.every((w) => all.includes(w)) })
}

/** What someone has seen, saved on the phone and in the backup. */
export interface HelpState { /** their answer to "Would you like a quick walkthrough?" */ asked?: 'yes' | 'no'; /** the stop they are at. Missing = not running. */ at?: number; tips: string[]; /** the number of the newest update they were told about */ seen?: number }
export const NO_HELP: HelpState = { tips: [] }
export function cleanHelp(raw: unknown): HelpState {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  return {
    ...(r.asked === 'yes' || r.asked === 'no' ? { asked: r.asked } : {}),
    ...(Number.isInteger(r.at) && (r.at as number) >= 0 && (r.at as number) < TOUR.length ? { at: r.at as number } : {}),
    ...(Number.isInteger(r.seen) && (r.seen as number) >= 0 ? { seen: r.seen as number } : {}),
    tips: Array.isArray(r.tips) ? Object.keys(TIPS).filter((t) => (r.tips as unknown[]).includes(t)) : [],
  }
}
