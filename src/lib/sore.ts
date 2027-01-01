import { MOBILITY, STRETCHES } from '../data/warmups'
import { SORE_AVOID, SORE_SPOTS, type SoreId } from '../data/sore'
import type { Injury } from '../data/exercises'

/** What they tapped after a workout. An empty list means "Not sore", undefined means not answered. It never changes the plan. */
export type Sore = SoreId[]
export const isSoreId = (v: unknown): v is SoreId => SORE_SPOTS.some((x) => x.id === v)
/** Anything odd in a saved workout counts as not answered. */
export const cleanSore = (v: unknown): Sore | undefined => {
  if (!Array.isArray(v)) return undefined
  const ok = SORE_SPOTS.map((x) => x.id).filter((id) => v.includes(id))
  return ok.length || !v.length ? ok : undefined
}
/** Tap a spot on or off. Taking the last one off is "not answered" again, never "not sore". */
export const tapSore = (now: Sore | undefined, id: SoreId): Sore | undefined => {
  const next = now?.includes(id) ? now.filter((x) => x !== id) : [...(now ?? []), id]
  return next.length ? cleanSore(next) : undefined
}

export interface Relief { /** its animation and video, see demos.ts */ id: string; kind: 'Stretch' | 'Move' | 'Foam roller'; name?: string; how: string }
/** Easy things to do for one spot, without what an injury from their answers rules out. It can be empty. */
export function reliefFor(id: SoreId, injuries: readonly string[] = []): Relief[] {
  const spot = SORE_SPOTS.find((x) => x.id === id)!
  const ok = (key: string) => !SORE_AVOID[key]?.some((x: Injury) => injuries.includes(x))
  const pick = (kind: 'Stretch' | 'Move', list: typeof STRETCHES, ids: string[]): Relief[] => list.filter((m) => ids.includes(m.id) && ok(m.id)).map((m) => ({ id: m.id, kind, name: m.name, how: `${m.cues.join('. ')}.` }))
  return [
    ...pick('Move', MOBILITY, spot.move), ...pick('Stretch', STRETCHES, spot.stretch),
    ...(spot.roll && ok(`roll:${id}`) ? [{ id: `roll:${id}`, kind: 'Foam roller' as const, how: spot.roll }] : []),
  ]
}

/** When it is not normal soreness. Under 18 an adult comes first. */
export const soreWarning = (age: number): string =>
  `Sharp pain, swelling, numbness or a joint that hurts is not normal soreness. Stop, and ${age < 18 ? 'tell a parent, your coach or another adult you trust, so they can take you to a doctor' : 'ask a doctor'}.`
export const soreUrgent = (age: number): string =>
  `Much worse than you expect, very weak, or urine as dark as cola? ${age < 18 ? 'Tell an adult now, and see' : 'See'} a doctor right away.`
