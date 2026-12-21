import type { Equipment } from '../lib/types'

export type Muscle =
  | 'chest' | 'lats' | 'upper back' | 'shoulders' | 'rear delts' | 'biceps' | 'triceps' | 'forearms'
  | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'core' | 'traps'
export type Injury = 'shoulder' | 'lower back' | 'knee' | 'wrist' | 'elbow'
export type Pattern =
  | 'squat' | 'hinge' | 'lunge' | 'glute' | 'legCurl' | 'legExt' | 'calf'
  | 'hPush' | 'incPush' | 'fly' | 'vPush' | 'sideDelt' | 'rearDelt'
  | 'vPull' | 'hPull' | 'biceps' | 'triceps' | 'core' | 'traps'
export type Region = 'upper' | 'lower' | 'core'

export interface Exercise {
  id: string
  name: string
  pattern: Pattern
  equipment: Equipment
  region: Region
  primary: Muscle[]
  secondary: Muscle[]
  /** big compound lift: 6 to 10 reps. Others: 8 to 12. */
  big: boolean
  /** machines and simple moves: used first for people who are new */
  simple: boolean
  /** sore spots that rule this exercise out */
  avoid: Injury[]
  /** first-time working weight as a fraction of body weight (per hand for dumbbells, whole bar for barbells) */
  startPct: number
  steps: string[]
  tips: string[]
}

const LOWER: Pattern[] = ['squat', 'hinge', 'lunge', 'glute', 'legCurl', 'legExt', 'calf']
const regionOf = (p: Pattern): Region => (p === 'core' ? 'core' : LOWER.includes(p) ? 'lower' : 'upper')

interface Opts { big?: boolean; simple?: boolean; avoid?: Injury[]; start?: number; sec?: Muscle[] }
const x = (id: string, name: string, pattern: Pattern, equipment: Equipment, primary: Muscle[], o: Opts, steps: string[], tips: string[]): Exercise => ({
  id, name, pattern, equipment, region: regionOf(pattern), primary, secondary: o.sec ?? [],
  big: !!o.big, simple: !!o.simple, avoid: o.avoid ?? [], startPct: o.start ?? 0, steps, tips,
})

export const EXERCISES: Exercise[] = [
  // ---- squat pattern ----
  x('back-squat', 'Barbell back squat', 'squat', 'barbell', ['quads', 'glutes'], { big: true, avoid: ['knee', 'lower back'], start: 0.6, sec: ['hamstrings', 'core'] },
    ['Set the bar on your upper back, feet shoulder width, toes slightly out.', 'Brace your belly, sit down and back until thighs are parallel.', 'Drive up through the whole foot, keeping your chest tall.'],
    ['Knees track over your toes.', 'Use safety bars in a rack and never squat without them.']),
  x('goblet-squat', 'Goblet squat', 'squat', 'dumbbells', ['quads', 'glutes'], { big: true, simple: true, start: 0.2, sec: ['core'] },
    ['Hold one dumbbell upright against your chest.', 'Sit straight down between your knees, elbows inside your knees.', 'Stand up by pushing the floor away.'],
    ['Keep your chest up so the weight stays close.', 'A good first squat: easy to learn and safe to fail.']),
  x('leg-press', 'Leg press', 'squat', 'machines', ['quads', 'glutes'], { big: true, simple: true, avoid: ['knee'], start: 1.0, sec: ['hamstrings'] },
    ['Sit with your back flat against the pad, feet shoulder width on the plate.', 'Lower until your knees are about 90 degrees.', 'Press back up without locking your knees hard.'],
    ['Keep your hips glued to the seat.', 'Do not let your lower back round at the bottom.']),
  x('hack-squat', 'Hack squat machine', 'squat', 'machines', ['quads'], { simple: true, avoid: ['knee'], start: 0.6, sec: ['glutes'] },
    ['Stand on the platform with shoulders under the pads.', 'Lower slowly until thighs are parallel.', 'Push up through your heels.'],
    ['Place feet a little forward for more glutes.', 'Control the way down, do not bounce.']),
  x('bodyweight-squat', 'Bodyweight squat', 'squat', 'bodyweight', ['quads', 'glutes'], { simple: true, start: 0 },
    ['Stand feet shoulder width, arms out in front.', 'Sit back and down until thighs are parallel.', 'Stand up tall.'],
    ['Slow 3 second lowering makes it much harder.', 'Add a backpack once 12 reps is easy.']),
  // ---- hinge ----
  x('deadlift', 'Barbell deadlift', 'hinge', 'barbell', ['hamstrings', 'glutes', 'upper back'], { big: true, avoid: ['lower back'], start: 0.8, sec: ['quads', 'forearms', 'core'] },
    ['Bar over mid foot, hinge down and grip just outside your knees.', 'Brace, push the floor away and keep the bar against your legs.', 'Stand tall, then lower the bar the same way.'],
    ['Never round your lower back.', 'Start light: it is the lift where form matters most.']),
  x('romanian-deadlift', 'Romanian deadlift', 'hinge', 'barbell', ['hamstrings', 'glutes'], { big: true, avoid: ['lower back'], start: 0.6, sec: ['core'] },
    ['Hold the bar at your thighs, soft knees.', 'Push your hips back, sliding the bar down your legs to mid shin.', 'Squeeze your glutes to stand up.'],
    ['Feel a stretch in the back of your thighs.', 'Keep the bar touching your legs all the way.']),
  x('dumbbell-rdl', 'Dumbbell Romanian deadlift', 'hinge', 'dumbbells', ['hamstrings', 'glutes'], { simple: true, avoid: ['lower back'], start: 0.2, sec: ['core'] },
    ['Hold a dumbbell in each hand in front of your thighs.', 'Hinge at the hips, pushing them back, dumbbells slide down your legs.', 'Stand tall by driving your hips forward.'],
    ['Soft knees, flat back.', 'Stop when your hamstrings feel tight.']),
  x('back-extension', 'Back extension', 'hinge', 'machines', ['hamstrings', 'glutes'], { simple: true, avoid: ['lower back'], start: 0, sec: ['core'] },
    ['Set the pad at hip height and cross your arms.', 'Lower your torso with a straight back.', 'Raise until your body is in a straight line.'],
    ['Do not hyperextend at the top.', 'Squeeze your glutes at the top.']),
  x('hip-thrust', 'Barbell hip thrust', 'glute', 'barbell', ['glutes'], { big: true, start: 0.6, sec: ['hamstrings'] },
    ['Sit with your upper back against a bench, bar over your hips.', 'Drive your hips up until your body is level.', 'Lower under control.'],
    ['Chin tucked, ribs down.', 'Use a pad on the bar.']),
  x('glute-bridge', 'Glute bridge', 'glute', 'bodyweight', ['glutes'], { simple: true, start: 0, sec: ['hamstrings'] },
    ['Lie on your back, knees bent, feet flat.', 'Push through your heels and lift your hips.', 'Squeeze at the top, lower slowly.'],
    ['Pause for 2 seconds at the top.', 'Try one leg at a time when it is easy.']),
  // ---- lunge ----
  x('walking-lunge', 'Dumbbell walking lunge', 'lunge', 'dumbbells', ['quads', 'glutes'], { avoid: ['knee'], start: 0.15, sec: ['hamstrings'] },
    ['Hold a dumbbell in each hand.', 'Step forward and lower until both knees are about 90 degrees.', 'Push off the front foot into the next step.'],
    ['Take long enough steps that your front shin stays upright.', 'Keep your torso tall.']),
  x('split-squat', 'Dumbbell split squat', 'lunge', 'dumbbells', ['quads', 'glutes'], { avoid: ['knee'], start: 0.15, sec: ['hamstrings'] },
    ['Stand in a long stride, dumbbells at your sides.', 'Lower your back knee straight down.', 'Push up through the front heel.'],
    ['Do all reps on one leg, then switch.', 'Hold a wall for balance at first.']),
  x('step-up', 'Dumbbell step-up', 'lunge', 'dumbbells', ['quads', 'glutes'], { simple: true, start: 0.15, sec: ['calves'] },
    ['Stand facing a knee high box, dumbbells at your sides.', 'Step up and stand fully on top.', 'Lower slowly with control.'],
    ['Do not push off the back foot.', 'Use a box that keeps your knee at 90 degrees.']),
  x('bw-split-squat', 'Bodyweight split squat', 'lunge', 'bodyweight', ['quads', 'glutes'], { simple: true, avoid: ['knee'], start: 0 },
    ['Stand in a long stride.', 'Lower your back knee toward the floor.', 'Drive up through the front foot.'],
    ['Keep your front heel down.', 'Slow reps make it harder.']),
  // ---- leg isolation ----
  x('seated-leg-curl', 'Seated leg curl', 'legCurl', 'machines', ['hamstrings'], { simple: true, start: 0.3 },
    ['Sit with the pad just above your heels, thighs held down.', 'Curl your heels down and back.', 'Return slowly.'],
    ['Do not lift your hips off the seat.', 'Pause at the bottom for one second.']),
  x('lying-leg-curl', 'Lying leg curl', 'legCurl', 'machines', ['hamstrings'], { simple: true, start: 0.3 },
    ['Lie face down, pad above your heels.', 'Curl your heels toward your glutes.', 'Lower slowly.'],
    ['Keep your hips pressed into the bench.', 'Use a smooth tempo.']),
  x('leg-extension', 'Leg extension', 'legExt', 'machines', ['quads'], { simple: true, avoid: ['knee'], start: 0.4 },
    ['Sit with the pad on your lower shins.', 'Straighten your legs fully.', 'Lower slowly.'],
    ['Pause and squeeze at the top.', 'Skip it if it bothers your knees.']),
  x('standing-calf-raise', 'Standing calf raise', 'calf', 'machines', ['calves'], { simple: true, start: 0.6 },
    ['Stand with shoulders under the pads, balls of your feet on the edge.', 'Lower your heels as far as you can.', 'Rise up onto your toes and pause.'],
    ['Full stretch at the bottom.', 'No bouncing.']),
  x('seated-calf-raise', 'Seated calf raise', 'calf', 'machines', ['calves'], { simple: true, start: 0.3 },
    ['Sit with the pad on your thighs.', 'Lower your heels, then press up onto your toes.', 'Pause at the top.'],
    ['Go slow, with no bouncing at the bottom.', 'Use the full range every rep.']),
  x('db-calf-raise', 'Single leg dumbbell calf raise', 'calf', 'dumbbells', ['calves'], { start: 0.15 },
    ['Hold a dumbbell in one hand and a wall with the other.', 'Stand on one foot on a step edge.', 'Lower the heel, then rise high on your toes.'],
    ['Switch legs after each set.', 'Hold at the top for 1 second.']),
  x('bw-calf-raise', 'Bodyweight calf raise', 'calf', 'bodyweight', ['calves'], { simple: true, start: 0 },
    ['Stand on the edge of a step.', 'Lower your heels, then rise onto your toes.', 'Pause at the top.'],
    ['Do one leg at a time to make it harder.', 'Slow tempo.']),
  // ---- horizontal push ----
  x('bench-press', 'Barbell bench press', 'hPush', 'barbell', ['chest', 'triceps'], { big: true, avoid: ['shoulder'], start: 0.5, sec: ['shoulders'] },
    ['Lie with eyes under the bar, feet planted, shoulder blades squeezed together.', 'Lower the bar to your mid chest.', 'Press up and slightly back to above your shoulders.'],
    ['Use a spotter or safety arms.', 'Keep your wrists straight over your elbows.']),
  x('db-bench-press', 'Dumbbell bench press', 'hPush', 'dumbbells', ['chest', 'triceps'], { big: true, start: 0.2, sec: ['shoulders'] },
    ['Sit with dumbbells on your thighs and lie back, kicking them up.', 'Lower until your elbows are just below the bench.', 'Press up so the dumbbells meet over your chest.'],
    ['Elbows about 45 degrees from your body.', 'Control the way down.']),
  x('machine-chest-press', 'Machine chest press', 'hPush', 'machines', ['chest', 'triceps'], { big: true, simple: true, start: 0.4, sec: ['shoulders'] },
    ['Adjust the seat so the handles are at mid chest height.', 'Press the handles straight forward.', 'Return slowly until you feel a stretch.'],
    ['Keep your back against the pad.', 'Do not lock your elbows hard.']),
  x('push-up', 'Push-up', 'hPush', 'bodyweight', ['chest', 'triceps'], { simple: true, avoid: ['wrist'], start: 0, sec: ['shoulders', 'core'] },
    ['Hands under your shoulders, body in a straight line.', 'Lower your chest to just above the floor.', 'Push back up.'],
    ['Do not let your hips sag.', 'Hands on a bench makes it easier.']),
  x('incline-push-up', 'Incline push-up', 'hPush', 'bodyweight', ['chest', 'triceps'], { simple: true, avoid: ['wrist'], start: 0, sec: ['shoulders', 'core'] },
    ['Put your hands on a sturdy bench, table or counter, a little wider than your shoulders.', 'Keep your body in one straight line and lower your chest to the edge.', 'Push back up. The higher your hands, the easier it is.'],
    ['Easy on the joints: less of your body weight sits on your wrists and shoulders.', 'Move to a lower surface, then the floor, as 12 reps gets easy.']),
  x('dip', 'Chest dip', 'hPush', 'bodyweight', ['chest', 'triceps'], { avoid: ['shoulder', 'elbow'], start: 0, sec: ['shoulders'] },
    ['Support yourself on parallel bars, leaning slightly forward.', 'Lower until your upper arms are about parallel.', 'Press back up.'],
    ['Stop if your shoulders pinch.', 'Add weight with a belt once 12 reps is easy.']),
  // ---- incline push, fly ----
  x('incline-db-press', 'Incline dumbbell press', 'incPush', 'dumbbells', ['chest', 'shoulders'], { big: true, avoid: ['shoulder'], start: 0.18, sec: ['triceps'] },
    ['Set a bench at about 30 degrees.', 'Lower the dumbbells to the sides of your upper chest.', 'Press up and together.'],
    ['Low incline works best for the upper chest.', 'Do not flare your elbows wide.']),
  x('incline-bench-press', 'Incline barbell press', 'incPush', 'barbell', ['chest', 'shoulders'], { big: true, avoid: ['shoulder'], start: 0.4, sec: ['triceps'] },
    ['Set a bench at about 30 degrees, bar over your upper chest.', 'Lower to your upper chest.', 'Press back up.'],
    ['Keep your shoulder blades back.', 'Use a spotter.']),
  x('incline-machine-press', 'Incline machine press', 'incPush', 'machines', ['chest', 'shoulders'], { simple: true, start: 0.3, sec: ['triceps'] },
    ['Adjust the seat so the handles start at upper chest height.', 'Press up and forward.', 'Lower slowly.'],
    ['Back flat against the pad.', 'Smooth reps.']),
  x('cable-fly', 'Cable fly', 'fly', 'cables', ['chest'], { simple: true, avoid: ['shoulder'], start: 0.1 },
    ['Set the pulleys at chest height, one handle in each hand.', 'With a slight bend in your elbows, bring your hands together in front.', 'Open slowly until you feel a stretch.'],
    ['Think of hugging a tree.', 'Do not go too far back.']),
  x('db-fly', 'Dumbbell fly', 'fly', 'dumbbells', ['chest'], { avoid: ['shoulder'], start: 0.1 },
    ['Lie on a bench with the dumbbells over your chest, palms facing.', 'Lower out to the sides with soft elbows.', 'Bring them back together.'],
    ['Stop when you feel a stretch.', 'Use a lighter weight than a press.']),
  x('pec-deck', 'Pec deck', 'fly', 'machines', ['chest'], { simple: true, start: 0.3 },
    ['Sit with your back flat, arms on the pads.', 'Bring the pads together in front of your chest.', 'Return slowly.'],
    ['Squeeze for one second.', 'Keep your shoulders down.']),
  // ---- vertical push ----
  x('overhead-press', 'Barbell overhead press', 'vPush', 'barbell', ['shoulders', 'triceps'], { big: true, avoid: ['shoulder', 'lower back'], start: 0.35, sec: ['core'] },
    ['Bar at your collarbones, hands just outside your shoulders.', 'Squeeze your glutes and press the bar straight up, head moves back then through.', 'Lower to your collarbones.'],
    ['Do not lean back.', 'Keep your ribs down.']),
  x('db-shoulder-press', 'Dumbbell shoulder press', 'vPush', 'dumbbells', ['shoulders', 'triceps'], { big: true, simple: true, avoid: ['shoulder'], start: 0.15 },
    ['Sit or stand with dumbbells at shoulder height.', 'Press them straight up until your arms are straight.', 'Lower to ear height.'],
    ['Keep your wrists over your elbows.', 'Sit with back support if you can.']),
  x('machine-shoulder-press', 'Machine shoulder press', 'vPush', 'machines', ['shoulders', 'triceps'], { big: true, simple: true, start: 0.3 },
    ['Adjust the seat so handles are at shoulder height.', 'Press up until your arms are nearly straight.', 'Lower slowly.'],
    ['Back flat against the pad.', 'Do not shrug.']),
  x('pike-push-up', 'Pike push-up', 'vPush', 'bodyweight', ['shoulders', 'triceps'], { simple: true, avoid: ['shoulder', 'wrist'], start: 0 },
    ['Start in a downward dog position, hips high.', 'Bend your elbows and lower your head toward the floor.', 'Push back up.'],
    ['Put your feet on a step to make it harder.', 'Keep your elbows slightly in.']),
  // ---- delts, traps ----
  x('lateral-raise', 'Dumbbell lateral raise', 'sideDelt', 'dumbbells', ['shoulders'], { start: 0.05 },
    ['Hold light dumbbells at your sides.', 'Raise your arms out to shoulder height, elbows soft.', 'Lower slowly.'],
    ['Lead with your elbows.', 'Light weight, no swinging.']),
  x('cable-lateral-raise', 'Cable lateral raise', 'sideDelt', 'cables', ['shoulders'], { simple: true, start: 0.05 },
    ['Stand side on to a low pulley, handle in the far hand.', 'Raise your arm out to shoulder height.', 'Lower slowly.'],
    ['Do not shrug.', 'Keep a small bend in your elbow.']),
  x('rear-delt-fly', 'Bent-over rear delt fly', 'rearDelt', 'dumbbells', ['rear delts'], { start: 0.05, sec: ['upper back'] },
    ['Hinge forward with a flat back, dumbbells hanging.', 'Raise your arms out to the sides.', 'Lower slowly.'],
    ['Squeeze your shoulder blades gently.', 'Keep it light.']),
  x('reverse-pec-deck', 'Reverse pec deck', 'rearDelt', 'machines', ['rear delts'], { simple: true, start: 0.2, sec: ['upper back'] },
    ['Sit facing the pad, handles in front at shoulder height.', 'Pull your arms back and out.', 'Return slowly.'],
    ['Do not shrug.', 'Keep your chest on the pad.']),
  x('face-pull', 'Cable face pull', 'rearDelt', 'cables', ['rear delts', 'upper back'], { simple: true, start: 0.15 },
    ['Set a rope at face height.', 'Pull the rope toward your face, elbows high.', 'Return slowly.'],
    ['Pull the rope apart at the end.', 'Great for shoulder health.']),
  x('db-shrug', 'Dumbbell shrug', 'traps', 'dumbbells', ['traps'], { simple: true, start: 0.25, sec: ['forearms'] },
    ['Hold dumbbells at your sides.', 'Lift your shoulders straight up toward your ears.', 'Lower slowly.'],
    ['No rolling.', 'Pause for a second at the top.']),
  // ---- vertical pull ----
  x('lat-pulldown', 'Lat pulldown', 'vPull', 'machines', ['lats'], { big: true, simple: true, start: 0.5, sec: ['biceps', 'upper back'] },
    ['Hold the bar a little wider than your shoulders, thighs under the pad.', 'Pull the bar to your upper chest, elbows down and back.', 'Return slowly with your arms fully straight.'],
    ['Do not lean back far.', 'Think of pulling your elbows to your pockets.']),
  x('pull-up', 'Pull-up', 'vPull', 'pullup', ['lats'], { big: true, avoid: ['elbow', 'shoulder'], start: 0, sec: ['biceps', 'upper back'] },
    ['Hang from a bar with hands just outside your shoulders.', 'Pull your chest toward the bar.', 'Lower fully under control.'],
    ['Use a resistance band for help if needed.', 'No kipping.']),
  x('chin-up', 'Chin-up', 'vPull', 'pullup', ['lats', 'biceps'], { big: true, avoid: ['elbow'], start: 0, sec: ['upper back'] },
    ['Hang with palms facing you, hands shoulder width.', 'Pull until your chin passes the bar.', 'Lower fully.'],
    ['Slightly easier than a pull-up.', 'Do not swing.']),
  // ---- horizontal pull ----
  x('barbell-row', 'Barbell row', 'hPull', 'barbell', ['upper back', 'lats'], { big: true, avoid: ['lower back'], start: 0.5, sec: ['biceps', 'rear delts'] },
    ['Hinge forward with a flat back, bar hanging at your shins.', 'Pull the bar to your lower ribs.', 'Lower under control.'],
    ['Do not stand up as you pull.', 'Keep your neck in line with your spine.']),
  x('db-row', 'One-arm dumbbell row', 'hPull', 'dumbbells', ['upper back', 'lats'], { big: true, simple: true, start: 0.25, sec: ['biceps'] },
    ['Put one hand and knee on a bench, dumbbell in the other hand.', 'Pull the dumbbell to your hip.', 'Lower fully.'],
    ['Keep your back flat.', 'Do not twist your torso.']),
  x('seated-cable-row', 'Seated cable row', 'hPull', 'cables', ['upper back', 'lats'], { big: true, simple: true, start: 0.5, sec: ['biceps'] },
    ['Sit tall with feet braced, handle in both hands.', 'Pull the handle to your belly, shoulder blades together.', 'Return with straight arms.'],
    ['Do not rock back and forth.', 'Pause for a second at your belly.']),
  x('chest-supported-row', 'Chest-supported machine row', 'hPull', 'machines', ['upper back', 'lats'], { simple: true, start: 0.4, sec: ['biceps', 'rear delts'] },
    ['Rest your chest on the pad, grab the handles.', 'Pull your elbows back.', 'Return slowly.'],
    ['Great for a sore lower back.', 'Do not lift your chest off the pad.']),
  x('inverted-row', 'Inverted row', 'hPull', 'bodyweight', ['upper back', 'lats'], { simple: true, start: 0, sec: ['biceps'] },
    ['Lie under a sturdy bar or table, hold it with straight arms.', 'Pull your chest to the bar, body straight.', 'Lower slowly.'],
    ['Bend your knees to make it easier.', 'Feet higher makes it harder.']),
  // ---- biceps ----
  x('db-curl', 'Dumbbell curl', 'biceps', 'dumbbells', ['biceps'], { simple: true, start: 0.1, sec: ['forearms'] },
    ['Stand with dumbbells at your sides, palms forward.', 'Curl them up to your shoulders.', 'Lower slowly.'],
    ['Keep your elbows by your sides.', 'No swinging.']),
  x('barbell-curl', 'Barbell curl', 'biceps', 'barbell', ['biceps'], { avoid: ['wrist', 'elbow'], start: 0.3, sec: ['forearms'] },
    ['Hold the bar shoulder width, palms up.', 'Curl it to your chest.', 'Lower slowly.'],
    ['Do not lean back.', 'An EZ bar is kinder on the wrists.']),
  x('hammer-curl', 'Hammer curl', 'biceps', 'dumbbells', ['biceps', 'forearms'], { simple: true, start: 0.1 },
    ['Hold dumbbells with palms facing each other.', 'Curl up without turning your wrists.', 'Lower slowly.'],
    ['Elbows pinned to your sides.', 'Good if regular curls hurt your wrists.']),
  x('cable-curl', 'Cable curl', 'biceps', 'cables', ['biceps'], { simple: true, start: 0.2 },
    ['Face a low pulley with a straight bar.', 'Curl the bar up to your shoulders.', 'Lower slowly.'],
    ['Constant tension all the way.', 'Stay tall and keep your torso still.']),
  // ---- triceps ----
  x('triceps-pushdown', 'Triceps pushdown', 'triceps', 'cables', ['triceps'], { simple: true, start: 0.2 },
    ['Face a high pulley, hold the rope or bar with elbows at your sides.', 'Push down until your arms are straight.', 'Return slowly to chest height.'],
    ['Elbows do not move forward.', 'Squeeze at the bottom.']),
  x('overhead-triceps-extension', 'Overhead triceps extension', 'triceps', 'dumbbells', ['triceps'], { avoid: ['elbow', 'shoulder'], start: 0.15 },
    ['Hold one dumbbell with both hands overhead.', 'Bend your elbows to lower it behind your head.', 'Extend back up.'],
    ['Keep your elbows pointing forward.', 'Use a lighter weight at first.']),
  x('skull-crusher', 'EZ bar skull crusher', 'triceps', 'barbell', ['triceps'], { avoid: ['elbow'], start: 0.2 },
    ['Lie on a bench holding the bar over your chest.', 'Bend your elbows to lower it toward your forehead.', 'Extend back up.'],
    ['Keep your upper arms still.', 'Stop short of pain in your elbows.']),
  x('close-grip-push-up', 'Close-grip push-up', 'triceps', 'bodyweight', ['triceps', 'chest'], { simple: true, avoid: ['wrist'], start: 0 },
    ['Place your hands under your chest, close together.', 'Lower your chest to your hands, elbows along your sides.', 'Push back up.'],
    ['Knees down to make it easier.', 'Do not flare your elbows.']),
  // ---- core ----
  x('plank', 'Plank', 'core', 'bodyweight', ['core'], { simple: true, start: 0 },
    ['Rest on your forearms, body in a straight line.', 'Squeeze your glutes and belly.', 'Hold, breathing steadily.'],
    ['Count each second as a rep.', 'Do not let your hips sag.']),
  x('cable-crunch', 'Cable crunch', 'core', 'cables', ['core'], { simple: true, start: 0.2 },
    ['Kneel facing a high pulley, rope by your head.', 'Curl your ribs toward your hips.', 'Return slowly.'],
    ['Move your spine, not your hips.', 'Exhale on the way down.']),
  x('hanging-leg-raise', 'Hanging knee raise', 'core', 'pullup', ['core'], { avoid: ['shoulder'], start: 0 },
    ['Hang from a bar.', 'Raise your knees to your chest.', 'Lower slowly.'],
    ['Do not swing.', 'Straight legs when it gets easy.']),
  x('dead-bug', 'Dead bug', 'core', 'bodyweight', ['core'], { simple: true, start: 0 },
    ['Lie on your back, arms up, knees bent over your hips.', 'Lower opposite arm and leg toward the floor.', 'Return and switch sides.'],
    ['Keep your lower back pressed into the floor.', 'Move slowly.']),
  // ---- more bodyweight: everyone can do these, and a bodyweight-only plan is built from them ----
  x('decline-push-up', 'Feet-up push-up', 'incPush', 'bodyweight', ['chest', 'shoulders'], { avoid: ['wrist', 'shoulder'], start: 0, sec: ['triceps', 'core'] },
    ['Put your feet on a chair or bed and hands on the floor, a bit wider than your shoulders.', 'Lower your chest to the floor with a straight body.', 'Press back up without sagging your hips.'],
    ['The higher your feet, the harder it is.', 'Squeeze your glutes to keep your body in one line.']),
  x('prone-y-raise', 'Floor Y raise', 'rearDelt', 'bodyweight', ['rear delts', 'upper back'], { simple: true, start: 0, sec: ['traps'] },
    ['Lie face down with your arms straight out in a Y shape, thumbs up.', 'Lift your arms off the floor by squeezing your shoulder blades.', 'Hold one second and lower slowly.'],
    ['Keep your neck long and look at the floor.', 'Small, controlled lifts work better than big swings.']),
  x('single-leg-rdl', 'Single-leg hip hinge', 'hinge', 'bodyweight', ['hamstrings', 'glutes'], { avoid: ['lower back'], start: 0, sec: ['core'] },
    ['Stand on one leg with a soft knee and hold a wall or chair for balance if you need to.', 'Push your hips back and reach toward the floor as the other leg lifts behind you.', 'Squeeze your glute to stand tall again.'],
    ['Keep your back flat, not rounded.', 'Do the same reps on both legs.']),
  x('sliding-leg-curl', 'Towel hamstring curl', 'legCurl', 'bodyweight', ['hamstrings'], { start: 0, sec: ['glutes'] },
    ['Lie on your back with your heels on a towel on a smooth floor and hips lifted.', 'Slide your heels toward your hips, keeping your hips up.', 'Slowly slide them back out.'],
    ['Keep your hips high the whole time.', 'Go slower on the way out to make it harder.']),
  x('reverse-lunge', 'Reverse lunge', 'lunge', 'bodyweight', ['quads', 'glutes'], { simple: true, avoid: ['knee'], start: 0, sec: ['hamstrings'] },
    ['Stand tall with your feet together.', 'Step one foot back and lower until both knees are about 90 degrees.', 'Push through your front foot to stand back up.'],
    ['Stepping back is kinder on your knees than stepping forward.', 'Hold a wall or chair if your balance wobbles.']),
  x('side-plank', 'Side plank', 'core', 'bodyweight', ['core'], { simple: true, avoid: ['shoulder'], start: 0 },
    ['Lie on your side with your elbow under your shoulder.', 'Lift your hips so your body is in a straight line.', 'Hold, breathe, then switch sides.'],
    ['Do not let your hips drop.', 'Bend your bottom knee to make it easier.']),
  x('bench-dip', 'Chair dip', 'triceps', 'bodyweight', ['triceps'], { avoid: ['shoulder', 'wrist'], start: 0, sec: ['chest', 'shoulders'] },
    ['Sit on the edge of a sturdy chair and put your hands beside your hips.', 'Slide your hips off and lower until your elbows are about 90 degrees.', 'Press back up with your triceps.'],
    ['Keep your hips close to the chair.', 'Stop if your shoulders feel pinched.']),
  x('underhand-inverted-row', 'Underhand inverted row', 'biceps', 'bodyweight', ['biceps', 'lats'], { simple: true, start: 0, sec: ['upper back'] },
    ['Lie under a sturdy table or low bar and grip it with your palms facing you.', 'Pull your chest to the bar with your body straight.', 'Lower slowly until your arms are straight.'],
    ['Make sure the table or bar is solid before you pull.', 'Bend your knees to make it easier.']),

  // ---- resistance bands: no weight to track, so progress with reps, then a stronger band ----
  x('band-squat', 'Banded squat', 'squat', 'bands', ['quads', 'glutes'], { simple: true, start: 0, sec: ['core'] },
    ['Stand on the band and hold the other end at your shoulders.', 'Sit down and back until your thighs are parallel.', 'Stand up against the band.'],
    ['Keep your knees in line with your toes.', 'Use a stronger band or slow down when it gets easy.']),
  x('band-good-morning', 'Banded good morning', 'hinge', 'bands', ['hamstrings', 'glutes'], { simple: true, avoid: ['lower back'], start: 0 },
    ['Stand on the band and loop the other end over your shoulders.', 'Push your hips back with a flat back until you feel your hamstrings stretch.', 'Squeeze your glutes and stand tall.'],
    ['Soft knees, flat back.', 'Move from the hips, not the lower back.']),
  x('band-chest-press', 'Banded chest press', 'hPush', 'bands', ['chest', 'triceps'], { simple: true, start: 0, sec: ['shoulders'] },
    ['Loop the band behind your back and hold the ends at chest height.', 'Press your hands straight out in front of you.', 'Bring them back slowly.'],
    ['Keep your shoulders down, away from your ears.', 'Step forward to make it harder.']),
  x('band-row', 'Banded row', 'hPull', 'bands', ['upper back', 'lats'], { simple: true, start: 0, sec: ['biceps'] },
    ['Anchor the band at chest height or loop it round your feet while sitting.', 'Pull the handles to your ribs and squeeze your shoulder blades.', 'Let your arms straighten slowly.'],
    ['Do not shrug your shoulders.', 'Pause one second at the end of each rep.']),
  x('band-pulldown', 'Banded lat pulldown', 'vPull', 'bands', ['lats'], { simple: true, start: 0, sec: ['biceps'] },
    ['Anchor the band high on a door or bar and kneel facing it.', 'Pull your elbows down toward your ribs.', 'Return slowly with control.'],
    ['Lead with your elbows, not your hands.', 'Keep your chest tall.']),
  x('band-lateral-raise', 'Banded lateral raise', 'sideDelt', 'bands', ['shoulders'], { simple: true, start: 0 },
    ['Stand on the band and hold the ends by your sides.', 'Raise your arms out to the side up to shoulder height.', 'Lower slowly.'],
    ['Lift with your elbows, a little bent.', 'Do not swing your body.']),
  x('band-pull-apart', 'Band pull-apart', 'rearDelt', 'bands', ['rear delts', 'upper back'], { simple: true, start: 0 },
    ['Hold the band in front of you at chest height with straight arms.', 'Pull your hands apart until the band touches your chest.', 'Come back slowly.'],
    ['Keep your arms level with your shoulders.', 'Squeeze your shoulder blades together.']),
  x('band-curl', 'Banded curl', 'biceps', 'bands', ['biceps'], { simple: true, start: 0 },
    ['Stand on the band with the ends in your hands.', 'Curl your hands up to your shoulders.', 'Lower slowly.'],
    ['Keep your elbows at your sides.', 'Do not lean back.']),
  x('band-pushdown', 'Banded triceps pushdown', 'triceps', 'bands', ['triceps'], { simple: true, start: 0 },
    ['Anchor the band high on a door and hold the ends with your elbows at your sides.', 'Press your hands down until your arms are straight.', 'Come back up slowly.'],
    ['Elbows stay pinned to your ribs.', 'Squeeze your triceps at the bottom.']),

  // ---- kettlebells ----
  x('kb-goblet-squat', 'Kettlebell goblet squat', 'squat', 'kettlebells', ['quads', 'glutes'], { big: true, simple: true, start: 0.2, sec: ['core'] },
    ['Hold the kettlebell by the horns against your chest.', 'Sit straight down between your knees.', 'Stand up by pushing the floor away.'],
    ['Keep your chest up.', 'Elbows go inside your knees at the bottom.']),
  x('kb-deadlift', 'Kettlebell deadlift', 'hinge', 'kettlebells', ['hamstrings', 'glutes'], { big: true, simple: true, avoid: ['lower back'], start: 0.35, sec: ['upper back'] },
    ['Stand with the kettlebell between your feet.', 'Push your hips back, grab the handle and keep your back flat.', 'Drive your hips forward to stand tall.'],
    ['Push the floor away rather than pulling with your back.', 'Squeeze your glutes at the top.']),
  x('kb-swing', 'Kettlebell swing', 'hinge', 'kettlebells', ['glutes', 'hamstrings'], { avoid: ['lower back'], start: 0.25, sec: ['core', 'shoulders'] },
    ['Stand with the kettlebell a little in front of you and hinge to grab it.', 'Hike it back between your legs, then snap your hips forward so it floats to chest height.', 'Let it fall and hinge again.'],
    ['The power comes from your hips, not your arms.', 'Learn the hinge first, then add weight.']),
  x('kb-press', 'Kettlebell press', 'vPush', 'kettlebells', ['shoulders', 'triceps'], { avoid: ['shoulder'], start: 0.2, sec: ['core'] },
    ['Hold the kettlebell at your shoulder with your wrist straight.', 'Press it straight overhead.', 'Lower it back to your shoulder with control.'],
    ['Squeeze your glutes so your back does not arch.', 'Do the same reps on each arm.']),
  x('kb-row', 'Kettlebell row', 'hPull', 'kettlebells', ['upper back', 'lats'], { simple: true, start: 0.2, sec: ['biceps'] },
    ['Put one hand on a bench or chair and hold the kettlebell in the other hand.', 'Pull it to your hip, keeping your back flat.', 'Lower until your arm is straight.'],
    ['Do not twist your body.', 'Do the same reps on each side.']),
]

export const EXERCISE_BY_ID: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((e) => [e.id, e]))
export const getExercise = (id: string): Exercise => {
  const e = EXERCISE_BY_ID[id]
  if (!e) throw new Error(`Unknown exercise ${id}`)
  return e
}
