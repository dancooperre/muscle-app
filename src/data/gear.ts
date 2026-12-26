/**
 * Every piece of equipment the app can plan with. The quiz asks about each one, in groups.
 * Exercises, warm-ups, cool-downs and cardio are tagged with these ids, so nothing is planned
 * unless the person said they have it.
 */
export type GearId =
  | 'barbell' | 'dumbbells' | 'kettlebells' | 'ez-bar' | 'trap-bar' | 'landmine' | 'sled'
  | 'flat-bench' | 'adj-bench' | 'rack' | 'safety-bars' | 'box' | 'decline-bench' | 'preacher-bench'
  | 'leg-press' | 'hack-squat' | 'leg-curl' | 'leg-extension' | 'back-extension' | 'calf-machine' | 'chest-press' | 'incline-press' | 'shoulder-press' | 'pec-deck' | 'lat-pulldown' | 'row-machine' | 'cables' | 'hip-machine' | 'assisted-pullup'
  | 'bike' | 'outdoor-bike' | 'treadmill' | 'rower' | 'elliptical' | 'stairs' | 'rope' | 'pool'
  | 'pullup' | 'dip-bars' | 'bands' | 'ab-wheel'
  | 'vest' | 'ankle-weights'

/** One thing that is needed. A list means any one of them will do. An empty tag means no equipment. */
export type Need = GearId | GearId[]

export interface GearItem { id: GearId; label: string; hint?: string }
export type GearGroupId = 'free' | 'bench' | 'machines' | 'cardio' | 'body' | 'running'
export interface GearGroup { id: GearGroupId; label: string; hint?: string; items: GearItem[] }

export const GEAR_GROUPS: GearGroup[] = [
  { id: 'free', label: 'Free weights', items: [
    { id: 'barbell', label: 'Barbell and plates' }, { id: 'dumbbells', label: 'Dumbbells' }, { id: 'kettlebells', label: 'Kettlebells' }, { id: 'ez-bar', label: 'EZ curl bar' },
    { id: 'trap-bar', label: 'Trap bar' }, { id: 'landmine', label: 'Landmine' }, { id: 'sled', label: 'Push sled' }] },
  { id: 'bench', label: 'Benches and racks', items: [
    { id: 'flat-bench', label: 'Flat bench' }, { id: 'adj-bench', label: 'Adjustable bench' }, { id: 'rack', label: 'Squat rack' },
    { id: 'safety-bars', label: 'Safety bars' }, { id: 'box', label: 'Sturdy box or step' }, { id: 'decline-bench', label: 'Decline bench' }, { id: 'preacher-bench', label: 'Preacher curl bench' }] },
  { id: 'machines', label: 'Machines', items: [
    { id: 'leg-press', label: 'Leg press' }, { id: 'hack-squat', label: 'Hack squat' }, { id: 'leg-curl', label: 'Leg curl' }, { id: 'leg-extension', label: 'Leg extension' },
    { id: 'calf-machine', label: 'Calf raise machine' }, { id: 'back-extension', label: 'Back extension' }, { id: 'chest-press', label: 'Chest press' }, { id: 'incline-press', label: 'Incline press' },
    { id: 'shoulder-press', label: 'Shoulder press' }, { id: 'pec-deck', label: 'Pec deck' }, { id: 'lat-pulldown', label: 'Lat pulldown' }, { id: 'row-machine', label: 'Row machine' }, { id: 'hip-machine', label: 'Hip machine (in and out)' }, { id: 'assisted-pullup', label: 'Assisted pull-up' }, { id: 'cables', label: 'Cable machine' }] },
  { id: 'cardio', label: 'Cardio', items: [
    { id: 'bike', label: 'Exercise bike' }, { id: 'outdoor-bike', label: 'Outdoor bike' }, { id: 'treadmill', label: 'Treadmill' }, { id: 'rower', label: 'Rowing machine' },
    { id: 'elliptical', label: 'Elliptical' }, { id: 'stairs', label: 'Stair climber' }, { id: 'rope', label: 'Jump rope' }, { id: 'pool', label: 'Pool' }] },
  { id: 'body', label: 'Body and bands', items: [
    { id: 'pullup', label: 'Pull-up bar' }, { id: 'dip-bars', label: 'Dip bars' }, { id: 'bands', label: 'Resistance bands' }, { id: 'ab-wheel', label: 'Ab wheel' }] },
  { id: 'running', label: 'Running weights', hint: 'Only a vest is used for running, and only by adults who turn it on. Ankle weights are never used for running.', items: [
    { id: 'vest', label: 'Weighted vest' }, { id: 'ankle-weights', label: 'Ankle weights' }] },
]

export const ALL_GEAR: GearId[] = GEAR_GROUPS.flatMap((g) => g.items.map((i) => i.id))
export const GEAR_NAME = Object.fromEntries(GEAR_GROUPS.flatMap((g) => g.items.map((i) => [i.id, i.label]))) as Record<GearId, string>
export const MACHINE_IDS: GearId[] = GEAR_GROUPS.find((g) => g.id === 'machines')!.items.map((i) => i.id).filter((i) => i !== 'cables')
/** Youngest age that sees the running weights questions. */
export const RUNNING_WEIGHTS_MIN_AGE = 14

/** What each exercise in the library needs. A test fails when one is missing. */
const BENCH: GearId[] = ['flat-bench', 'adj-bench']
export const EXERCISE_NEEDS: Record<string, Need[]> = {
  'back-squat': ['barbell', 'rack'], 'goblet-squat': ['dumbbells'], 'leg-press': ['leg-press'], 'hack-squat': ['hack-squat'], 'bodyweight-squat': [],
  deadlift: ['barbell'], 'romanian-deadlift': ['barbell'], 'dumbbell-rdl': ['dumbbells'], 'back-extension': ['back-extension'],
  'hip-thrust': ['barbell', BENCH], 'glute-bridge': [],
  'walking-lunge': ['dumbbells'], 'split-squat': ['dumbbells'], 'step-up': ['dumbbells', ['box', 'flat-bench']], 'bw-split-squat': [], 'reverse-lunge': [],
  'seated-leg-curl': ['leg-curl'], 'lying-leg-curl': ['leg-curl'], 'leg-extension': ['leg-extension'],
  'standing-calf-raise': ['calf-machine'], 'seated-calf-raise': ['calf-machine'], 'db-calf-raise': ['dumbbells'], 'bw-calf-raise': [],
  'bench-press': ['barbell', BENCH], 'db-bench-press': ['dumbbells', BENCH], 'db-floor-press': ['dumbbells'], 'machine-chest-press': ['chest-press'],
  'push-up': [], 'incline-push-up': [], 'decline-push-up': [], 'close-grip-push-up': [], 'pike-push-up': [], 'bench-dip': [], dip: ['dip-bars'],
  'incline-db-press': ['dumbbells', 'adj-bench'], 'incline-bench-press': ['barbell', 'adj-bench'], 'incline-machine-press': ['incline-press'],
  'cable-fly': ['cables'], 'db-fly': ['dumbbells', BENCH], 'pec-deck': ['pec-deck'],
  'overhead-press': ['barbell'], 'db-shoulder-press': ['dumbbells'], 'machine-shoulder-press': ['shoulder-press'],
  'lateral-raise': ['dumbbells'], 'cable-lateral-raise': ['cables'], 'incline-front-raise': ['dumbbells', 'adj-bench'],
  'rear-delt-fly': ['dumbbells'], 'reverse-pec-deck': ['pec-deck'], 'face-pull': ['cables'], 'reverse-cable-fly': ['cables'], 'db-shrug': ['dumbbells'],
  'lat-pulldown': ['lat-pulldown'], 'neutral-grip-pulldown': ['lat-pulldown'], 'straight-arm-pulldown': ['cables'], 'pull-up': ['pullup'], 'chin-up': ['pullup'],
  'barbell-row': ['barbell'], 'db-row': ['dumbbells', BENCH], 'bent-over-db-row': ['dumbbells'], 'db-chest-row': ['dumbbells', 'adj-bench'],
  'seated-cable-row': ['cables'], 'chest-supported-row': ['row-machine'], 'machine-row': ['row-machine'], 'inverted-row': [], 'underhand-inverted-row': [],
  'db-curl': ['dumbbells'], 'incline-db-curl': ['dumbbells', 'adj-bench'], 'concentration-curl': ['dumbbells'], 'barbell-curl': [['barbell', 'ez-bar']], 'hammer-curl': ['dumbbells'],
  'cable-curl': ['cables'], 'reverse-cable-curl': ['cables'], 'bayesian-cable-curl': ['cables'],
  'triceps-pushdown': ['cables'], 'one-arm-reverse-pushdown': ['cables'], 'single-arm-pushdown': ['cables'], 'overhead-triceps-extension': ['dumbbells'],
  'skull-crusher': [['ez-bar', 'barbell'], BENCH],
  plank: [], 'side-plank': [], 'weighted-plank': [], 'dead-bug': [], 'russian-twist': [], 'cable-crunch': ['cables'], 'hanging-leg-raise': ['pullup'], 'ab-wheel-rollout': ['ab-wheel'],
  'floor-press': ['barbell', 'rack'], 'trap-bar-deadlift': ['barbell', 'trap-bar'], 'rack-pull': ['barbell', 'rack', 'safety-bars'], 'landmine-press': ['barbell', 'landmine'],
  'power-clean': ['barbell'], 'hang-power-clean': ['barbell'], 'power-snatch': ['barbell'], 'clean-and-jerk': ['barbell'],
  'arnold-press': ['dumbbells'], 'triceps-dip': ['dip-bars'], 'cable-woodchop': ['cables'], 'wrist-curl': ['dumbbells'], 'reverse-wrist-curl': ['dumbbells'],
  'prone-y-raise': [], 'single-leg-rdl': [], 'sliding-leg-curl': [], 'nordic-curl': [], burpee: [],
  'front-squat': ['barbell', 'rack'],
  'low-bar-squat': ['barbell', 'rack'],
  'sumo-deadlift': ['barbell'],
  'stiff-leg-deadlift': ['barbell'],
  'good-morning': ['barbell', 'rack'],
  'decline-bench-press': ['barbell', 'decline-bench'],
  'close-grip-bench-press': ['barbell', BENCH],
  'wide-grip-bench-press': ['barbell', BENCH],
  'push-press': ['barbell'],
  'upright-row': [['barbell', 'ez-bar']],
  'barbell-shrug': ['barbell'],
  'pendlay-row': ['barbell'],
  'underhand-barbell-row': ['barbell'],
  't-bar-row': ['barbell', 'landmine'],
  'reverse-curl': [['barbell', 'ez-bar']],
  'wide-grip-barbell-curl': [['barbell', 'ez-bar']],
  'close-grip-barbell-curl': [['barbell', 'ez-bar']],
  'preacher-curl': [['barbell', 'ez-bar'], 'preacher-bench'],
  'bulgarian-split-squat': ['dumbbells', ['flat-bench', 'adj-bench', 'box']],
  'db-reverse-lunge': ['dumbbells'],
  'lateral-lunge': ['dumbbells'],
  'sumo-squat': ['dumbbells'],
  'db-single-leg-rdl': ['dumbbells'],
  'thruster': ['dumbbells'],
  'db-hang-clean': ['dumbbells'],
  'incline-db-fly': ['dumbbells', 'adj-bench'],
  'decline-db-press': ['dumbbells', 'decline-bench'],
  'front-raise': ['dumbbells'],
  'incline-y-raise': ['dumbbells', 'adj-bench'],
  'triceps-kickback': ['dumbbells'],
  'farmer-carry': ['dumbbells'],
  'spider-curl': ['dumbbells', 'adj-bench'],
  'db-pullover': ['dumbbells', BENCH],
  'rope-pushdown': ['cables'],
  'reverse-grip-pushdown': ['cables'],
  'cable-overhead-extension': ['cables'],
  'high-to-low-cable-fly': ['cables'],
  'low-to-high-cable-fly': ['cables'],
  'pallof-press': ['cables'],
  'cable-pull-through': ['cables'],
  'cable-kickback': ['cables'],
  'wide-grip-cable-row': ['cables'],
  'reverse-grip-pulldown': ['lat-pulldown'],
  'high-foot-leg-press': ['leg-press'],
  'hip-adduction': ['hip-machine'],
  'hip-abduction': ['hip-machine'],
  'assisted-pull-up': ['assisted-pullup'],
  'neutral-grip-pull-up': ['pullup'],
  'straight-leg-raise': ['pullup'],
  'wide-push-up': [],
  'single-leg-hip-thrust': [['flat-bench', 'adj-bench', 'box']],
  'crunch': [],
  'reverse-crunch': [],
  'bicycle-crunch': [],
  'mountain-climber': [],
  'high-plank': [], 'knee-plank': [], 'hollow-hold': [], 'hollow-rock': [], 'bird-dog': [], 'heel-tap': [], 'flutter-kick': [], 'leg-raise': [], 'single-leg-v-up': [], 'v-up': [], 'plank-shoulder-tap': [], 'plank-jack': [], 'plank-leg-lift': [], 'dolphin-push-up': [], 'superman': [], 'curl-up': [], 'toe-touch-crunch': [], 'windshield-wiper': [], 'knee-in-crunch': [], 'x-up': [], 'side-crunch': [], 'reverse-plank': [], 'lean-back-hold': [], 'knee-press-hold': [],
  'standing-bicycle': [], 'standing-side-crunch': [], 'standing-dead-bug': [], 'standing-knee-press': [], 'standing-reach-crunch': [], 'sumo-side-bend': [], 'lying-march': [], 'marching-bridge': [], 'one-leg-bridge': [], 'bear-hold': [], 'bear-rock': [], 'bear-shoulder-tap': [], 'single-leg-stretch': [], 'double-leg-stretch': [], 'scissor-stretch': [], 'straight-leg-lower': [], 'plank-step': [], 'plank-hip-dip': [], 'side-plank-dip': [], 'plank-walk': [], 'walkout': [], 'plank-up-down': [], 'spider-plank': [], 'cross-climber': [], 'plank-arm-leg': [], 't-plank': [], 'side-v-up': [], 'side-plank-crunch': [], 'rolling-ball': [], 'bridge-walkout': [], 'far-one-leg-bridge': [], 'reverse-plank-lift': [], 'swimmers': [], 'superman-rock': [], 'v-sit': [], 'tuck-up': [],
  'sissy-squat': [],
  'sled-push': ['sled'],
  'band-squat': ['bands'], 'band-good-morning': ['bands'], 'band-chest-press': ['bands'], 'band-row': ['bands'], 'band-pulldown': ['bands'],
  'band-lateral-raise': ['bands'], 'band-pull-apart': ['bands'], 'band-curl': ['bands'], 'band-pushdown': ['bands'],
  'kb-goblet-squat': ['kettlebells'], 'kb-deadlift': ['kettlebells'], 'kb-swing': ['kettlebells'], 'kb-press': ['kettlebells'], 'kb-row': ['kettlebells'],
  'kb-around-the-world': ['kettlebells'], 'kb-side-swing': ['kettlebells'], 'kb-side-bend': ['kettlebells'], 'kb-seated-pass': ['kettlebells'], 'kb-toss': ['kettlebells'],
  'kb-halo': ['kettlebells'], 'kb-belt-to-overhead': ['kettlebells'], 'kb-high-pull': ['kettlebells'], 'kb-clean': ['kettlebells'],
  'kb-clean-press': ['kettlebells'], 'kb-snatch': ['kettlebells'], 'kb-one-arm-swing': ['kettlebells'], 'kb-push-press': ['kettlebells'],
  'kb-half-kneeling-press': ['kettlebells'], 'kb-bottoms-up-press': ['kettlebells'], 'kb-thruster': ['kettlebells'], 'kb-rack-squat': ['kettlebells'],
  'kb-reverse-lunge': ['kettlebells'], 'kb-side-lunge': ['kettlebells'], 'kb-rdl': ['kettlebells'], 'kb-single-leg-deadlift': ['kettlebells'],
  'kb-suitcase-deadlift': ['kettlebells'], 'kb-sumo-deadlift': ['kettlebells'], 'kb-windmill': ['kettlebells'], 'kb-turkish-get-up': ['kettlebells'],
  'kb-figure-8': ['kettlebells'], 'kb-plank-drag': ['kettlebells'], 'kb-russian-twist': ['kettlebells'], 'kb-sit-up': ['kettlebells'],
  'kb-floor-press': ['kettlebells'], 'kb-gorilla-row': ['kettlebells'], 'kb-curl': ['kettlebells'], 'kb-squat-curl': ['kettlebells'],
  'kb-triceps-extension': ['kettlebells'], 'kb-farmer-carry': ['kettlebells'], 'kb-suitcase-carry': ['kettlebells'], 'kb-rack-carry': ['kettlebells'],
}
