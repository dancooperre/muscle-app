import { getExercise } from '../data/exercises'
import { SAME_KG } from './loading'
import type { GearId } from '../data/gear'
import { alternatives, type GenProfile } from './program'
import type { ExerciseLog, SessionLog } from './session'
import type { Level } from './types'
import { editTarget } from './start'

/** "Do you have a spotter or safety bars?" */
export type SpotAnswer = 'spotter' | 'safety' | 'neither'
export const SPOT_LABEL: Record<SpotAnswer, string> = { spotter: 'Spotter', safety: 'Safety bars', neither: 'Neither' }
export const spotOf = (exId: string) => getExercise(exId).spot
export const needsSpot = (s: SessionLog): boolean => s.exercises.some((e) => spotOf(e.exId) !== 'none')

/** Lifting alone, a barbell can pin you, so it goes about 5% lighter. */
export const ALONE = 0.95
/** The heaviest weight they can load that is not above this one. Falls back to the lightest they have. */
export function floorLoad(list: number[], kg: number): number {
  let best: number | undefined
  for (const w of list) if (w <= kg + SAME_KG) best = w
  return best ?? list[0] ?? kg
}
const isAloneRisk = (exId: string) => spotOf(exId) !== 'none' && getExercise(exId).equipment === 'barbell'

/** Today's weight for this answer. The real target is kept in `base`, so nothing they earned is lost. */
export function spotExercise(e: ExerciseLog, spot: SpotAnswer | undefined, loadable: number[]): ExerciseLog {
  const back = (): ExerciseLog => {
    if (!e.base) return e
    const { base, ...rest } = e
    return { ...editTarget(rest, { kg: base.kg }, loadable), target: { ...base, reps: e.target.reps }, edited: e.edited }
  }
  if (spot !== 'neither' || !isAloneRisk(e.exId) || e.lighter) return back()
  if (e.base || e.target.kg <= 0) return e
  const kg = floorLoad(loadable, e.target.kg * ALONE)
  if (kg >= e.target.kg) return e // already the lightest they can load
  return { ...editTarget(e, { kg }, loadable), base: e.target, edited: e.edited }
}

/** Heavy barbell presses are the ones worth trading for dumbbells or a machine when nobody is there. */
export const isBarbellPress = (exId: string) => spotOf(exId) === 'spotter' && getExercise(exId).equipment === 'barbell'

/**
 * Something easy to put down that works the same muscle: dumbbells first, then a machine.
 * Dumbbells only count when the heaviest pair is worth it next to the barbell weight.
 */
export function aloneSwap(e: Pick<ExerciseLog, 'exId' | 'target' | 'base'>, gp: GenProfile, used: string[], loadable: (id: string) => number[]): string | undefined {
  const pattern = getExercise(e.exId).pattern
  const barKg = e.base?.kg ?? e.target.kg
  const pool = alternatives(e.exId, gp, used).filter((x) => x.pattern === pattern && x.spot !== 'safety')
  const heavy = (id: string) => Math.max(0, ...loadable(id)) >= barKg * 0.35
  return (pool.find((x) => x.equipment === 'dumbbells' && heavy(x.id)) ?? pool.find((x) => x.equipment === 'machines' && loadable(x.id).length > 0))?.id
}
/** Intermediate and Advanced start on the swap. New and Beginner keep the planned lift, with the swap one tap away. */
export const swapFirst = (level: Level) => level === 'intermediate' || level === 'advanced'

/** How close to the limit to go today, in plain words. */
export function effortText(exId: string, spot: SpotAnswer | undefined): string | undefined {
  const ex = getExercise(exId)
  if (ex.power) return 'Every rep fast and clean. Stop when the bar slows down. Missed it? Let it fall in front of you and step back.'
  if (ex.spot === 'none') return ex.equipment === 'barbell' && ex.pattern === 'hinge' ? "Put the bar down if you can't finish." : undefined
  if (spot === 'spotter') return 'Stop with about 1 good rep left.'
  if (spot === 'safety') return 'Stop with about 2 good reps left.'
  if (spot === 'neither') return 'Stop with 2 to 3 good reps left.'
  return undefined
}
/** A nudge for barbell lifters without a spotter. */
export function barsTip(s: SessionLog, spot: SpotAnswer | undefined, gear: readonly GearId[]): string | undefined {
  if (!spot || spot === 'spotter' || !s.exercises.some((e) => isAloneRisk(e.exId))) return undefined
  if (spot === 'safety') return 'Set the safety bars just below your lowest point before the first heavy set.'
  return gear.includes('safety-bars') ? 'Your rack has safety bars. Set them just below your lowest point and pick Safety bars to keep your normal weight.' : undefined
}
