import { EXERCISES, getExercise, isHold, needsOf, type Exercise } from '../data/exercises'
import { GEAR_NAME, type GearId } from '../data/gear'
import { equipmentFrom, gearOf, hasGear } from './equipment'
import type { Loadout } from './loading'
import { insteadOf } from './picker'
import { patchLift, type CustomPlan } from './plandraft'
import { hasLoad, rangeFor, usable, type GenProfile } from './program'
import type { ExerciseLog } from './session'

/**
 * "I don't have it": someone ticked equipment they turn out not to have. The app takes it off their list, finds
 * something else for the same muscle, and asks again until they have what it needs.
 */
export interface MissingItem { label: string; gear: GearId[] }
const lower = (g: GearId) => (g === 'ez-bar' ? GEAR_NAME[g] : GEAR_NAME[g].toLowerCase())

/** What this exercise needs, one line per thing. A bench can be flat or adjustable, so both are one thing. */
export function itemsOf(exId: string): MissingItem[] {
  if (getExercise(exId).custom) return [] // only a guess from its name, so nothing is taken off the list for it
  return needsOf(getExercise(exId)).map((n) => {
    const gear = Array.isArray(n) ? n : [n]
    return { gear, label: gear.every((g) => g.endsWith('-bench')) ? 'bench' : gear.map(lower).join(' or ') }
  })
}
/** Is there anything they could be missing? A push-up needs nothing. */
export const needsGear = (exId: string): boolean => needsOf(getExercise(exId)).length > 0
export const needText = (exId: string): string => {
  const l = itemsOf(exId).map((x) => x.label)
  return l.length ? `You need: ${l.join(', ')}.` : 'You need no equipment.'
}

export function without(p: GenProfile, missing: readonly GearId[]): GenProfile {
  if (!missing.length) return p
  const gear = gearOf(p).filter((g) => !missing.includes(g))
  return { ...p, gear, equipment: equipmentFrom(gear) }
}
/** What to do instead with what is left, best first: the same main muscle, then lifts that also work it. */
export function optionsFor(exId: string, p: GenProfile, loadout: Loadout, used: readonly string[], alts?: string[]): Exercise[] {
  const ok = (e: Exercise) => e.id !== exId && !used.includes(e.id) && usable(e, p) && hasLoad(e, { loadout })
  const muscle = getExercise(exId).primary[0]
  const helps = EXERCISES.filter((e) => muscle && (e.primary.includes(muscle) || e.secondary.includes(muscle)))
  return [...new Set([...insteadOf(exId, p, loadout, [...used], alts), ...helps])].filter(ok)
}

export interface Change { i: number; from: string; to?: string }
/** The rest of the workout: exercises that need the same missing thing and were not started yet. */
export function alsoMissing(list: readonly ExerciseLog[], skip: number, to: string, before: GenProfile, missing: readonly GearId[], loadout: Loadout): Change[] {
  if (!missing.length) return []
  const p = without(before, missing), used = [...list.map((e) => e.exId), to]
  return list.flatMap((e, i) => {
    const needs = needsOf(getExercise(e.exId))
    if (i === skip || e.sets.length || getExercise(e.exId).custom || !hasGear(gearOf(before), needs) || hasGear(gearOf(p), needs)) return []
    const best = optionsFor(e.exId, p, loadout, used, e.alts)[0]
    if (best) used.push(best.id)
    return [{ i, from: e.exId, ...(best ? { to: best.id } : {}) }]
  })
}

/** Their own plan uses the new exercise from now on. The old weight was for the old exercise, so it is left open. */
export function replaceInPlan(plan: CustomPlan, changes: readonly Change[]): CustomPlan {
  const to = new Map(changes.flatMap((c) => (c.to ? [[c.from, c.to] as const] : [])))
  return {
    ...plan, days: plan.days.map((d) => {
      let day = d
      for (const b of d.blocks) for (const it of b.items) {
        const id = it.type === 'lift' ? to.get(it.exId) : undefined
        if (it.type !== 'lift' || !id) continue
        const [lo, hi] = rangeFor(getExercise(id)), hold = isHold(getExercise(id)) !== isHold(getExercise(it.exId))
        day = patchLift(day, it.id, { exId: id, weight: { kind: 'none' }, maxKg: undefined, alts: it.alts?.filter((a) => a !== id), ...(hold ? { repsMin: lo, repsMax: hi } : {}) })
      }
      return day
    }),
  }
}
