import type { ExerciseLog, SessionLog } from './session'
import type { TypedMax } from './typedmax'

/**
 * Personal bests while someone trains: what there is to beat, and the moment they beat it.
 * The weight itself only ever goes up through the offers in coach.ts. This never asks for more than their rep range.
 */
export interface Lift { reps: number; kg: number }
export interface NewBest { kind: 'weight' | 'reps'; now: Lift; was: Lift }

/** The sets of an exercise that count: no light steps before a test, and nothing the timer logged that nobody confirmed. */
const real = (e: ExerciseLog): Lift[] => e.sets.filter((x, k) => x.reps > 0 && e.plan[k]?.kind !== 'ramp' && !(x.auto && !e.rating))
const sameOne = (a: SessionLog, b: SessionLog) => a.date === b.date && (a.no ?? 1) === (b.no ?? 1)

/** Every set of an exercise before this workout, typed bests included. */
export function pastLifts(exId: string, s: SessionLog, all: Record<string, SessionLog>, typed: readonly TypedMax[] = []): Lift[] {
  return [
    ...Object.values(all).filter((x) => x.started !== false && !sameOne(x, s)).flatMap((x) => x.exercises.filter((e) => e.exId === exId).flatMap(real)),
    ...typed.filter((t) => t.exId === exId).map(({ kg, reps }) => ({ kg, reps })),
  ]
}

const heaviest = (l: Lift[]): Lift => l.reduce((a, b) => (b.kg > a.kg + 1e-6 || (Math.abs(b.kg - a.kg) < 1e-6 && b.reps > a.reps) ? b : a))
/** The set with the most reps at this weight or a heavier one. */
const mostReps = (l: Lift[], kg: number): Lift | undefined => l.filter((x) => x.kg >= kg - 1e-6).sort((a, b) => b.reps - a.reps || b.kg - a.kg)[0]

/** Does this set beat everything before it? The first time ever is a starting point, not a best. */
export function beats(before: Lift[], set: Lift): NewBest | undefined {
  if (!before.length || set.reps <= 0) return undefined
  const top = heaviest(before)
  if (set.kg > top.kg + 1e-6) return { kind: 'weight', now: set, was: top }
  const reps = mostReps(before, set.kg)!
  // more reps with a lighter weight than usual says little, so only at the weight they have worked up to
  return set.kg >= top.kg * 0.8 && set.reps > reps.reps && before.some((x) => Math.abs(x.kg - set.kg) < 1e-6) ? { kind: 'reps', now: { reps: set.reps, kg: set.kg }, was: reps } : undefined
}

/** The best new thing they did with this exercise today, if any. */
export function bestToday(e: ExerciseLog, past: Lift[]): NewBest | undefined {
  const found = real(e).map((x) => beats(past, x)).filter((x): x is NewBest => !!x)
  return found.sort((a, b) => Number(b.kind === 'weight') - Number(a.kind === 'weight') || b.now.kg - a.now.kg || b.now.reps - a.now.reps)[0]
}
/** Every new best of a workout, for the finish screen. */
export const bestsOf = (s: SessionLog, all: Record<string, SessionLog>, typed: readonly TypedMax[] = []): (NewBest & { exId: string })[] =>
  s.exercises.flatMap((e) => { const b = bestToday(e, pastLifts(e.exId, s, all, typed)); return b ? [{ ...b, exId: e.exId }] : [] })

/** Was the set they just finished a new best? Earlier sets of today count as "before", so the same set never celebrates twice. */
export function justBeat(s: SessionLog, all: Record<string, SessionLog>, typed: readonly TypedMax[] = []): (NewBest & { exId: string; key: string }) | undefined {
  let last: { e: ExerciseLog; at: number } | undefined
  for (const e of s.exercises) { const x = e.sets[e.sets.length - 1]; if (x && (!last || x.at >= last.at)) last = { e, at: x.at } }
  if (!last) return undefined
  const { e } = last, k = e.sets.length - 1, set = e.sets[k]
  if (set.auto || e.plan[k]?.kind === 'ramp') return undefined
  const past = pastLifts(e.exId, s, all, typed)
  const b = past.length ? beats([...past, ...real({ ...e, sets: e.sets.slice(0, -1) })], set) : undefined
  return b && { ...b, exId: e.exId, key: `${e.exId}-${k}-${set.at}` }
}

export type Aim = { kind: 'first'; reps: number } | { kind: 'heavier'; was: Lift } | { kind: 'reps'; was: Lift; next: number } | { kind: 'top'; reps: number }
/**
 * What to say before a set. `first`: they set their own starting weight. Nothing on easy days, lighter days and tests,
 * and never more reps than the range: after that, a heavier weight is offered at the next workout.
 */
export function aimFor(e: ExerciseLog, kg: number, past: Lift[], c: { easy: boolean; loaded: boolean }): Aim | undefined {
  const kind = e.plan[Math.min(e.sets.length, e.plan.length - 1)]?.kind
  if (e.test || kind === 'ramp' || kind === 'push') return undefined
  if (!past.length) return c.loaded && e.sets.length === 0 && !e.ask ? { kind: 'first', reps: e.target.reps } : undefined
  if (c.easy || e.lighter || e.base || kind === 'back') return undefined
  const before = [...past, ...real(e)]
  if (kg > heaviest(before).kg + 1e-6) return { kind: 'heavier', was: heaviest(before) }
  const at = before.filter((x) => Math.abs(x.kg - kg) < 1e-6)
  if (!at.length || kg < heaviest(before).kg * 0.8) return undefined
  const was = mostReps(before, kg)!
  return was.reps < e.range[1] ? { kind: 'reps', was, next: was.reps + 1 } : c.loaded ? { kind: 'top', reps: e.range[1] } : undefined
}
