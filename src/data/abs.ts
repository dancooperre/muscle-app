/**
 * The quick ab workout: moves with no equipment, and short workouts made from them (Dan, December 25, 2026).
 * Researched first: which moves, how long and in what order follows the sources below, and the words are our own.
 * A new move is one line in ABS_MOVES (it must be in exercises.ts), a new workout is one entry in ABS.
 */
export const ABS_SOURCES = {
  ace: { name: 'American Council on Exercise, 10-minute core workout', url: 'https://www.acefitness.org/resources/everyone/blog/5602/10-minute-core-workout/?pageID=593' },
  mayo: { name: 'Mayo Clinic, exercises to improve your core strength', url: 'https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/core-strength/art-20546851' },
  aap: { name: 'American Academy of Pediatrics, core exercises for young people', url: 'https://www.healthychildren.org/English/health-issues/injuries-emergencies/sports-injuries/Pages/Core-Exercises-Guidelines-and-Examples.aspx' },
  musc: { name: 'Medical University of South Carolina, the big three', url: 'https://www.musc.edu/content-hub/News/2022/12/20/The-Big-Three' },
  nasm: { name: 'National Academy of Sports Medicine, plank variations', url: 'https://www.nasm.org/resource-center/blog/training/the-plank-coaching-progressions-and-variations-for-every-client' },
  life: { name: 'Experience Life, a 9-move core circuit', url: 'https://experiencelife.lifetime.life/article/the-9-move-cozy-core-circuit/' },
  hollow: { name: 'Experience Life, the hollow-body hold', url: 'https://experiencelife.lifetime.life/article/break-it-down-the-hollow-body-hold/feed/' },
  greatist: { name: 'Greatist, bodyweight ab exercises', url: 'https://greatist.com/move/best-bodyweight-exercises-abs' },
  seven: { name: 'Greatist, a no-equipment core workout', url: 'https://www.greatist.com/fitness/abs-workout-7-minute-no-equipment-core-workout' },
  nike: { name: 'Nike, flutter kicks', url: 'https://www.nike.com/a/what-are-flutter-kicks' },
  planks: { name: 'Nike, plank variations', url: 'https://www.nike.com/a/plank-variations' },
  harvard: { name: 'Harvard Health, how often to train your core', url: 'https://www.harvardhealth.org/healthy-aging-and-longevity/simple-core-strengtheners-for-every-day-of-the-week' },
  emg: { name: 'Oliva-Lozano and Muyor, 2020, core muscles in exercises', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7345922' },
  healthline: { name: 'Healthline, standing ab exercises', url: 'https://www.healthline.com/health/fitness-exercise/standing-ab-exercises' },
  peloton: { name: 'Peloton, standing core exercises', url: 'https://onepeloton.com/blog/standing-core-exercises' },
  bear: { name: 'Peloton, the bear plank', url: 'https://www.onepeloton.com/blog/bear-plank' },
  cleveland: { name: 'Cleveland Clinic, core exercises for every level', url: 'https://health.clevelandclinic.org/best-core-exercises' },
  nikerun: { name: 'Nike, core exercises for runners', url: 'https://www.nike.com/a/strengthen-your-core-to-run-stronger' },
  runners: { name: 'Healthline, a core workout for runners', url: 'https://www.healthline.com/healthy/core-workout-for-runners' },
  variations: { name: 'Healthline, 15 plank variations', url: 'https://www.healthline.com/health/14-plank-variations-your-core-will-thank-you-for-later' },
  bootcamp: { name: 'American Council on Exercise, boot camp planks', url: 'https://www.acefitness.org/resources/pros/expert-articles/5157/military-boot-camp-inspired-plank-workout/' },
  acefive: { name: 'American Council on Exercise, ab exercises without crunches', url: 'https://acefitness.org/education-and-resources/professional/expert-articles/6402/5-ab-exercises-no-crunches-no-equipment' },
  hinge: { name: 'Hinge Health, the side plank', url: 'https://www.hingehealth.com/resources/articles/side-plank/' },
  pilates: { name: 'Online Pilates Classes, the ab series', url: 'https://onlinepilatesclasses.com/blog/how-to-pilates-ab-series-home/' },
} as const
export type AbsSource = keyof typeof ABS_SOURCES

/** What a move is for, so a surprise workout always has some of each. */
export type AbsKind = 'brace' | 'curl' | 'legs' | 'side' | 'back'
/** 1 = new lifters and children, 2 = beginners, 3 = some months of training */
export type AbsHard = 1 | 2 | 3
export interface AbsMove {
  kind: AbsKind; hard: AbsHard
  /** hold still, slow clean reps, or keep moving */
  how: 'hold' | 'slow' | 'move'
  /** one side, then the other */
  sides?: 'side' | 'leg'
  /** what to do instead when it is too hard or bothers a sore spot */
  easy?: string
  from: AbsSource
}
export const ABS_MOVES: Record<string, AbsMove> = {
  plank: { kind: 'brace', hard: 1, how: 'hold', easy: 'knee-plank', from: 'nasm' },
  'knee-plank': { kind: 'brace', hard: 1, how: 'hold', easy: 'heel-tap', from: 'mayo' },
  'high-plank': { kind: 'brace', hard: 1, how: 'hold', easy: 'plank', from: 'planks' },
  'dead-bug': { kind: 'brace', hard: 1, how: 'slow', from: 'life' },
  'heel-tap': { kind: 'legs', hard: 1, how: 'slow', from: 'life' },
  'knee-press-hold': { kind: 'brace', hard: 1, how: 'hold', sides: 'leg', from: 'mayo' },
  'bird-dog': { kind: 'back', hard: 1, how: 'slow', easy: 'dead-bug', from: 'musc' },
  'glute-bridge': { kind: 'back', hard: 1, how: 'slow', from: 'mayo' },
  superman: { kind: 'back', hard: 1, how: 'slow', easy: 'glute-bridge', from: 'aap' },
  'curl-up': { kind: 'curl', hard: 1, how: 'slow', sides: 'leg', from: 'musc' },
  crunch: { kind: 'curl', hard: 1, how: 'slow', easy: 'curl-up', from: 'mayo' },
  'side-plank': { kind: 'side', hard: 1, how: 'hold', sides: 'side', easy: 'dead-bug', from: 'musc' },
  'side-crunch': { kind: 'side', hard: 1, how: 'slow', sides: 'side', easy: 'side-plank', from: 'greatist' },
  'lean-back-hold': { kind: 'curl', hard: 2, how: 'hold', easy: 'curl-up', from: 'ace' },
  'reverse-crunch': { kind: 'legs', hard: 2, how: 'slow', easy: 'heel-tap', from: 'greatist' },
  'bicycle-crunch': { kind: 'side', hard: 2, how: 'slow', easy: 'dead-bug', from: 'life' },
  'toe-touch-crunch': { kind: 'curl', hard: 2, how: 'slow', easy: 'crunch', from: 'greatist' },
  'mountain-climber': { kind: 'brace', hard: 2, how: 'move', easy: 'plank', from: 'ace' },
  'plank-shoulder-tap': { kind: 'brace', hard: 2, how: 'slow', easy: 'high-plank', from: 'nasm' },
  'plank-leg-lift': { kind: 'brace', hard: 2, how: 'slow', easy: 'plank', from: 'nasm' },
  'dolphin-push-up': { kind: 'brace', hard: 2, how: 'slow', easy: 'plank', from: 'life' },
  'reverse-plank': { kind: 'back', hard: 2, how: 'hold', easy: 'glute-bridge', from: 'planks' },
  'hollow-hold': { kind: 'brace', hard: 2, how: 'hold', easy: 'dead-bug', from: 'hollow' },
  'single-leg-v-up': { kind: 'curl', hard: 2, how: 'slow', sides: 'leg', easy: 'crunch', from: 'ace' },
  'flutter-kick': { kind: 'legs', hard: 2, how: 'move', easy: 'heel-tap', from: 'nike' },
  'russian-twist': { kind: 'side', hard: 2, how: 'slow', easy: 'side-plank', from: 'greatist' },
  'leg-raise': { kind: 'legs', hard: 3, how: 'slow', easy: 'reverse-crunch', from: 'emg' },
  'plank-jack': { kind: 'brace', hard: 3, how: 'move', easy: 'plank-leg-lift', from: 'greatist' },
  'hollow-rock': { kind: 'brace', hard: 3, how: 'move', easy: 'hollow-hold', from: 'ace' },
  'v-up': { kind: 'curl', hard: 3, how: 'slow', easy: 'single-leg-v-up', from: 'greatist' },
  'knee-in-crunch': { kind: 'legs', hard: 3, how: 'slow', easy: 'reverse-crunch', from: 'seven' },
  'x-up': { kind: 'side', hard: 3, how: 'slow', easy: 'bicycle-crunch', from: 'seven' },
  'windshield-wiper': { kind: 'side', hard: 3, how: 'slow', easy: 'bicycle-crunch', from: 'seven' },
  'standing-bicycle': { kind: 'side', hard: 1, how: 'slow', easy: 'standing-dead-bug', from: 'healthline' },
  'standing-side-crunch': { kind: 'side', hard: 1, how: 'slow', easy: 'standing-dead-bug', from: 'healthline' },
  'standing-dead-bug': { kind: 'brace', hard: 1, how: 'slow', from: 'peloton' },
  'standing-knee-press': { kind: 'brace', hard: 1, how: 'hold', sides: 'leg', from: 'peloton' },
  'standing-reach-crunch': { kind: 'curl', hard: 1, how: 'slow', easy: 'standing-dead-bug', from: 'peloton' },
  'sumo-side-bend': { kind: 'side', hard: 2, how: 'slow', easy: 'standing-side-crunch', from: 'peloton' },
  'lying-march': { kind: 'legs', hard: 1, how: 'slow', from: 'cleveland' },
  'marching-bridge': { kind: 'back', hard: 2, how: 'slow', easy: 'glute-bridge', from: 'cleveland' },
  'one-leg-bridge': { kind: 'back', hard: 2, how: 'slow', sides: 'leg', easy: 'glute-bridge', from: 'nikerun' },
  'bear-hold': { kind: 'brace', hard: 2, how: 'hold', easy: 'knee-plank', from: 'bear' },
  'bear-rock': { kind: 'brace', hard: 2, how: 'move', easy: 'bear-hold', from: 'bear' },
  'bear-shoulder-tap': { kind: 'brace', hard: 3, how: 'slow', easy: 'bear-hold', from: 'bear' },
  'single-leg-stretch': { kind: 'legs', hard: 2, how: 'slow', easy: 'heel-tap', from: 'pilates' },
  'double-leg-stretch': { kind: 'curl', hard: 2, how: 'slow', easy: 'single-leg-stretch', from: 'pilates' },
  'scissor-stretch': { kind: 'legs', hard: 2, how: 'slow', easy: 'single-leg-stretch', from: 'pilates' },
  'straight-leg-lower': { kind: 'legs', hard: 3, how: 'slow', easy: 'single-leg-stretch', from: 'pilates' },
  'plank-step': { kind: 'brace', hard: 2, how: 'slow', easy: 'high-plank', from: 'nikerun' },
  'plank-hip-dip': { kind: 'side', hard: 2, how: 'slow', easy: 'side-plank', from: 'nikerun' },
  'side-plank-dip': { kind: 'side', hard: 2, how: 'slow', sides: 'side', easy: 'side-plank', from: 'hinge' },
  'plank-walk': { kind: 'brace', hard: 2, how: 'slow', easy: 'high-plank', from: 'variations' },
  walkout: { kind: 'brace', hard: 2, how: 'slow', easy: 'standing-dead-bug', from: 'healthline' },
  'plank-up-down': { kind: 'brace', hard: 3, how: 'slow', easy: 'plank-shoulder-tap', from: 'variations' },
  'spider-plank': { kind: 'side', hard: 3, how: 'slow', easy: 'plank-hip-dip', from: 'variations' },
  'cross-climber': { kind: 'side', hard: 3, how: 'slow', easy: 'mountain-climber', from: 'variations' },
  'plank-arm-leg': { kind: 'brace', hard: 3, how: 'slow', easy: 'plank-shoulder-tap', from: 'greatist' },
  't-plank': { kind: 'side', hard: 3, how: 'slow', easy: 'side-plank', from: 'greatist' },
  'side-v-up': { kind: 'side', hard: 3, how: 'slow', sides: 'side', easy: 'side-crunch', from: 'greatist' },
  'side-plank-crunch': { kind: 'side', hard: 3, how: 'slow', sides: 'side', easy: 'side-plank-dip', from: 'acefive' },
  'rolling-ball': { kind: 'curl', hard: 2, how: 'slow', easy: 'curl-up', from: 'acefive' },
}

/** The style of a workout, for the groups on the page (lib/absgroups.ts). */
export type AbsTag = 'mix' | 'standing' | 'planks' | 'lower' | 'sides' | 'calm'
/** What people see (Dan, December 26, 2026). `hard` is about the moves someone gets, `level` about the whole workout: its hardest moves and how long it is. */
export const LEVEL_NAME = { 1: 'Beginner', 2: 'Easy', 3: 'Intermediate', 4: 'Hard', 5: 'Expert', 6: 'Challenge' } as const
export type AbsLevel = keyof typeof LEVEL_NAME
export interface AbsWorkout { id: string; name: string; why: string; hard: AbsHard; level: AbsLevel; tag?: AbsTag; /** the main part, when counting the moves does not say it */ part?: AbsKind; moves: string[]; from: AbsSource[] }
/** Most important moves first: with 3 or 4 moves a round the rest is left out. */
export const ABS: AbsWorkout[] = [
  { id: 'basics', name: 'Core basics', why: 'The best place to start. Every move is easy to learn.', hard: 1, level: 1, tag: 'mix', moves: ['dead-bug', 'glute-bridge', 'plank', 'bird-dog', 'side-plank', 'crunch'], from: ['mayo', 'aap'] },
  { id: 'three', name: 'The big three', why: 'Three calm moves that teach your middle to stay still.', hard: 1, level: 2, tag: 'calm', moves: ['curl-up', 'side-plank', 'bird-dog'], from: ['musc'] },
  { id: 'floor', name: 'On your back', why: 'You stay on the floor the whole time. Quiet, and easy on your wrists.', hard: 1, level: 1, tag: 'calm', moves: ['heel-tap', 'crunch', 'knee-press-hold', 'glute-bridge', 'dead-bug'], from: ['mayo', 'life'] },
  { id: 'classic', name: 'Classic abs', why: 'Crunches, bicycle kicks and holds, front to side.', hard: 2, level: 3, tag: 'mix', moves: ['bicycle-crunch', 'hollow-hold', 'reverse-crunch', 'plank', 'toe-touch-crunch', 'flutter-kick'], from: ['greatist', 'hollow'] },
  { id: 'planks', name: 'Plank ladder', why: 'High, low and side, each a bit different, so no hold gets too long.', hard: 2, level: 3, tag: 'planks', moves: ['high-plank', 'plank', 'side-plank', 'plank-shoulder-tap', 'plank-leg-lift', 'reverse-plank'], from: ['nasm', 'planks'] },
  { id: 'nine', name: 'Nine moves', why: 'A bit of everything. The longest one.', hard: 2, level: 4, tag: 'mix', moves: ['bird-dog', 'plank', 'dolphin-push-up', 'mountain-climber', 'dead-bug', 'heel-tap', 'bicycle-crunch', 'glute-bridge', 'side-plank'], from: ['life'] },
  { id: 'hollow', name: 'Hollow and V', why: 'Holds and V-ups that work your whole front.', hard: 2, level: 4, tag: 'mix', part: 'curl', moves: ['lean-back-hold', 'hollow-rock', 'single-leg-v-up', 'side-plank', 'mountain-climber'], from: ['ace'] },
  { id: 'sides', name: 'Side abs', why: 'Twists and side holds for the muscles next to your abs.', hard: 2, level: 3, tag: 'sides', moves: ['side-plank', 'bicycle-crunch', 'russian-twist', 'side-crunch', 'dead-bug'], from: ['greatist'] },
  { id: 'lower', name: 'Lower abs', why: 'Your legs do the moving, and your lower back stays on the floor.', hard: 3, level: 4, tag: 'lower', moves: ['leg-raise', 'flutter-kick', 'reverse-crunch', 'hollow-hold', 'knee-in-crunch'], from: ['nike', 'greatist'] },
  { id: 'burner', name: 'Hard and fast', why: 'The toughest one. Keep every rep clean, and rest when you need it.', hard: 3, level: 6, tag: 'mix', moves: ['v-up', 'mountain-climber', 'hollow-rock', 'plank-jack', 'x-up', 'windshield-wiper', 'plank'], from: ['seven', 'ace'] },
  { id: 'standing', name: 'Standing abs', why: 'No floor and no mat. Good for a small room, or a break at your desk.', hard: 1, level: 1, tag: 'standing', moves: ['standing-bicycle', 'standing-dead-bug', 'standing-side-crunch', 'standing-knee-press', 'standing-reach-crunch'], from: ['healthline', 'peloton'] },
  { id: 'wake', name: 'Wake up your core', why: 'Slow moves on your back that get your middle going.', hard: 1, level: 1, tag: 'calm', moves: ['lying-march', 'glute-bridge', 'dead-bug', 'bird-dog', 'plank'], from: ['cleveland'] },
  { id: 'updown', name: 'Up and down', why: 'Two moves standing, three on the floor. Never boring.', hard: 1, level: 2, tag: 'mix', moves: ['standing-bicycle', 'dead-bug', 'standing-side-crunch', 'side-plank', 'glute-bridge'], from: ['healthline', 'mayo'] },
  { id: 'knees', name: 'First planks', why: 'Learn to plank step by step, with your knees down first.', hard: 1, level: 2, tag: 'planks', moves: ['knee-plank', 'bird-dog', 'side-plank', 'high-plank', 'lying-march'], from: ['variations', 'mayo'] },
  { id: 'runner', name: 'Runner\'s core', why: 'The core moves that help you stay tall when you run.', hard: 2, level: 2, tag: 'mix', moves: ['plank', 'dead-bug', 'bird-dog', 'bicycle-crunch', 'side-plank'], from: ['runners'] },
  { id: 'stride', name: 'Strong stride', why: 'For running and field sports: hips, sides and front.', hard: 2, level: 3, tag: 'mix', moves: ['one-leg-bridge', 'plank-step', 'bicycle-crunch', 'reverse-crunch', 'side-plank', 'mountain-climber'], from: ['nikerun'] },
  { id: 'pilates', name: 'Pilates five', why: 'Five slow moves, one after another, with your shoulders up.', hard: 2, level: 4, tag: 'calm', moves: ['single-leg-stretch', 'double-leg-stretch', 'scissor-stretch', 'straight-leg-lower', 'bicycle-crunch'], from: ['pilates'] },
  { id: 'nocrunch', name: 'No crunches', why: 'Holds and slow turns. Your neck gets the day off.', hard: 2, level: 3, tag: 'planks', moves: ['dolphin-push-up', 'side-plank', 'plank-hip-dip', 'bird-dog', 'bear-hold', 'marching-bridge'], from: ['acefive', 'bear'] },
  { id: 'bear', name: 'Bear planks', why: 'Knees just off the floor. It looks easy, and it is not.', hard: 2, level: 4, tag: 'planks', moves: ['bear-hold', 'bird-dog', 'bear-rock', 'bear-shoulder-tap', 'glute-bridge'], from: ['bear'] },
  { id: 'standing2', name: 'Standing, step up', why: 'On your feet, with a wide stance and a walkout.', hard: 2, level: 2, tag: 'standing', moves: ['sumo-side-bend', 'walkout', 'standing-bicycle', 'standing-dead-bug', 'standing-side-crunch'], from: ['peloton', 'healthline'] },
  { id: 'bridge', name: 'Front and back', why: 'Your lower back and glutes work as much as your abs.', hard: 2, level: 3, tag: 'calm', moves: ['marching-bridge', 'plank', 'one-leg-bridge', 'lying-march', 'superman', 'plank-shoulder-tap'], from: ['cleveland', 'nikerun'] },
  { id: 'waist', name: 'Side to side', why: 'Dips and turns for the muscles next to your abs.', hard: 2, level: 3, tag: 'sides', moves: ['side-plank-dip', 'bicycle-crunch', 'plank-hip-dip', 'standing-side-crunch', 'russian-twist'], from: ['hinge', 'nikerun'] },
  { id: 'lower1', name: 'Lower abs, step one', why: 'The easier way to train your lower abs. Your back stays down.', hard: 2, level: 2, tag: 'lower', moves: ['reverse-crunch', 'heel-tap', 'single-leg-stretch', 'scissor-stretch', 'lying-march'], from: ['greatist', 'pilates'] },
  { id: 'upper', name: 'Crunch mix', why: 'Five kinds of crunches, so no part gets bored.', hard: 2, level: 3, tag: 'mix', part: 'curl', moves: ['crunch', 'toe-touch-crunch', 'reverse-crunch', 'bicycle-crunch', 'side-crunch'], from: ['greatist'] },
  { id: 'march', name: 'Plank walk', why: 'Planks that move: steps, walks and taps.', hard: 2, level: 3, tag: 'planks', moves: ['plank-walk', 'plank-step', 'plank-shoulder-tap', 'side-plank', 'mountain-climber'], from: ['variations', 'nikerun'] },
  { id: 'bootcamp', name: 'Boot camp planks', why: 'Up, down, turn and climb. Slow down when your hips sag.', hard: 3, level: 4, tag: 'planks', moves: ['plank-up-down', 'plank-hip-dip', 'cross-climber', 'mountain-climber', 'plank'], from: ['bootcamp'] },
  { id: 'spider', name: 'Plank challenge', why: 'The hardest planks we have, with a side plank in the middle.', hard: 3, level: 6, tag: 'planks', moves: ['spider-plank', 'plank-up-down', 'side-plank-crunch', 'plank-arm-leg', 'plank-jack', 'reverse-plank'], from: ['variations', 'greatist'] },
  { id: 'sides3', name: 'Side abs, hard', why: 'Turns, side planks and side V-ups. Your sides will know.', hard: 3, level: 6, tag: 'sides', moves: ['side-plank-crunch', 't-plank', 'side-v-up', 'cross-climber', 'windshield-wiper'], from: ['acefive', 'greatist'] },
  { id: 'lower3', name: 'Lower abs, hard', why: 'Long, slow legs. Stop lowering when your back lifts.', hard: 3, level: 5, tag: 'lower', moves: ['straight-leg-lower', 'reverse-crunch', 'leg-raise', 'scissor-stretch', 'flutter-kick', 'hollow-hold'], from: ['pilates', 'greatist'] },
  { id: 'total', name: 'Whole core', why: 'Front, sides, lower abs and back in one round.', hard: 3, level: 5, tag: 'mix', moves: ['v-up', 'spider-plank', 'leg-raise', 'one-leg-bridge', 'side-plank-dip', 'bear-shoulder-tap'], from: ['greatist', 'bear'] },
]
