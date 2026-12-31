import { nearest, nextAbove } from './loading'

export type Rating = 'easy' | 'ideal' | 'hard'
/** `offer`: a heavier weight they have earned. It is offered on the start screen and never applied by itself. */
export interface Target { kg: number; reps: number; offer?: { kg: number; reps: number } }
export interface DoneSet { reps: number; kg: number }

export const UPPER_STEP_KG = 2.5
export const LOWER_STEP_KG = 5

export interface NextArgs {
  /** the target the user was given for this session */
  prev: Target
  sets: DoneSet[]
  rating: Rating
  range: [number, number]
  region: 'upper' | 'lower' | 'core'
  loadable: number[]
  /** New lifters add weight every session while it moves well */
  everySession?: boolean
  /** Advanced: judge the heavy top set only; back-off sets are lighter */
  topSetOnly?: boolean
}
export interface NextResult { target: Target; change: 'offer' | 'reps' | 'same'; why: string }

/** Add the step for the muscle group, round to what the user owns, and always move up at least one loadable step. */
export function bumpWeight(kg: number, region: NextArgs['region'], loadable: number[]): number {
  const wanted = kg + (region === 'lower' ? LOWER_STEP_KG : UPPER_STEP_KG)
  const r = nearest(loadable, wanted)
  if (r > kg + 1e-6) return r
  return nextAbove(loadable, kg) ?? kg
}

/**
 * Progression: add reps until every set hits the top of the range with Easy or Ideal,
 * then offer more weight (upper +2.5 kg, lower +5 kg, back to the bottom of the range). The weight itself
 * stays where it is until the person says yes. Hard keeps the weight and offers nothing.
 */
export function nextTarget(a: NextArgs): NextResult {
  const [bottom, top] = a.range
  const judged = a.topSetOnly ? a.sets.slice(0, 1) : a.sets
  const used = judged[0]?.kg ?? a.prev.kg
  if (judged.length === 0) return { target: a.prev, change: 'same', why: 'No sets logged, so the target stays the same.' }

  if (a.rating === 'hard') {
    return { target: { kg: used, reps: Math.max(bottom, Math.min(a.prev.reps, top)) }, change: 'same', why: 'You rated it Hard, so the weight stays the same until it feels better.' }
  }
  const hitTop = judged.every((s) => s.reps >= top)
  const hitTarget = judged.every((s) => s.reps >= a.prev.reps)

  // without extra weight, more reps come first: a new lifter does not put on a backpack after 9 push-ups
  if (hitTop || (a.everySession && hitTarget && used > 0)) {
    const kg = bumpWeight(used, a.region, a.loadable)
    if (kg > used + 1e-6) {
      return {
        target: { kg: used, reps: hitTop ? top : Math.min(a.prev.reps + 1, top), offer: { kg, reps: hitTop ? bottom : a.prev.reps } }, change: 'offer',
        why: hitTop
          ? `Every set hit ${top} reps and you rated it ${a.rating === 'easy' ? 'Easy' : 'Ideal'}, so you have earned more weight. We offer it next time, and you choose.`
          : `Every set hit its target and you rated it ${a.rating === 'easy' ? 'Easy' : 'Ideal'}. When you are new, we offer a little more weight every session while it moves well.`,
      }
    }
    return { target: { kg: used, reps: top }, change: 'same', why: 'You are at the top of the range but there is no heavier weight in the plates or dumbbells you own. Add plates to go up.' }
  }
  if (hitTarget) {
    return { target: { kg: used, reps: Math.min(a.prev.reps + 1, top) }, change: 'reps', why: `Every set hit its target, so aim for one more rep next time (up to ${top}).` }
  }
  return { target: { kg: used, reps: a.prev.reps }, change: 'same', why: `Not every set reached ${a.prev.reps} reps yet, so keep the same weight and target.` }
}
