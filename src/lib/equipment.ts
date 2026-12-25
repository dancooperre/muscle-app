import type { Equipment } from './types'
import { toggleExclusive } from './reminders'
import { ALL_GEAR, GEAR_GROUPS, MACHINE_IDS, type GearId, type Need } from '../data/gear'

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

// ---- the detailed list -------------------------------------------------------------------------
export type TrainAt = 'gym' | 'home' | 'both'
/** The parts of a profile that say what someone can train with. */
export interface GearProfile { equipment?: readonly string[]; gear?: readonly string[] }

export const isGearId = (v: unknown): v is GearId => ALL_GEAR.includes(v as GearId)

/** Is every need met? A list inside the tag means any one of them will do. */
export function hasGear(gear: readonly GearId[] | ReadonlySet<GearId>, needs: readonly Need[]): boolean {
  const set = gear instanceof Set ? gear : new Set(gear as readonly GearId[])
  return needs.every((n) => (Array.isArray(n) ? n.some((g) => set.has(g)) : set.has(n)))
}

/**
 * People who answered the older, shorter question keep exactly what they had: their benches, racks and
 * machines still count. Cardio machines were never asked about, so those are never assumed.
 */
const LEGACY: Record<string, GearId[]> = {
  barbell: ['barbell', 'ez-bar', 'flat-bench', 'adj-bench', 'rack'],
  dumbbells: ['dumbbells', 'flat-bench', 'adj-bench', 'box'],
  machines: [...MACHINE_IDS.filter((i) => i !== 'hip-machine' && i !== 'assisted-pullup'), 'dip-bars'],
  cables: ['cables'], bands: ['bands'], kettlebells: ['kettlebells'], pullup: ['pullup'],
}
/** Everything the person can train with. */
export const gearOf = (p: GearProfile): GearId[] =>
  p.gear ? p.gear.filter(isGearId) : [...new Set(ownedGear(p.equipment).flatMap((g) => LEGACY[g] ?? []))]
/** What may be used for cardio, warm-ups and cool-downs. Nothing until the person has told us. */
export const cardioGear = (p: GearProfile): GearId[] => (p.gear ? p.gear.filter(isGearId) : [])

/** The short list older parts of the app use, worked out from the detailed one. */
export function equipmentFrom(gear: readonly GearId[]): Equipment[] {
  const has = (g: GearId) => gear.includes(g)
  const out: Equipment[] = []
  if (has('barbell') || has('ez-bar')) out.push('barbell')
  if (has('dumbbells')) out.push('dumbbells')
  if (gear.some((g) => MACHINE_IDS.includes(g))) out.push('machines')
  if (has('cables')) out.push('cables')
  if (has('bands')) out.push('bands')
  if (has('kettlebells')) out.push('kettlebells')
  if (has('pullup')) out.push('pullup')
  return normalizeGear(out) as Equipment[]
}

/** Full gym: everything a normal gym has. The person unticks what is missing. */
export const GYM_GEAR: GearId[] = GEAR_GROUPS.filter((g) => g.id !== 'running').flatMap((g) => g.items.map((i) => i.id)).filter((i) => i !== 'outdoor-bike' && i !== 'pool' && i !== 'sled')
/** What to tick when someone picks where they train. Home starts with what they told us before, if anything. */
export const startGear = (at: TrainAt, before: readonly GearId[]): GearId[] => (at === 'home' ? [...before] : [...new Set([...GYM_GEAR, ...before])])
