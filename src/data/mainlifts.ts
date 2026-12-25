import type { Units } from '../lib/types'
import { getExercise, type Exercise } from './exercises'

/**
 * The lifts that have a max (Dan, December 23, 2026): one clean rep at the heaviest weight, for every age and level.
 * Free weights only (Dan, December 24, 2026): machines, cables and bands never have one. The explosive lifts do.
 * Every other exercise has no max: there you use the most weight you can do for the reps.
 * A new main lift is one id here.
 */
export const MAIN_LIFTS = [
  'bench-press', 'back-squat', 'deadlift', 'overhead-press', 'trap-bar-deadlift', 'incline-bench-press', 'floor-press', 'hip-thrust',
  'power-clean', 'hang-power-clean', 'power-snatch', 'clean-and-jerk', 'db-bench-press', 'incline-db-press', 'db-shoulder-press',
]
export const isMain = (e: Pick<Exercise, 'id'>): boolean => MAIN_LIFTS.includes(e.id)
/** A barbell that can pin you: a max on it needs a spotter or safety bars. */
export const needsHelp = (exId: string): boolean => getExercise(exId).equipment === 'barbell' && getExercise(exId).spot !== 'none'

/** Which number to write down, in plain words. */
export function countText(e: Pick<Exercise, 'equipment' | 'id'>, units: Units): string | undefined {
  const [one, two, bar] = units === 'metric' ? ['20 kg', '40', '20 kg'] : ['40 lb', '80', '45 lb']
  if (e.id === 'sled-push') return 'Count the plates on the sled.'
  if (e.id === 'trap-bar-deadlift') return 'Count everything: the bar plus all the plates.'
  if (e.equipment === 'barbell') return `Count everything: the bar (often ${bar}) plus all the plates.`
  if (e.equipment === 'dumbbells') return `Count one dumbbell. With ${one} in each hand you lift ${two} in total, but you write down ${one}.`
  if (e.equipment === 'machines' || e.equipment === 'cables') return 'Count the weight you set on the machine.'
  return undefined
}
