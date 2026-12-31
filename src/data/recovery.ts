import type { Injury } from './exercises'
import type { GearId } from './gear'
import { SORE_AVOID, SORE_SPOTS, type SoreId } from './sore'
import { MOBILITY, STRETCHES } from './warmups'

/**
 * "Recovery" (Dan, December 30, 2026): easy things for rest days, or for when something feels off. Laid out like Quick abs:
 * recommended first, then all of them. A new option is one entry in RECOVERY, a new move one line in OWN with a source.
 * It never promises that anything heals faster: in studies easy movement and stretching change soreness little or not at all.
 */
export const RECOVERY_SOURCES = {
  cooldown: { name: 'Van Hooren and Peake, 2018', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5999142' },
  mayo: { name: 'Mayo Clinic, a guide to basic stretches', url: 'https://www.mayoclinic.org/stretching/art-20546848' },
  child: { name: "Mayo Clinic, child's pose", url: 'https://www.mayoclinic.org/healthy-lifestyle/stress-management/multimedia/childs-pose/vid-20453580' },
  hips: { name: 'Cleveland Clinic, hip stretches', url: 'https://health.clevelandclinic.org/hip-opening-stretches' },
  nhs: { name: 'NHS, breathing exercises for stress', url: 'https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/' },
  sick: { name: 'Mayo Clinic, exercise and illness', url: 'https://www.mayoclinic.org/healthy-lifestyle/fitness/expert-answers/exercise/faq-20058494' },
} as const

export type MoveKind = 'move' | 'stretch' | 'roll' | 'breathe'
export interface RecoveryMove { name: string; kind: MoveKind; steps: string[]; /** one side, then the other */ sides?: 'arm' | 'leg' | 'side'; avoid: Injury[] }

/** Whole steps for the short cues in warmups.ts, for someone who never did them. */
const HOW_TO: Record<string, { sides?: RecoveryMove['sides']; steps: string[] }> = {
  'arm-circles': { steps: ['Stand tall with your arms out to the sides.', 'Make small circles and let them grow.', 'Change direction halfway.'] },
  'band-pull-apart-free': { steps: ['Stand or sit tall, arms relaxed.', 'Pull your shoulder blades together and hold for a breath.', 'Let go and repeat. Do not shrug.'] },
  'torso-twist': { steps: ['Stand with your feet hip-width apart.', 'Turn your chest slowly to one side, then the other.', 'Keep your hips facing forward.'] },
  'leg-swings': { sides: 'leg', steps: ['Hold on to a wall or something steady.', 'Swing one leg front to back, small and easy.', 'Stand tall and do not force it higher.'] },
  'hip-circles': { steps: ['Stand with your hands on your hips.', 'Make big, slow circles with your hips.', 'Change direction halfway.'] },
  'cat-cow': { steps: ['Get on your hands and knees.', 'Breathe out and round your back.', 'Breathe in and let your belly sink a little. Go slowly.'] },
  'ankle-rocks': { sides: 'leg', steps: ['Stand facing a wall with one foot in front.', 'Push that knee forward over your toes, then back.', 'Keep your heel on the floor.'] },
  'wrist-circles': { steps: ['Hold your arms in front of you, elbows a little bent.', 'Make slow circles with your wrists.', 'Change direction halfway.'] },
  'st-chest': { sides: 'arm', steps: ['Put your forearm on a door frame, elbow at shoulder height.', 'Step through slowly until you feel it in your chest.', 'Stop if your shoulder pinches.'] },
  'st-lats': { steps: ['Kneel and reach both hands far forward on the floor.', 'Sit your hips back toward your heels.', 'Let your chest sink and breathe slowly.'] },
  'st-shoulder': { sides: 'arm', steps: ['Bring one arm across your chest.', 'Hold it with your other arm, above or below the elbow.', 'Keep your shoulder down.'] },
  'st-triceps': { sides: 'arm', steps: ['Lift one arm and bend it, so your hand is behind your head.', 'Hold that elbow with your other hand.', 'Pull gently, never hard.'] },
  'st-biceps': { sides: 'arm', steps: ['Put your palm on a wall, arm straight, a little below your shoulder.', 'Turn your body slowly away from it.', 'Stop at an easy stretch.'] },
  'st-quads': { sides: 'leg', steps: ['Hold on to a wall.', 'Bend one knee and hold that foot behind you.', 'Keep your knees together and stand tall.'] },
  'st-hamstrings': { sides: 'leg', steps: ['Put one heel in front of you, toes up.', 'Bend your other knee a little and lean forward from your hips.', 'Keep your back long.'] },
  'st-glutes': { sides: 'leg', steps: ['Sit on a chair and put one ankle on your other knee.', 'Lean forward with a long back.', 'Stop when you feel it in the side of your hip.'] },
  'st-calves': { sides: 'leg', steps: ['Stand facing a wall, hands on it, one foot back.', 'Keep your back heel down and that leg straight.', 'Lean in until you feel your calf.'] },
  'st-core': { steps: ['Lie face down with your hands under your shoulders.', 'Press your chest up a little, hips on the floor.', 'Go lower if your back pinches.'] },
}
const fromWarmups = (kind: MoveKind, list: typeof STRETCHES) => list.map((m): [string, RecoveryMove] => [m.id, { name: m.name, kind, avoid: SORE_AVOID[m.id] ?? [], ...HOW_TO[m.id] }])

/** Moves only recovery has. */
const OWN: Record<string, RecoveryMove> = {
  'childs-pose': { name: "Child's pose", kind: 'stretch', avoid: ['knee'], steps: ['Kneel and sit back on your heels.', 'Lean forward and rest your forehead on the floor or on your arms.', 'Breathe slowly and let your back relax.'] }, // child
  'hip-flexor': { name: 'Low lunge hip stretch', kind: 'stretch', sides: 'leg', avoid: ['knee'], steps: ['Step one foot forward and put your back knee on something soft.', 'Tuck your hips under a little, chest up.', 'Feel it in the front of your back hip.'] }, // hips
  butterfly: { name: 'Butterfly stretch', kind: 'stretch', avoid: ['knee'], steps: ['Sit with the soles of your feet together, knees out.', 'Hold your feet and keep your back straight.', 'Lean forward a little. Do not bounce.'] }, // hips
  belly: { name: 'Slow belly breathing', kind: 'breathe', avoid: [], steps: ['Sit or lie down, and loosen tight clothes.', 'Breathe in through your nose, down into your belly. Count to 5 if you can.', 'Breathe out through your mouth, just as slowly. Never force it.'] }, // nhs
}
export const RECOVERY_MOVES: Record<string, RecoveryMove> = {
  ...Object.fromEntries([...fromWarmups('move', MOBILITY), ...fromWarmups('stretch', STRETCHES)]), ...OWN,
  ...Object.fromEntries(SORE_SPOTS.filter((x) => x.roll).map((x): [string, RecoveryMove] => [`roll:${x.id}`, { name: `Foam roll: ${x.label.toLowerCase()}`, kind: 'roll', avoid: SORE_AVOID[`roll:${x.id}`] ?? [], steps: x.roll!.split(/(?<=\.) /) }])),
}

export const PARTS_OF = { whole: 'Whole body', upper: 'Upper body', middle: 'Back and abs', lower: 'Legs and hips' } as const
export type RecoveryPart = keyof typeof PARTS_OF
export const KINDS_OF = { stretch: 'Stretching', move: 'Easy moving', calm: 'Calm down', roll: 'Foam roller', out: 'Walk, ride or swim' } as const
export type RecoveryKind = keyof typeof KINDS_OF
export interface RecoveryOption {
  id: string; name: string; why: string; part: RecoveryPart; kind: RecoveryKind
  /** what the clock leads through, in order. Empty for a walk, ride or swim. */
  moves: string[]
  /** a walk, ride or swim: how long, how, and what it needs (any one of them) */
  mins?: number; how?: string; gear?: GearId[]
  /** the sore spots it is for */
  spots?: SoreId[]
}

export const RECOVERY: RecoveryOption[] = [
  { id: 'whole', name: 'Whole-body stretch', why: 'One easy stretch for every big muscle.', part: 'whole', kind: 'stretch', moves: ['hip-circles', 'st-chest', 'st-lats', 'st-quads', 'st-hamstrings', 'st-glutes', 'st-calves'] },
  { id: 'loosen', name: 'Loosen up', why: 'Slow moves for when you feel stiff. No holding.', part: 'whole', kind: 'move', moves: ['arm-circles', 'band-pull-apart-free', 'torso-twist', 'hip-circles', 'leg-swings', 'cat-cow', 'ankle-rocks'] },
  { id: 'reset', name: 'Quick reset', why: 'Short, standing up, anywhere.', part: 'whole', kind: 'move', moves: ['band-pull-apart-free', 'torso-twist', 'hip-circles', 'arm-circles'] },
  { id: 'sat', name: 'Sat all day', why: 'After school, a desk or a long drive: hips, chest and upper back.', part: 'whole', kind: 'stretch', moves: ['band-pull-apart-free', 'torso-twist', 'hip-circles', 'hip-flexor', 'st-chest', 'st-hamstrings'] },
  { id: 'push', name: 'Chest, shoulders and triceps', why: 'After presses and push-ups.', part: 'upper', kind: 'stretch', moves: ['arm-circles', 'st-chest', 'st-shoulder', 'st-triceps'], spots: ['chest', 'shoulders', 'arms'] },
  { id: 'pull', name: 'Upper back and biceps', why: 'After rows, pull-ups and curls.', part: 'upper', kind: 'stretch', moves: ['band-pull-apart-free', 'st-lats', 'st-shoulder', 'st-biceps'], spots: ['upper-back', 'arms'] },
  { id: 'arms', name: 'Arms and wrists', why: 'For tired arms and hands.', part: 'upper', kind: 'stretch', moves: ['wrist-circles', 'arm-circles', 'st-triceps', 'st-biceps'], spots: ['arms'] },
  { id: 'shoulders', name: 'Easy shoulders', why: 'Small moves, no pulling.', part: 'upper', kind: 'move', moves: ['band-pull-apart-free', 'arm-circles', 'wrist-circles'], spots: ['shoulders'] },
  { id: 'lowback', name: 'Gentle on your back', why: 'Slow moves for a tired lower back. Stop if it hurts.', part: 'middle', kind: 'move', moves: ['hip-circles', 'cat-cow', 'childs-pose', 'belly'], spots: ['lower-back'] },
  { id: 'middle', name: 'Abs and sides', why: 'After ab work.', part: 'middle', kind: 'stretch', moves: ['torso-twist', 'cat-cow', 'st-core', 'childs-pose'], spots: ['abs'] },
  { id: 'legs', name: 'Leg day stretch', why: 'After squats, deadlifts and lunges.', part: 'lower', kind: 'stretch', moves: ['leg-swings', 'st-quads', 'st-hamstrings', 'st-glutes', 'st-calves'], spots: ['quads', 'hamstrings', 'glutes', 'calves'] },
  { id: 'hips', name: 'Hips and glutes', why: 'For tight hips.', part: 'lower', kind: 'stretch', moves: ['hip-circles', 'hip-flexor', 'butterfly', 'st-glutes'], spots: ['glutes'] },
  { id: 'run', name: 'After a run or a game', why: 'Calves, thighs and hips.', part: 'lower', kind: 'stretch', moves: ['ankle-rocks', 'leg-swings', 'st-calves', 'st-quads', 'st-hamstrings', 'hip-flexor'], spots: ['calves', 'quads', 'hamstrings'] },
  { id: 'ankles', name: 'Calves and ankles', why: 'Short and easy.', part: 'lower', kind: 'stretch', moves: ['ankle-rocks', 'leg-swings', 'st-calves'], spots: ['calves'] },
  { id: 'freelegs', name: 'Easy legs', why: 'Standing moves, no holding.', part: 'lower', kind: 'move', moves: ['hip-circles', 'leg-swings', 'ankle-rocks'], spots: ['quads', 'hamstrings', 'glutes'] },
  { id: 'rollback', name: 'Roll your upper back', why: 'Slow rolling, never your neck or lower back.', part: 'middle', kind: 'roll', moves: ['band-pull-apart-free', 'roll:upper-back', 'st-lats'], spots: ['upper-back'] },
  { id: 'rolllegs', name: 'Roll your legs', why: 'Thighs, glutes and calves, never over a joint.', part: 'lower', kind: 'roll', moves: ['roll:glutes', 'roll:quads', 'roll:hamstrings', 'roll:calves'], spots: ['quads', 'hamstrings', 'glutes', 'calves'] },
  { id: 'wind', name: 'Wind down for bed', why: 'Slow stretches and breathing in the evening.', part: 'whole', kind: 'calm', moves: ['cat-cow', 'childs-pose', 'butterfly', 'st-glutes', 'belly'] },
  { id: 'breathe', name: 'Just breathe', why: 'Five minutes of slow breathing. You do not have to move.', part: 'whole', kind: 'calm', moves: ['belly'] },
  { id: 'calm', name: 'Slow and quiet', why: 'A few soft moves, then breathing.', part: 'whole', kind: 'calm', moves: ['band-pull-apart-free', 'hip-circles', 'st-hamstrings', 'belly'] },
  { id: 'walk', name: 'Easy walk', why: 'Good on any rest day, and for tired legs.', part: 'whole', kind: 'out', moves: [], mins: 15, how: 'Walk slowly enough to talk. Turn back sooner if you want.' },
  { id: 'ride', name: 'Easy bike ride', why: 'Light on your knees and feet.', part: 'lower', kind: 'out', moves: [], mins: 15, how: 'A light gear and an easy pace. You can talk the whole time.', gear: ['bike', 'outdoor-bike'] },
  { id: 'swim', name: 'Easy swim', why: 'Moves everything with no weight on it.', part: 'whole', kind: 'out', moves: [], mins: 15, how: 'Slow laps with breaks. Never swim alone.', gear: ['pool'] },
]

/** "What feels off today?" The last two never lead to stretching. */
export const FEELS = { sore: 'Sore muscles', stiff: 'Stiff', tired: 'Tired', slept: 'Slept badly', stressed: 'Stressed', pain: 'Something hurts', sick: 'I feel sick' } as const
export type Feel = keyof typeof FEELS
