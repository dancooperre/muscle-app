/** The cardio our 3D figure shows, for the Exercises tab. `clip` is its name in CLIPS (demos.ts). Which cardio a plan uses is in src/lib/cardio.ts. */
export interface CardioMove { clip: string; name: string; needs: string; cues: string[]; words: string }
export const CARDIO_MOVES: CardioMove[] = [
  { clip: 'run', name: 'Running', needs: 'Nothing, or a treadmill', cues: ['Stand tall and lean a little forward from your ankles.', 'Land with your foot under your hips, not far in front.', 'Short, quick steps and loose shoulders.'], words: 'run jog jogging sprint treadmill' },
  { clip: 'treadmill-walk', name: 'Incline treadmill walk', needs: 'Treadmill', cues: ['Set the hill first, then the speed.', 'Walk tall and do not hang on the handles.'], words: 'walking hill' },
  { clip: 'bike', name: 'Exercise bike', needs: 'Exercise bike', cues: ['Your knee stays a little bent at the bottom.', 'Keep a smooth, even pedal.'], words: 'cycling cycle bicycle' },
  { clip: 'rower', name: 'Rowing machine', needs: 'Rowing machine', cues: ['Legs first, then lean back, then arms.', 'Go forward slowly in the other order.'], words: 'row rower erg' },
  { clip: 'elliptical', name: 'Elliptical', needs: 'Elliptical', cues: ['Stand tall with your whole foot on the pedals.', 'Push and pull the handles too.'], words: 'cross trainer' },
  { clip: 'stairs', name: 'Stair climber', needs: 'Stair climber', cues: ['Put your whole foot on each step.', 'Stand tall and hold the rails only for balance.'], words: 'stairmaster steps' },
  { clip: 'rope', name: 'Jump rope', needs: 'Jump rope', cues: ['Turn the rope with your wrists.', 'Small jumps and soft knees.'], words: 'skipping skip rope' },
  { clip: 'swim', name: 'Swimming', needs: 'Pool', cues: ['Roll your body with each stroke.', 'Turn your head to breathe, do not lift it.'], words: 'swim freestyle crawl' },
]
/** The ones that fit what was typed. Everything when nothing was typed. */
export const findCardio = (q: string): CardioMove[] => {
  const words = q.toLowerCase().split(/[^a-z]+/).filter(Boolean)
  return CARDIO_MOVES.filter((c) => words.every((w) => `cardio ${c.name} ${c.words}`.toLowerCase().includes(w)))
}
