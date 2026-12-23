import type { Joint, View } from '../lib/form'

/**
 * What good form looks like, as data. The phone checks these rules by itself (src/lib/form.ts): no AI service, no server.
 *
 * To add an exercise that moves like one in PLANS: one line in FORM_OF. To add a new kind of movement: one entry in PLANS,
 * with rules that name what to measure, when, and the limit. Every rule needs a source from SOURCES, and form.test.ts
 * checks that each one can be broken and passed. Limits are wider than the books on purpose, because one camera is off by
 * several degrees, and by much more at the elbow: saying nothing is better than correcting something that was fine.
 */

/** Things the app can measure in a picture. See MEASURE in src/lib/form.ts. */
export type Quantity = 'knee' | 'hip' | 'elbow' | 'arm' | 'lean' | 'sway' | 'leanOverShin' | 'thigh' | 'sag' | 'hipHeight' | 'kneeGap' | 'stance' | 'hipTilt'
interface Limit { /** wrong when it is more than this */ over?: number; /** wrong when it is less than this */ under?: number }
export type Moment = /** where the rep starts */ 'start' | /** the hardest point, where it turns around */ 'turn' | 'most' | 'least' | /** the least in the harder half of the rep */ 'leastDeep' | 'middle' | /** the biggest change from the start */ 'change' | /** how much more than at the turn, on the way back */ 'moreOnTheWayBack'
export interface FormRule extends Limit {
  id: string; view: View
  /** what to measure: something in the picture, or how many seconds the way out or back takes */
  of: Quantity | 'secondsOut' | 'secondsBack'
  at: Moment
  /** only judge it when this is wrong too */
  only?: { of: Quantity; at: Moment } & Limit
  /** what to circle on the picture */
  joint: Joint
  /** what to do, why it matters for the muscle, and the words when it is fine */
  fix: string; why: string; good: string
  from: keyof typeof SOURCES
}
export interface FormPlan {
  /** the number that goes down in a rep and comes back (or up, with `rises`), and how much it must change to count */
  rep: Partial<Record<View, { by: Quantity; range: number; rises?: true }>>
  /** what the camera has to see, and what must stay in its place */
  need: Joint[]; still: Joint
  /** done lying or in a plank */
  lying?: true
  /** where the phone goes. Read aloud, so short. */
  setup: Partial<Record<View, string>>
  /** "Which rep are you trying to fix?" `rule` empty checks everything from that side. */
  aims: { label: string; view: View; rule?: string }[]
  /** the most important first */
  rules: FormRule[]
}

/** Where the rules come from. Facts only, in our own words. Shown in Sources and credits. */
export const SOURCES = {
  squat: { name: 'The back squat: a proposed assessment (Myer and others, 2014)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4262933' },
  curl: { name: 'ACE Exercise Library: hammer curl', url: 'https://www.acefitness.org/resources/everyone/exercise-library/10/hammer-curl' },
  pushup: { name: 'ACE push-up assessment', url: 'https://contentcdn.eacefitness.com/assets/certification/ace-answers/forms/pt/36_Push-up_Assessment_Protocol.pdf' },
  pushupDepth: { name: 'FitnessGram push-up test', url: 'https://leesylvaniaes.pwcs.edu/userfiles/servers/server_408074/file/physical-education/fitnessgram-pushup00e3.pdf' },
  tempo: { name: 'Training technique for muscle growth: a review (Androulakis Korakakis and others, 2024)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10801605/' },
} as const

const FAST = 0.45 // seconds. Reviews say 2 to 8 seconds for a whole rep; this is a drop.

export const PLANS = {
  squat: {
    rep: { side: { by: 'knee', range: 35 }, front: { by: 'hipHeight', range: 0.3 } },
    need: ['shoulder', 'hip', 'knee', 'ankle'], still: 'ankle',
    setup: { side: 'Put the phone at hip height and stand exactly sideways to it, about 7 feet away.', front: 'Put the phone at hip height and face it, about 7 feet away.' },
    aims: [{ label: 'Not sure, check it all', view: 'side' }, { label: 'How deep I go', view: 'side', rule: 'depth' }, { label: 'I lean forward', view: 'side', rule: 'lean' }, { label: 'My hips come up first', view: 'side', rule: 'hips' }, { label: 'My knees fall in', view: 'front', rule: 'knees' }, { label: 'One side works more', view: 'front', rule: 'tilt' }],
    rules: [
      // the book: the upper body stays about in line with the shins
      { id: 'lean', view: 'side', of: 'leanOverShin', at: 'turn', over: 30, joint: 'shoulder', from: 'squat', fix: 'Keep your chest up more.', why: 'You leaned far forward. That moves work from your thighs to your lower back.', good: 'Your chest stays up.' },
      // the book: shoulders and hips rise at the same speed
      { id: 'hips', view: 'side', of: 'lean', at: 'moreOnTheWayBack', over: 14, joint: 'hip', from: 'squat', fix: 'Bring your hips and chest up together.', why: 'Your hips came up first, so your back had to finish the lift instead of your thighs.', good: 'Your hips and chest rise together.' },
      // the book: the top of the thigh at least level with the floor
      { id: 'depth', view: 'side', of: 'thigh', at: 'turn', over: 25, joint: 'hip', from: 'squat', fix: 'Sit a little lower, until your thighs are about level. Only as low as feels good.', why: 'You stopped high, so your thighs and glutes did less of the work.', good: 'Good depth.' },
      // the book: the knee does not move inside the ankle. With the feet together there is nothing to compare.
      { id: 'knees', view: 'front', of: 'kneeGap', at: 'leastDeep', under: 0.8, only: { of: 'stance', at: 'start', over: 0.25 }, joint: 'knee', from: 'squat', fix: 'Push your knees out, over your toes.', why: 'Your knees moved inward. With your knees over your toes, your thighs and glutes push together.', good: 'Your knees stay over your feet.' },
      { id: 'tilt', view: 'front', of: 'hipTilt', at: 'change', over: 0.22, joint: 'hip', from: 'squat', fix: 'Push evenly with both feet.', why: 'One hip dropped lower than the other, so one leg did more of the work.', good: 'Both sides move the same.' },
      ...(['side', 'front'] as const).map((view) => ({ id: 'fast', view, of: 'secondsOut' as const, at: 'turn' as const, under: FAST, joint: 'knee' as const, from: 'tempo' as const, fix: 'Go down slower. Count to two.', why: 'You dropped fast, so your muscles skipped part of the work.', good: 'You go down with control.' })),
    ],
  },
  curl: {
    rep: { side: { by: 'elbow', range: 30 } },
    need: ['shoulder', 'elbow', 'wrist', 'hip'], still: 'hip',
    setup: { side: 'Put the phone at chest height and stand exactly sideways to it, about 6 feet away.' },
    aims: [{ label: 'Not sure, check it all', view: 'side' }, { label: 'My elbows move', view: 'side', rule: 'elbow' }, { label: 'I swing the weight', view: 'side', rule: 'swing' }, { label: 'How high I curl', view: 'side', rule: 'top' }, { label: 'How low I go', view: 'side', rule: 'bottom' }],
    rules: [
      { id: 'swing', view: 'side', of: 'sway', at: 'change', over: 16, joint: 'shoulder', from: 'curl', fix: 'Keep your body still. If you have to swing, take a lighter weight.', why: 'Your body swung to lift it, so your back helped and your biceps did less.', good: 'Your body stays still.' },
      { id: 'elbow', view: 'side', of: 'arm', at: 'change', over: 32, joint: 'elbow', from: 'curl', fix: 'Keep your elbows at your sides.', why: 'Your elbows moved, so the front of your shoulders helped. At your sides, your biceps do the work.', good: 'Your elbows stay at your sides.' },
      { id: 'bottom', view: 'side', of: 'elbow', at: 'most', under: 112, joint: 'elbow', from: 'curl', fix: 'Straighten your arms at the bottom.', why: 'You started the next rep early, so your biceps missed the part where they stretch.', good: 'You straighten your arms at the bottom.' },
      { id: 'top', view: 'side', of: 'elbow', at: 'turn', over: 118, joint: 'wrist', from: 'curl', fix: 'Curl a little higher.', why: 'You stopped early, so your biceps did not finish the lift.', good: 'You curl all the way up.' },
      { id: 'fast', view: 'side', of: 'secondsBack', at: 'turn', under: FAST, joint: 'wrist', from: 'tempo', fix: 'Lower the weight slower. Count to two.', why: 'You let it drop. Your biceps also work on the way down.', good: 'You lower it with control.' },
    ],
  },
  pushup: {
    rep: { side: { by: 'elbow', range: 25 } },
    need: ['shoulder', 'elbow', 'wrist', 'hip', 'knee'], still: 'wrist', lying: true,
    setup: { side: 'Put the phone low, on its side, and get into a push-up sideways to it, about 7 feet away.' },
    aims: [{ label: 'Not sure, check it all', view: 'side' }, { label: 'My hips drop', view: 'side', rule: 'sag' }, { label: 'My hips are too high', view: 'side', rule: 'pike' }, { label: 'How deep I go', view: 'side', rule: 'depth' }],
    rules: [
      { id: 'sag', view: 'side', of: 'sag', at: 'middle', over: 18, joint: 'hip', from: 'pushup', fix: 'Squeeze your stomach and glutes, so your body makes one straight line.', why: 'Your hips dropped, so your lower back took over from your stomach muscles.', good: 'Your hips do not drop.' },
      { id: 'pike', view: 'side', of: 'sag', at: 'middle', under: -22, joint: 'hip', from: 'pushup', fix: 'Lower your hips, so your body makes one straight line.', why: 'Your hips were high, so your chest did less of the work.', good: 'Your hips are not too high.' },
      // the book: 90 degrees at the elbow
      { id: 'depth', view: 'side', of: 'elbow', at: 'turn', over: 110, joint: 'elbow', from: 'pushupDepth', fix: 'Go lower, until your upper arms are about level with the floor.', why: 'You stopped high, so your chest did less of the work.', good: 'Good depth.' },
      // no rule for straight arms at the top: from the side the camera saw our own figure's straight arms as bent
      { id: 'fast', view: 'side', of: 'secondsOut', at: 'turn', under: FAST, joint: 'elbow', from: 'tempo', fix: 'Go down slower. Count to two.', why: 'You dropped fast, so your chest skipped part of the work.', good: 'You go down with control.' },
    ],
  },
} satisfies Record<string, FormPlan>
export type Move = keyof typeof PLANS

/** Which rules an exercise uses. Only exercises that really move this way. */
export const FORM_OF: Record<string, Move> = {
  'back-squat': 'squat', 'goblet-squat': 'squat', 'kb-goblet-squat': 'squat', 'bodyweight-squat': 'squat',
  'db-curl': 'curl', 'barbell-curl': 'curl', 'hammer-curl': 'curl',
  'push-up': 'pushup',
}
export const planFor = (id: string): FormPlan | undefined => (Object.hasOwn(FORM_OF, id) ? PLANS[FORM_OF[id]] : undefined)

/** Why there is no answer, and what to do about it. */
export const UNSEEN = {
  unseen: 'I could not see you well enough. Move back until your whole body is in the picture, use more light, and try again.',
  side: 'You were facing the phone. Turn sideways to it and try again.',
  front: 'You were sideways to the phone. Face it and try again.',
  norep: 'I did not see a full rep. Start in the starting position, do 3 slow reps, and try again.',
} as const
