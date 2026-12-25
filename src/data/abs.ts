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
}

export interface AbsWorkout { id: string; name: string; why: string; hard: AbsHard; moves: string[]; from: AbsSource[] }
/** Most important moves first: a short one stops earlier in the list. */
export const ABS: AbsWorkout[] = [
  { id: 'basics', name: 'Core basics', why: 'The best place to start. Every move is easy to learn.', hard: 1, moves: ['dead-bug', 'glute-bridge', 'plank', 'bird-dog', 'side-plank', 'crunch'], from: ['mayo', 'aap'] },
  { id: 'three', name: 'The big three', why: 'Three calm moves that teach your middle to stay still.', hard: 1, moves: ['curl-up', 'side-plank', 'bird-dog'], from: ['musc'] },
  { id: 'floor', name: 'On your back', why: 'You stay on the floor the whole time. Quiet, and easy on your wrists.', hard: 1, moves: ['heel-tap', 'crunch', 'knee-press-hold', 'glute-bridge', 'dead-bug'], from: ['mayo', 'life'] },
  { id: 'classic', name: 'Classic abs', why: 'Crunches, bicycle kicks and holds, front to side.', hard: 2, moves: ['bicycle-crunch', 'hollow-hold', 'reverse-crunch', 'plank', 'toe-touch-crunch', 'flutter-kick'], from: ['greatist', 'hollow'] },
  { id: 'planks', name: 'Plank ladder', why: 'High, low and side, each a bit different, so no hold gets too long.', hard: 2, moves: ['high-plank', 'plank', 'side-plank', 'plank-shoulder-tap', 'plank-leg-lift', 'reverse-plank'], from: ['nasm', 'planks'] },
  { id: 'nine', name: 'Nine moves', why: 'A bit of everything. Pick 8 or 10 minutes to do them all.', hard: 2, moves: ['bird-dog', 'plank', 'dolphin-push-up', 'mountain-climber', 'dead-bug', 'heel-tap', 'bicycle-crunch', 'glute-bridge', 'side-plank'], from: ['life'] },
  { id: 'hollow', name: 'Hollow and V', why: 'Holds and V-ups that work your whole front.', hard: 2, moves: ['lean-back-hold', 'hollow-rock', 'single-leg-v-up', 'side-plank', 'mountain-climber'], from: ['ace'] },
  { id: 'sides', name: 'Side abs', why: 'Twists and side holds for the muscles next to your abs.', hard: 2, moves: ['side-plank', 'bicycle-crunch', 'russian-twist', 'side-crunch', 'dead-bug'], from: ['greatist'] },
  { id: 'lower', name: 'Lower abs', why: 'Your legs do the moving, and your lower back stays on the floor.', hard: 3, moves: ['leg-raise', 'flutter-kick', 'reverse-crunch', 'hollow-hold', 'knee-in-crunch'], from: ['nike', 'greatist'] },
  { id: 'burner', name: 'Hard and fast', why: 'The toughest one. Keep every rep clean, and rest when you need it.', hard: 3, moves: ['v-up', 'mountain-climber', 'hollow-rock', 'plank-jack', 'x-up', 'windshield-wiper', 'plank'], from: ['seven', 'ace'] },
]
