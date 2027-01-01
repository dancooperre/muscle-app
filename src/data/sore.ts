import type { Injury } from './exercises'

/**
 * "Are you sore?" at the end of a workout (Dan, December 30, 2026). Each spot has easy things to do, taken from the stretches
 * and moves in warmups.ts, plus a foam roller where that is safe. Never the lower back, the neck or a joint.
 * A new spot is one entry here. Sources are on Credits.
 */
export type SoreId = 'chest' | 'shoulders' | 'arms' | 'upper-back' | 'lower-back' | 'abs' | 'glutes' | 'quads' | 'hamstrings' | 'calves'
export interface SoreSpot { id: SoreId; label: string; /** ids from STRETCHES */ stretch: string[]; /** ids from MOBILITY */ move: string[]; /** how to do it on a foam roller */ roll?: string }

export const SORE_SPOTS: SoreSpot[] = [
  { id: 'chest', label: 'Chest', stretch: ['st-chest'], move: ['arm-circles'] },
  { id: 'shoulders', label: 'Shoulders', stretch: ['st-shoulder'], move: ['arm-circles'] },
  { id: 'arms', label: 'Arms', stretch: ['st-triceps', 'st-biceps'], move: ['wrist-circles'] },
  { id: 'upper-back', label: 'Upper back', stretch: ['st-lats'], move: ['band-pull-apart-free'], roll: 'Lie with it across your upper back, knees bent, hands behind your head. Roll slowly, and stop before your neck and your lower back.' },
  { id: 'lower-back', label: 'Lower back', stretch: [], move: ['cat-cow'] },
  { id: 'abs', label: 'Abs', stretch: ['st-core'], move: ['torso-twist'] },
  { id: 'glutes', label: 'Glutes', stretch: ['st-glutes'], move: ['hip-circles'], roll: 'Sit on it with your hands behind you. Lean a little to one side and roll slowly.' },
  { id: 'quads', label: 'Front of thighs', stretch: ['st-quads'], move: ['leg-swings'], roll: 'Lie face down on your elbows with it under your thighs. Roll slowly, and stop above your knees.' },
  { id: 'hamstrings', label: 'Back of thighs', stretch: ['st-hamstrings'], move: ['leg-swings'], roll: 'Sit with it under your thighs, hands behind you. Lift your hips and roll slowly, and stop above your knees.' },
  { id: 'calves', label: 'Calves', stretch: ['st-calves'], move: ['ankle-rocks'], roll: 'Sit with it under your calves, hands behind you. Roll slowly between your ankles and your knees, not over them.' },
]

/** What an injury or sore spot from their answers rules out. `roll:` is the foam roller for that spot. */
export const SORE_AVOID: Record<string, Injury[]> = {
  'st-chest': ['shoulder'], 'st-shoulder': ['shoulder'], 'st-lats': ['shoulder', 'knee'], 'st-triceps': ['shoulder', 'elbow'], 'st-biceps': ['shoulder', 'elbow', 'wrist'],
  'st-core': ['lower back', 'wrist'], 'st-glutes': ['knee', 'lower back'], 'st-quads': ['knee'], 'st-hamstrings': ['lower back'],
  'arm-circles': ['shoulder'], 'wrist-circles': ['wrist', 'elbow'], 'cat-cow': ['lower back', 'wrist', 'knee'], 'torso-twist': ['lower back'], 'ankle-rocks': ['knee'],
  'roll:upper-back': ['lower back', 'shoulder'], 'roll:glutes': ['wrist', 'shoulder', 'lower back'], 'roll:quads': ['knee', 'shoulder', 'elbow', 'lower back'],
  'roll:hamstrings': ['wrist', 'shoulder', 'knee'], 'roll:calves': ['wrist', 'shoulder', 'knee'],
}
