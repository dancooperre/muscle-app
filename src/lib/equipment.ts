import type { Equipment } from './types'
import { toggleExclusive } from './reminders'

/** The value of the exclusive quiz choice "None of these, bodyweight only". */
export const BODYWEIGHT_ONLY = 'bodyweight'

export const GEAR_LABEL: Record<Equipment, string> = {
  barbell: 'Barbell and plates', dumbbells: 'Dumbbells', machines: 'Gym machines', cables: 'Cable machine',
  bands: 'Resistance bands', kettlebells: 'Kettlebells', pullup: 'Pull-up bar', bodyweight: 'None of these, bodyweight only',
}

/** Equipment the user really has (the bodyweight-only marker is not equipment). */
export const ownedGear = (list: readonly string[] = []): Equipment[] => list.filter((g) => g !== BODYWEIGHT_ONLY) as Equipment[]

/** True when nothing was ticked, or only "None of these, bodyweight only". */
export const isBodyweightOnly = (list: readonly string[] = []) => ownedGear(list).length === 0

/** Same rule as reminders Off: bodyweight only clears the rest, any gear unticks it. */
export const toggleGear = (list: string[], v: string): string[] => toggleExclusive(list, v, BODYWEIGHT_ONLY)

/** Fix saved lists: gear wins over the bodyweight-only marker; an empty list means bodyweight only. */
export function normalizeGear(list: readonly string[] = []): string[] {
  const g = ownedGear(list)
  return g.length ? [...new Set(g)] : [BODYWEIGHT_ONLY]
}
