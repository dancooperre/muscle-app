/**
 * What shows how to do each exercise. A clip (our own 3D figure) always wins over a YouTube video.
 * Clips are recorded with tools/demo-clips.cjs and listed in DEMO_CREDITS.md.
 */
/** `start` and `end` cut a long video down to the exercise itself. Without `end` it plays to the end. */
export interface Video { type: 'youtube'; videoId: string; startSeconds: number; endSeconds?: number; channel: string }
export type Demo =
  | { type: 'clip'; src: string; webm: string; poster: string; angle: 'front' | 'side'; source: string; license: string }
  | Video
  /** no clip and no video that shows this exact move: offer a YouTube search */
  | { type: 'search' }

/** Change this when clips are recorded again, so phones fetch the new ones. */
export const CLIP_VERSION = '32'
export const CLIP_SOURCE = 'Our own animation, with the figure "Male Mesh - Bodybuilder" by minglanders1'
export const CLIP_LICENSE = 'CC BY 4.0'

export const CLIPS: Record<string, { file: string; angle: 'front' | 'side' }> = {
  'back-squat': { file: 'barbell-back-squat', angle: 'side' },
  'goblet-squat': { file: 'goblet-squat', angle: 'side' },
  deadlift: { file: 'conventional-deadlift', angle: 'side' },
  'romanian-deadlift': { file: 'romanian-deadlift', angle: 'side' },
  'dumbbell-rdl': { file: 'dumbbell-romanian-deadlift', angle: 'side' },
  'hip-thrust': { file: 'hip-thrust', angle: 'side' },
  'bench-press': { file: 'barbell-bench-press', angle: 'side' },
  'db-bench-press': { file: 'dumbbell-bench-press', angle: 'side' },
  'push-up': { file: 'push-up', angle: 'side' },
  'incline-bench-press': { file: 'incline-barbell-bench-press', angle: 'side' },
  'cable-fly': { file: 'cable-fly', angle: 'front' },
  'overhead-press': { file: 'overhead-press', angle: 'front' },
  'lateral-raise': { file: 'lateral-raise', angle: 'front' },
  'cable-lateral-raise': { file: 'cable-lateral-raise', angle: 'front' },
  'face-pull': { file: 'face-pull', angle: 'front' },
  'lat-pulldown': { file: 'lat-pulldown', angle: 'front' },
  'pull-up': { file: 'pull-up', angle: 'front' },
  'chin-up': { file: 'chin-up', angle: 'front' },
  'barbell-row': { file: 'barbell-row', angle: 'side' },
  'db-row': { file: 'one-arm-dumbbell-row', angle: 'side' },
  'seated-cable-row': { file: 'seated-cable-row', angle: 'side' },
  'db-curl': { file: 'dumbbell-curl', angle: 'front' },
  'barbell-curl': { file: 'barbell-curl', angle: 'front' },
  'cable-curl': { file: 'cable-curl', angle: 'front' },
  'triceps-pushdown': { file: 'triceps-pushdown', angle: 'front' },
  'skull-crusher': { file: 'skull-crusher', angle: 'side' },
  'cable-crunch': { file: 'cable-crunch', angle: 'side' },
  'neutral-grip-pulldown': { file: 'close-grip-pulldown', angle: 'front' },
  'straight-arm-pulldown': { file: 'straight-arm-pulldown', angle: 'side' },
  'treadmill-walk': { file: 'incline-treadmill-walk', angle: 'side' },
  bike: { file: 'stationary-cycling', angle: 'side' },
  rower: { file: 'rowing-machine', angle: 'side' },
  'hammer-curl': { file: 'hammer-curl', angle: 'front' },
  'db-shrug': { file: 'dumbbell-shrug', angle: 'front' },
  'rear-delt-fly': { file: 'rear-delt-fly', angle: 'front' },
  'db-fly': { file: 'dumbbell-fly', angle: 'front' },
  'incline-db-press': { file: 'incline-dumbbell-press', angle: 'side' },
  'db-shoulder-press': { file: 'seated-dumbbell-shoulder-press', angle: 'front' },
  'overhead-triceps-extension': { file: 'overhead-dumbbell-triceps-extension', angle: 'front' },
  'incline-db-curl': { file: 'incline-dumbbell-curl', angle: 'front' },
  'step-up': { file: 'step-up', angle: 'side' },
  'concentration-curl': { file: 'concentration-curl', angle: 'front' },
  'walking-lunge': { file: 'walking-lunge', angle: 'side' },
  plank: { file: 'plank', angle: 'side' },
  'dead-bug': { file: 'dead-bug', angle: 'side' },
  dip: { file: 'chest-dip', angle: 'side' },
  'bodyweight-squat': { file: 'bodyweight-squat', angle: 'side' },
  'reverse-lunge': { file: 'bodyweight-reverse-lunge', angle: 'side' },
  'bw-split-squat': { file: 'bodyweight-split-squat', angle: 'side' },
  'leg-press': { file: 'leg-press', angle: 'front' },
  'leg-extension': { file: 'leg-extension', angle: 'front' },
  'seated-leg-curl': { file: 'seated-leg-curl', angle: 'front' },
  'lying-leg-curl': { file: 'lying-leg-curl', angle: 'front' },
  'standing-calf-raise': { file: 'standing-calf-raise', angle: 'front' },
  'seated-calf-raise': { file: 'seated-calf-raise', angle: 'front' },
  'machine-chest-press': { file: 'machine-chest-press', angle: 'front' },
  'hanging-leg-raise': { file: 'hanging-knee-raise', angle: 'front' },
  'machine-shoulder-press': { file: 'machine-shoulder-press', angle: 'front' },
  'pec-deck': { file: 'pec-deck', angle: 'front' },
  'reverse-pec-deck': { file: 'reverse-pec-deck', angle: 'front' },
  'hack-squat': { file: 'hack-squat', angle: 'side' },
  'incline-push-up': { file: 'incline-push-up', angle: 'side' },
  'decline-push-up': { file: 'decline-push-up', angle: 'side' },
  'inverted-row': { file: 'inverted-row', angle: 'side' },
  'bench-dip': { file: 'bench-dip', angle: 'side' },
  'russian-twist': { file: 'russian-twist', angle: 'front' },
  'back-extension': { file: 'back-extension', angle: 'front' },
  'glute-bridge': { file: 'glute-bridge', angle: 'front' },
  'close-grip-push-up': { file: 'diamond-push-up', angle: 'side' },
  'kb-swing': { file: 'kettlebell-swing', angle: 'side' },
  'kb-goblet-squat': { file: 'kettlebell-goblet-squat', angle: 'side' },
  'ab-wheel-rollout': { file: 'ab-wheel-rollout', angle: 'side' },
  'side-plank': { file: 'side-plank', angle: 'side' },
  'split-squat': { file: 'split-squat', angle: 'side' },
  'kb-deadlift': { file: 'kb-deadlift', angle: 'side' },
  'kb-press': { file: 'kb-press', angle: 'front' },
  'kb-row': { file: 'kb-row', angle: 'side' },
  'db-floor-press': { file: 'db-floor-press', angle: 'side' },
  'bent-over-db-row': { file: 'bent-over-db-row', angle: 'side' },
  'single-arm-pushdown': { file: 'single-arm-pushdown', angle: 'front' },
  'machine-row': { file: 'machine-row', angle: 'side' },
  'chest-supported-row': { file: 'machine-row', angle: 'side' },
  'band-row': { file: 'band-row', angle: 'side' },
  'band-pulldown': { file: 'band-pulldown', angle: 'front' },
  'band-chest-press': { file: 'band-chest-press', angle: 'front' },
  'band-squat': { file: 'band-squat', angle: 'side' },
  'band-good-morning': { file: 'band-good-morning', angle: 'side' },
  'band-lateral-raise': { file: 'band-lateral-raise', angle: 'front' },
  'band-curl': { file: 'band-curl', angle: 'front' },
  'band-pushdown': { file: 'band-pushdown', angle: 'front' },
  'band-pull-apart': { file: 'band-pull-apart', angle: 'front' },
}

/**
 * Real people showing the exercise: exercise id to [YouTube video, channel, start, end], in seconds. The times are only filled in
 * after someone watched the video: open /#/trim, set them there and paste the lines it gives you here. Only videos that allow embedding.
 */
const VIDEOS: Record<string, [videoId: string, channel: string, start?: number, end?: number]> = {
  'goblet-squat': ['4YVgTSY2E38', 'Horton Barbell'],
  'deadlift': ['ayogYK3ZjN4', 'Horton Barbell'],
  'romanian-deadlift': ['pMcy8Ng_lPk', 'Horton Barbell'],
  'bench-press': ['cTNgQozyNj8', 'Horton Barbell'],
  'db-bench-press': ['MhdgjZ91H8g', 'Horton Barbell'],
  'push-up': ['dMOEGy7a7gk', 'Horton Barbell'],
  'incline-bench-press': ['-oUEe4jUjVE', 'Horton Barbell'],
  'overhead-press': ['KiiRzZNVyq0', 'Horton Barbell'],
  'lateral-raise': ['oegJjVzGScs', 'Horton Barbell'],
  'cable-lateral-raise': ['qghfvzcoS2I', 'Horton Barbell'],
  'face-pull': ['7z65m-qWJrA', 'Horton Barbell'],
  'lat-pulldown': ['U3Y_NsyDq60', 'Horton Barbell'],
  'pull-up': ['XB2K1KC5Pg8', 'Horton Barbell'],
  'chin-up': ['_NjkLFyN5CM', 'Horton Barbell'],
  'barbell-row': ['gaBgR0LTuts', 'Horton Barbell'],
  'db-row': ['2AUbzsDCgaQ', 'Horton Barbell'],
  'seated-cable-row': ['q4boNkB4uaM', 'Horton Barbell'],
  'db-curl': ['x04jzubICLw', 'Horton Barbell'],
  'cable-curl': ['9ZOSnJVU9Xo', 'Horton Barbell'],
  'triceps-pushdown': ['OxFilTRMbb0', 'Horton Barbell'],
  'skull-crusher': ['xB5ssQ5UT-o', 'Horton Barbell'],
  'straight-arm-pulldown': ['70Ajji0V9vk', 'Horton Barbell'],
  'cable-fly': ['jtkaC-mq1Xk', 'OPEX Fitness'],
  'cable-crunch': ['W-frrCtNmic', 'Testosterone Nation'],
  'leg-press': ['uRFWe2nOUjg', 'Tim Bullici'],
  'hack-squat': ['-lAnEGH2blE', 'Physio Plus Fitness'],
  'bodyweight-squat': ['RClKKQqsvXA', 'Buff Dudes Workouts'],
  'back-extension': ['xyV2rF8ismg', 'Live Lean TV Daily Exercises'],
  'glute-bridge': ['MD_-0I7LIiQ', 'Travis Tarrant'],
  'walking-lunge': ['OfLuN1MAzHw', 'Travis Tarrant'],
  'split-squat': ['u705lnY8CBc', 'Travis Tarrant'],
  'step-up': ['1ylThQAB9UI', 'Horton Barbell'],
  'bw-split-squat': ['qtblVwEz2a8', 'Travis Tarrant'],
  'seated-leg-curl': ['1WmAWuuGqYA', 'MenoMojo'],
  'lying-leg-curl': ['NlZeAGZ_YJw', 'Blackstone Labs'],
  'leg-extension': ['tUklR1nMiuI', 'Blackstone Labs'],
  'standing-calf-raise': ['ucy86plaufg', 'MenoMojo'],
  'seated-calf-raise': ['smyXy_dhXo8', 'Fitness Lab'],
  'db-calf-raise': ['hPA98_r-6e4', 'Horton Barbell'],
  'bw-calf-raise': ['Wh8EXjjr6JU', 'Horton Barbell'],
  'machine-chest-press': ['n1Dyy3De1Rc', 'Travis Tarrant'],
  'incline-push-up': ['Oy1AzohemMc', 'Travis Tarrant'],
  'dip': ['nSBQtLL_Gs8', 'Ian Graham'],
  'incline-db-press': ['QEY2z5LtB9Y', 'Coach Yuliya'],
  'incline-machine-press': ['FTwC90qhvYI', 'Trifocus Fitness Academy'],
  'db-fly': ['eozdVDA78K0', 'ScottHermanFitness'],
  'pec-deck': ['-DZXcuPi4vk', 'Live Lean TV Daily Exercises'],
  'db-shoulder-press': ['k1Gi-EG_j7o', 'Lift With Michelle'],
  'machine-shoulder-press': ['XLZzifzznyw', 'PartnerMD'],
  'pike-push-up': ['QXJJ6AwhGmM', 'The Calisthenics Project'],
  'rear-delt-fly': ['UO_v23hHAdM', 'Vivian Ngo'],
  'reverse-pec-deck': ['lUBnuuwDzCk', 'Muscle Matrix'],
  'db-shrug': ['xiLT85G_GuU', 'J2FIT Strength & Conditioning'],
  'chest-supported-row': ['RfblWBArs4k', 'Exercise Healthcare Australia'],
  'inverted-row': ['eQkXTjEnDUA', 'More Than Lifting'],
  'hammer-curl': ['EalSIzmNPEQ', 'Horton Barbell'],
  'overhead-triceps-extension': ['7h3lG2WnLXg', 'OPEX Fitness'],
  'close-grip-push-up': ['51nKuBv8ptM', 'eHowFitness'],
  'plank': ['gSDNblPRh1U', 'Masterpiece Training'],
  'hanging-leg-raise': ['Yrtvs-nEnk0', 'PureGym'],
  'dead-bug': ['g_BYB0R-4Ws', "Children's Hospital Colorado"],
  'decline-push-up': ['4aUUcfwyfE0', 'Horton Barbell'],
  'prone-y-raise': ['DQFTp5n0uh0', 'Your House Fitness'],
  'single-leg-rdl': ['DPFnfAUCvTA', 'Horton Barbell'],
  'sliding-leg-curl': ['AlTI3igOaLw', 'Travis Tarrant'],
  'reverse-lunge': ['u_zSfK5ZFU4', 'BuiltLean'],
  'side-plank': ['N_s9em1xTqU', "Children's Hospital Colorado"],
  'bench-dip': ['zcHaDdf4sEM', 'Rehab My Patient'],
  'underhand-inverted-row': ['DbI00w3lJpI', 'Adaptive Signal Fitness'],
  'band-squat': ['duP-UZsfOaQ', 'Get Healthy U'],
  'band-good-morning': ['HU6UJ_2U0HM', 'Horton Barbell'],
  'band-chest-press': ['POx0bVn823Q', 'Home Gym Fitness Channel'],
  'band-row': ['ysAjxPSFC7M', 'Horton Barbell'],
  'band-pulldown': ['VxCt-KKvzBQ', 'Hammer Fitness'],
  'band-lateral-raise': ['kn-E0-o4zV0', 'Horton Barbell'],
  'band-pull-apart': ['B5pg51YcXiU', 'Horton Barbell'],
  'band-curl': ['JTw1T9NRl4g', 'Respond Fitness'],
  'band-pushdown': ['qjPN6ElNqpc', 'Rogue Fitness'],
  'kb-goblet-squat': ['MWHIs0zxkCU', 'National Academy of Sports Medicine'],
  'kb-deadlift': ['bxRFvIOUoL8', 'Travis Tarrant'],
  'kb-swing': ['uMad4Vh_mXs', 'Sudbury Kettlebell Club'],
  'kb-press': ['X-uFqWtjpGI', 'National Academy of Sports Medicine'],
  'kb-row': ['hYzh_TgHXnM', 'Travis Tarrant'],
  'machine-row': ['TeFo51Q_Nsc', 'PureGym'],
  'kb-around-the-world': ['eZM6FYIuGFU', 'Kai Simon'],
  'kb-side-swing': ['hAqUiebudnA', 'Trav'],
  'kb-side-bend': ['sq5w0e1jHyU', 'Fitway'],
  'incline-front-raise': ['0_b43RbenY8', 'Howcast'],
  'one-arm-reverse-pushdown': ['T-VqDSPFnOI', 'Horton Barbell'],
  'single-arm-pushdown': ['DhJnbbm7uD8', 'Train With Cuz'],
  'weighted-plank': ['uRnkX3RATpM', 'Bret Contreras'],
  'reverse-cable-curl': ['fZJTIydOIxg', 'Travis Tarrant'],
  'reverse-cable-fly': ['FcCNakXguzc', 'Live Lean TV Daily Exercises'],
  'db-floor-press': ['jjlekYs1cfQ', 'OPEX Fitness'],
  'bent-over-db-row': ['ww7gJe0zn1o', 'Travis Tarrant'],
  'db-chest-row': ['f0bFCVXB8hc', 'Travis Tarrant'],
  'incline-db-curl': ['5uAAU3sUURA', 'Live Lean TV Daily Exercises'],
  'concentration-curl': ['wywzLBp2dP0', 'IronmasterPro'],
  'russian-twist': ['URfXGL7zJS4', 'Hydrow'],
  'ab-wheel-rollout': ['SBO5aFR09D4', 'PureGym'],
}

/** Cardio blocks and warm-ups, by the name shown to the person. */
const CARDIO: Record<string, string> = {
  'Exercise bike': 'bike', 'Easy bike': 'bike', 'Slow bike': 'bike',
  'Rowing machine': 'rower', 'Easy rowing machine': 'rower',
  'Incline treadmill walk': 'treadmill-walk',
}

const at = (file: string) => `demos/${file}?v=${CLIP_VERSION}`
export function clipFor(id: string): Extract<Demo, { type: 'clip' }> | undefined {
  const c = CLIPS[id]
  return c && { type: 'clip', src: at(`${c.file}.mp4`), webm: at(`${c.file}.webm`), poster: at(`${c.file}.webp`), angle: c.angle, source: CLIP_SOURCE, license: CLIP_LICENSE }
}
/** The real video, also for exercises that have their own clip. */
export function videoFor(id: string): Video | undefined {
  const v = VIDEOS[id]
  return v && { type: 'youtube', videoId: v[0], channel: v[1], startSeconds: v[2] ?? 0, ...(v[3] ? { endSeconds: v[3] } : {}) }
}
export const embedUrl = (v: Pick<Video, 'videoId' | 'startSeconds' | 'endSeconds'>) =>
  `https://www.youtube-nocookie.com/embed/${v.videoId}?autoplay=1&mute=1&playsinline=1&rel=0&start=${v.startSeconds}${v.endSeconds ? `&end=${v.endSeconds}` : ''}`
export const watchUrl = (v: Pick<Video, 'videoId'>) => `https://www.youtube.com/watch?v=${v.videoId}`
export function demoFor(id: string): Demo {
  return clipFor(id) ?? videoFor(id) ?? { type: 'search' }
}
export const cardioClip = (name: string) => (CARDIO[name] ? clipFor(CARDIO[name]) : undefined)
export const searchUrl = (name: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`how to ${name}`)}`
