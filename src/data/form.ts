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
export type Quantity = 'knee' | 'hip' | 'elbow' | 'arm' | 'lean' | 'sway' | 'leanOverShin' | 'thigh' | 'sag' | 'hipHeight' | 'kneeGap' | 'stance' | 'hipTilt' | 'elbowLift' | 'elbowLifts' | 'elbowsApart' | 'frontThigh' | 'hang'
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
  /** done lying or in a plank: what to say to someone who still stands */
  lying?: string
  /** where the phone goes. Read aloud, so short. */
  setup: Partial<Record<View, string>>
  /** "Which rep are you trying to fix?" `rule` empty checks everything from that side. */
  aims: { label: string; view: View; rule?: string }[]
  /** what one camera can not judge here, said honestly with every answer */
  blind?: string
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
  hinge: { name: 'NSCA: Romanian deadlift', url: 'https://www.nsca.com/education/articles/kinetic-select/romanian-deadlift-rdl/' },
  row: { name: 'NSCA TSAC exercise technique module', url: 'https://www.nsca.com/contentassets/24f7e187e9aa4a588439c9612231c7fd/tsac-module-3.0--3.3.pdf' },
  press: { name: 'ACE Exercise Library: overhead press', url: 'https://www.acefitness.org/resources/everyone/exercise-library/45/seated-overhead-press/' },
  raise: { name: 'ACE Exercise Library: lateral raise', url: 'https://www.acefitness.org/resources/everyone/exercise-library/26/lateral-raise/' },
  lunge: { name: 'ACE Exercise Library: forward lunge', url: 'https://acefitness.org/resources/everyone/exercise-library/94/forward-lunge/' },
  splitSquat: { name: 'University of Sussex: split squat', url: 'https://www.sussex.ac.uk/sport/documents/1-split-squat.pdf' },
  deadlift: { name: 'ACE technique series: how to deadlift', url: 'https://www.acefitness.org/continuing-education/prosource/september-2015/5579/technique-series-how-to-deadlift/' },
  bridge: { name: 'ACE Exercise Library: glute bridge', url: 'https://www.acefitness.org/resources/everyone/exercise-library/49/glute-bridge/' },
  pushdown: { name: 'ACE Exercise Library: triceps pushdowns', url: 'https://www.acefitness.org/resources/everyone/exercise-library/185/triceps-pushdowns/' },
  pullup: { name: 'ACE Exercise Library: pull-ups', url: 'https://www.acefitness.org/resources/everyone/exercise-library/191/pull-ups/' },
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
      { id: 'bottom', view: 'side', of: 'elbow', at: 'most', under: 118, joint: 'elbow', from: 'curl', fix: 'Straighten your arms at the bottom.', why: 'You started the next rep early, so your biceps missed the part where they stretch.', good: 'You straighten your arms at the bottom.' },
      { id: 'top', view: 'side', of: 'elbow', at: 'turn', over: 118, joint: 'wrist', from: 'curl', fix: 'Curl a little higher.', why: 'You stopped early, so your biceps did not finish the lift.', good: 'You curl all the way up.' },
      { id: 'fast', view: 'side', of: 'secondsBack', at: 'turn', under: FAST, joint: 'wrist', from: 'tempo', fix: 'Lower the weight slower. Count to two.', why: 'You let it drop. Your biceps also work on the way down.', good: 'You lower it with control.' },
    ],
  },
  pushup: {
    rep: { side: { by: 'elbow', range: 25 } },
    need: ['shoulder', 'elbow', 'wrist', 'hip', 'knee'], still: 'wrist', lying: 'Get into the push-up position.',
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
  hinge: {
    rep: { side: { by: 'hip', range: 40 } },
    need: ['shoulder', 'hip', 'knee', 'ankle'], still: 'ankle',
    setup: { side: 'Put the phone at hip height and stand exactly sideways to it, about 7 feet away.' },
    aims: [{ label: 'Not sure, check it all', view: 'side' }, { label: 'My knees bend too much', view: 'side', rule: 'knees' }, { label: 'How low I go', view: 'side', rule: 'low' }, { label: 'Standing up all the way', view: 'side', rule: 'tall' }],
    blind: 'I can not see if your back is round. Keep it flat, and only go as low as it stays flat.',
    rules: [
      // the book: the knees stay slightly bent the whole time, and the hips move back
      { id: 'knees', view: 'side', of: 'knee', at: 'turn', under: 92, joint: 'knee', from: 'hinge', fix: 'Keep your knees almost still, and push your hips back.', why: 'Your knees bent a lot, so it became a squat. Your hamstrings should do the work.', good: 'You move from your hips, not your knees.' },
      // the book: the bar goes to just below the knees, or as far as the back stays flat
      { id: 'low', view: 'side', of: 'lean', at: 'turn', under: 32, joint: 'hip', from: 'hinge', fix: 'Push your hips further back, until you feel the back of your legs stretch.', why: 'You stopped early, so your hamstrings and glutes got little stretch.', good: 'You go low enough.' },
      { id: 'tall', view: 'side', of: 'hip', at: 'most', under: 145, joint: 'hip', from: 'hinge', fix: 'Stand all the way up and squeeze your glutes.', why: 'You stayed bent at the top, so your glutes did not finish the lift.', good: 'You stand up tall.' },
      { id: 'fast', view: 'side', of: 'secondsOut', at: 'turn', under: FAST, joint: 'hip', from: 'hinge', fix: 'Go down slower. Count to two.', why: 'You dropped fast, so your hamstrings skipped part of the work.', good: 'You go down with control.' },
    ],
  },
  row: {
    rep: { side: { by: 'elbowLift', range: 0.2, rises: true } },
    need: ['shoulder', 'elbow', 'hip', 'knee'], still: 'hip',
    setup: { side: 'Put the phone at hip height and stand exactly sideways to it, about 7 feet away.' },
    aims: [{ label: 'Not sure, check it all', view: 'side' }, { label: 'I swing my body', view: 'side', rule: 'swing' }, { label: 'I stand too tall', view: 'side', rule: 'bend' }, { label: 'How high I pull', view: 'side', rule: 'high' }],
    blind: 'I can not see if your back is round. Keep it flat the whole time.',
    rules: [
      // the book: swinging the body is a mistake, and the upper body stays still
      { id: 'swing', view: 'side', of: 'sway', at: 'change', over: 17, joint: 'shoulder', from: 'row', fix: 'Keep your upper body still. If you have to swing, take a lighter weight.', why: 'Your body swung to lift it, so your lower back helped. Your upper back should pull.', good: 'Your body stays still.' },
      // the book: close to level with the floor. Many people row higher, so only clearly upright is named.
      { id: 'bend', view: 'side', of: 'lean', at: 'turn', under: 28, joint: 'hip', from: 'row', fix: 'Bend further forward from your hips.', why: 'You stood almost upright, so the tops of your shoulders did the work of your back.', good: 'You bend far enough forward.' },
      { id: 'high', view: 'side', of: 'elbowLift', at: 'turn', under: -0.25, joint: 'elbow', from: 'row', fix: 'Pull your elbows higher, up to your body.', why: 'You stopped early, so your upper back did not finish the pull.', good: 'You pull all the way up.' },
      { id: 'fast', view: 'side', of: 'secondsBack', at: 'turn', under: FAST, joint: 'elbow', from: 'tempo', fix: 'Lower the weight slower. Count to two.', why: 'You let it drop. Your back also works on the way down.', good: 'You lower it with control.' },
    ],
  },
  press: {
    rep: { front: { by: 'elbowLifts', range: 0.2, rises: true }, side: { by: 'elbowLift', range: 0.3, rises: true } },
    need: ['shoulder', 'elbow', 'hip'], still: 'hip',
    setup: { front: 'Put the phone at chest height and face it, about 7 feet away.', side: 'Put the phone at chest height, exactly sideways to you, about 7 feet away.' },
    aims: [{ label: 'Not sure, check it all', view: 'front' }, { label: 'I lean back', view: 'side', rule: 'back' }, { label: 'How high I press', view: 'front', rule: 'top' }, { label: 'One arm goes higher', view: 'front', rule: 'even' }],
    blind: 'I can not see your hands well enough to judge if your elbows are fully straight at the top. To check if you lean back, pick that and film from the side.',
    rules: [
      // the book: no arch in the lower back
      { id: 'back', view: 'side', of: 'sway', at: 'change', over: 16, joint: 'hip', from: 'press', fix: 'Squeeze your stomach and glutes, and do not lean back. If you still lean, take a lighter weight.', why: 'You leaned back, so your lower back took over and your chest helped. Your shoulders should press.', good: 'Your body stays upright.' },
      { id: 'top', view: 'front', of: 'elbowLifts', at: 'turn', under: 0.04, joint: 'elbow', from: 'press', fix: 'Press all the way up.', why: 'You stopped early, so your shoulders and triceps did not finish the lift.', good: 'You press all the way up.' },
      { id: 'even', view: 'front', of: 'elbowsApart', at: 'turn', over: 0.3, joint: 'elbow', from: 'row', fix: 'Press both arms up together.', why: 'One arm went higher than the other, so one shoulder did more of the work.', good: 'Both arms go up together.' },
      { id: 'fast', view: 'front', of: 'secondsBack', at: 'turn', under: FAST, joint: 'elbow', from: 'press', fix: 'Lower the weight slower. Count to two.', why: 'You let it drop. Your shoulders also work on the way down.', good: 'You lower it with control.' },
    ],
  },
  raise: {
    rep: { front: { by: 'elbowLifts', range: 0.18, rises: true } },
    need: ['shoulder', 'elbow', 'hip'], still: 'hip',
    setup: { front: 'Put the phone at chest height and face it, about 7 feet away.' },
    aims: [{ label: 'Not sure, check it all', view: 'front' }, { label: 'How high I lift', view: 'front', rule: 'low' }, { label: 'One arm goes higher', view: 'front', rule: 'even' }],
    blind: 'From the front I can not see if you swing. If you have to swing, take a lighter weight.',
    rules: [
      // the book: the arms level with the shoulders
      { id: 'high', view: 'front', of: 'elbowLifts', at: 'turn', over: 0.25, joint: 'elbow', from: 'raise', fix: 'Stop when your arms are level with your shoulders.', why: 'You went higher, so your neck and upper back took over from the side of your shoulders.', good: 'You stop at the right height.' },
      { id: 'low', view: 'front', of: 'elbowLifts', at: 'turn', under: -0.26, joint: 'elbow', from: 'raise', fix: 'Lift a little higher, until your arms are about level with your shoulders.', why: 'You stopped low, so the side of your shoulders did less of the work.', good: 'You lift high enough.' },
      { id: 'even', view: 'front', of: 'elbowsApart', at: 'turn', over: 0.2, joint: 'elbow', from: 'raise', fix: 'Lift both arms to the same height.', why: 'One arm went higher than the other, so one shoulder did more of the work.', good: 'Both arms go equally high.' },
      { id: 'fast', view: 'front', of: 'secondsBack', at: 'turn', under: FAST, joint: 'elbow', from: 'raise', fix: 'Lower your arms slower. Count to two.', why: 'You let them drop. Your shoulders also work on the way down.', good: 'You lower with control.' },
    ],
  },
  split: {
    rep: { side: { by: 'hipHeight', range: 0.2 } },
    need: ['shoulder', 'hip', 'knee', 'ankle'], still: 'ankle',
    setup: { side: 'Put the phone at hip height and stand exactly sideways to it, about 7 feet away.' },
    aims: [{ label: 'Not sure, check it all', view: 'side' }, { label: 'How low I go', view: 'side', rule: 'depth' }, { label: 'I lean forward', view: 'side', rule: 'lean' }],
    blind: 'From the side I can not see if your front knee falls inward. Keep it over your toes.',
    rules: [
      // the book: straight down, with no lean at the hips. ACE allows some, so only a clear lean is named.
      { id: 'lean', view: 'side', of: 'lean', at: 'turn', over: 42, joint: 'shoulder', from: 'splitSquat', fix: 'Keep your chest up, and drop straight down.', why: 'You leaned far forward. That moves work from your thighs to your lower back.', good: 'Your chest stays up.' },
      // the book: the front thigh level with the floor, or as low as feels good
      { id: 'depth', view: 'side', of: 'frontThigh', at: 'leastDeep', over: 36, joint: 'hip', from: 'lunge', fix: 'Go a little lower, until your front thigh is about level. Only as low as feels good.', why: 'You stopped high, so your thighs and glutes did less of the work.', good: 'Good depth.' },
      { id: 'fast', view: 'side', of: 'secondsOut', at: 'turn', under: FAST, joint: 'knee', from: 'tempo', fix: 'Go down slower. Count to two.', why: 'You dropped fast, so your muscles skipped part of the work.', good: 'You go down with control.' },
    ],
  },
  deadlift: {
    // counted by the height of the hips: when they come up first, the bend at the hip is deepest on the way up
    rep: { side: { by: 'hipHeight', range: 0.2 } },
    need: ['shoulder', 'hip', 'knee', 'ankle'], still: 'ankle',
    setup: { side: 'Put the phone at hip height and stand exactly sideways to it, about 7 feet away. Start standing up, with the weight in your hands.' },
    aims: [{ label: 'Not sure, check it all', view: 'side' }, { label: 'My hips come up first', view: 'side', rule: 'hips' }, { label: 'Standing up all the way', view: 'side', rule: 'tall' }],
    blind: 'I can not see if your back is round. Keep it flat, and put the weight down when you can not.',
    rules: [
      // the book: the shoulders rise at the same time as the hips
      { id: 'hips', view: 'side', of: 'lean', at: 'moreOnTheWayBack', over: 15, joint: 'hip', from: 'deadlift', fix: 'Push the floor away, and bring your chest up with your hips.', why: 'Your hips came up first, so your lower back did the work of your legs.', good: 'Your hips and chest rise together.' },
      // the book: tall at the top, with the shoulders back
      { id: 'tall', view: 'side', of: 'hip', at: 'most', under: 150, joint: 'hip', from: 'deadlift', fix: 'Stand all the way up and squeeze your glutes.', why: 'You stayed bent at the top, so your glutes did not finish the lift.', good: 'You stand up tall.' },
      { id: 'fast', view: 'side', of: 'secondsOut', at: 'turn', under: FAST, joint: 'hip', from: 'deadlift', fix: 'Lower the weight slower, close to your legs.', why: 'You let it drop, so your legs and glutes skipped part of the work.', good: 'You lower it with control.' },
    ],
  },
  bridge: {
    rep: { side: { by: 'sag', range: 12 } },
    need: ['shoulder', 'hip', 'knee'], still: 'shoulder', lying: 'Lie down on your back, sideways to the phone, with your knees bent.',
    setup: { side: 'Put the phone low, on its side, and lie down exactly sideways to it, about 7 feet away.' },
    aims: [{ label: 'Not sure, check it all', view: 'side' }, { label: 'How high I go', view: 'side', rule: 'top' }],
    blind: 'I can not see if your lower back arches. Keep your stomach tight, and stop when your body is one straight line.',
    rules: [
      { id: 'top', view: 'side', of: 'sag', at: 'turn', over: 14, joint: 'hip', from: 'bridge', fix: 'Lift your hips higher, until your shoulders, hips and knees make one line.', why: 'You stopped low, so your glutes did not finish the lift.', good: 'Your hips go high enough.' },
      { id: 'fast', view: 'side', of: 'secondsBack', at: 'turn', under: FAST, joint: 'hip', from: 'bridge', fix: 'Lower your hips slower. Count to two.', why: 'You let them drop. Your glutes also work on the way down.', good: 'You lower with control.' },
    ],
  },
  pushdown: {
    rep: { side: { by: 'elbow', range: 35, rises: true } },
    need: ['shoulder', 'elbow', 'wrist', 'hip'], still: 'hip',
    setup: { side: 'Put the phone at chest height and stand exactly sideways to it, about 6 feet away.' },
    aims: [{ label: 'Not sure, check it all', view: 'side' }, { label: 'My elbows move', view: 'side', rule: 'elbow' }, { label: 'I lean into it', view: 'side', rule: 'swing' }, { label: 'How far I push', view: 'side', rule: 'end' }],
    rules: [
      // the book: the elbows stay at the sides. When they move, the lats take over.
      { id: 'elbow', view: 'side', of: 'arm', at: 'change', over: 32, joint: 'elbow', from: 'pushdown', fix: 'Keep your elbows at your sides.', why: 'Your elbows moved, so your back helped. At your sides, your triceps do the work.', good: 'Your elbows stay at your sides.' },
      { id: 'swing', view: 'side', of: 'sway', at: 'change', over: 16, joint: 'shoulder', from: 'pushdown', fix: 'Keep your body still. If you have to lean on it, take a lighter weight.', why: 'Your body pushed the weight down, so your triceps did less.', good: 'Your body stays still.' },
      // the book: until the elbows are almost straight, not locked
      { id: 'end', view: 'side', of: 'elbow', at: 'turn', under: 130, joint: 'wrist', from: 'pushdown', fix: 'Push further down, until your arms are almost straight.', why: 'You stopped early, so your triceps did not finish the push.', good: 'You push all the way down.' },
      { id: 'fast', view: 'side', of: 'secondsBack', at: 'turn', under: FAST, joint: 'wrist', from: 'pushdown', fix: 'Let it come up slower. Count to two.', why: 'You let it fly back. Your triceps also work on the way up.', good: 'You let it up with control.' },
    ],
  },
  pullup: {
    rep: { side: { by: 'hang', range: 0.3 } },
    need: ['shoulder', 'elbow', 'wrist', 'hip'], still: 'wrist',
    setup: { side: 'Put the phone at chest height, exactly sideways to the bar, about 8 feet away. Your hands must be in the picture too.' },
    aims: [{ label: 'Not sure, check it all', view: 'side' }, { label: 'How high I pull', view: 'side', rule: 'top' }, { label: 'I swing', view: 'side', rule: 'swing' }, { label: 'How low I go', view: 'side', rule: 'bottom' }],
    blind: 'I can not see if both arms pull the same.',
    rules: [
      // the book: no swinging, and the body stays upright
      { id: 'swing', view: 'side', of: 'sway', at: 'change', over: 24, joint: 'hip', from: 'pullup', fix: 'Keep your body still. Hang until you stop swinging, then pull.', why: 'Your body swung you up, so your back and arms did less of the work.', good: 'Your body stays still.' },
      // the book: the chin level with the bar. The shoulders are then a head lower than the hands.
      { id: 'top', view: 'side', of: 'hang', at: 'turn', over: 0.42, joint: 'shoulder', from: 'pullup', fix: 'Pull higher, until your chin reaches the bar.', why: 'You stopped early, so your back did not finish the pull.', good: 'You pull high enough.' },
      { id: 'bottom', view: 'side', of: 'hang', at: 'most', under: 0.62, joint: 'elbow', from: 'pullup', fix: 'Go down until your arms are straight.', why: 'You started the next rep early, so your back missed the part where it stretches most.', good: 'You go all the way down.' },
      { id: 'fast', view: 'side', of: 'secondsBack', at: 'turn', under: FAST, joint: 'shoulder', from: 'pullup', fix: 'Come down slower. Count to two.', why: 'You let yourself drop. Your back also works on the way down.', good: 'You come down with control.' },
    ],
  },
} satisfies Record<string, FormPlan>
export type Move = keyof typeof PLANS

/**
 * Which rules an exercise uses. Only exercises that really move this way, and that the camera follows well on our own figure.
 * Tried and left out, because the body was not followed well enough: chin-up, trap bar deadlift, hip thrust, cable curl, incline push-up.
 */
export const FORM_OF: Record<string, Move> = {
  'back-squat': 'squat', 'goblet-squat': 'squat', 'kb-goblet-squat': 'squat', 'bodyweight-squat': 'squat',
  'db-curl': 'curl', 'barbell-curl': 'curl', 'hammer-curl': 'curl',
  'band-curl': 'curl',
  'push-up': 'pushup',
  'deadlift': 'deadlift', 'kb-deadlift': 'deadlift',
  'glute-bridge': 'bridge',
  'pull-up': 'pullup',
  'triceps-pushdown': 'pushdown', 'band-pushdown': 'pushdown',
  'romanian-deadlift': 'hinge', 'dumbbell-rdl': 'hinge',
  'barbell-row': 'row', 'bent-over-db-row': 'row',
  'overhead-press': 'press', 'db-shoulder-press': 'press',
  'lateral-raise': 'raise', 'band-lateral-raise': 'raise',
  'split-squat': 'split', 'bw-split-squat': 'split',
}
export const planFor = (id: string): FormPlan | undefined => (Object.hasOwn(FORM_OF, id) ? PLANS[FORM_OF[id]] : undefined)

/** Why there is no answer, and what to do about it. */
export const UNSEEN = {
  unseen: 'I could not see you well enough. Move back until your whole body is in the picture, use more light, and try again.',
  side: 'You were facing the phone. Turn sideways to it and try again.',
  front: 'You were sideways to the phone. Face it and try again.',
  norep: 'I did not see a full rep. Start in the starting position, do 3 slow reps, and try again.',
} as const
