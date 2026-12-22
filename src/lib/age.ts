import { withGoal } from './goals'
import type { Profile } from './types'

/** The app is not made for younger children, so it saves nothing about them. */
export const MIN_AGE = 13
const MAX_AGE = 100
const pad = (n: number, len: number) => String(n).padStart(len, '0')

/** Whole years on a day. Someone born on February 29 has their birthday on March 1 in other years. Dates are YYYY-MM-DD. */
export function ageOn(birth: string, today: string): number {
  const [by, bm, bd] = birth.split('-').map(Number), [y, m, d] = today.split('-').map(Number)
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0)
}

export type Birth = { ok: true; birth: string; age: number } | { ok: false; why: 'empty' | 'wrong' | 'young' }
/** Month, day and year as typed. */
export function readBirth(month: string, day: string, year: string, today: string): Birth {
  if (!month || !day || year.length < 4) return { ok: false, why: 'empty' }
  const y = Number(year), m = Number(month), d = Number(day), at = new Date(y, m - 1, d)
  if (![y, m, d].every(Number.isInteger) || at.getFullYear() !== y || at.getMonth() !== m - 1 || at.getDate() !== d) return { ok: false, why: 'wrong' }
  const birth = `${pad(y, 4)}-${pad(m, 2)}-${pad(d, 2)}`, age = ageOn(birth, today)
  if (birth > today || age > MAX_AGE) return { ok: false, why: 'wrong' }
  return age < MIN_AGE ? { ok: false, why: 'young' } : { ok: true, birth, age }
}

/** The ages where more of the app opens. */
export const STEPS_UP = [14, 18] as const
export type StepUp = (typeof STEPS_UP)[number]
export const crossed = (before: number | undefined, now: number): StepUp | undefined =>
  before === undefined ? undefined : [...STEPS_UP].reverse().find((n) => before < n && now >= n)

/** The age that belongs to the birth date today. Goals that no longer fit the age change with it. */
export function atAge<T extends Partial<Profile>>(p: T, today: string): T {
  return p.birth ? withGoal({ ...p, age: ageOn(p.birth, today) }) : p
}
