import type { Food } from '../data/foods'
import type { Goal } from './types'

export type Scorable = Pick<Food, 'per' | 'cat' | 'whole' | 'goodFat' | 'milky'> & { grams?: number }
export type Label = 'Great' | 'Good' | 'Now and then' | 'Treat'
export interface Score { score: number; label: Label; why: string }

export const labelFor = (n: number): Label => (n >= 70 ? 'Great' : n >= 50 ? 'Good' : n >= 30 ? 'Now and then' : 'Treat')
const cap = (n: number, max: number) => Math.min(max, Math.max(0, n))

/** A splash of soy sauce or mustard: too little food for a score to mean anything. */
const tooSmall = (f: Scorable) => f.cat === 'sauce' && ((f.grams ?? 100) * f.per.kcal) / 100 < 12
export const noScoreWhy = (f: Scorable): string => (f.per.kcal < 5 ? 'Almost no calories, so there is nothing to score.' : tooSmall(f) ? 'You use too little of this for a score to matter.' : 'Not enough information')

/** 0 to 100, worked out per 100 kcal. Undefined when a number it needs is missing: never guess. */
export function foodScore(f: Scorable, goal: Goal): Score | undefined {
  const { kcal, protein, fiber = 0, sugar, sat, sodium } = f.per
  if (![kcal, protein, sugar, sat, sodium].every((x) => typeof x === 'number' && Number.isFinite(x) && x >= 0) || kcal < 5) return undefined
  if (tooSmall(f)) return undefined
  const k = 100 / kcal
  const up = { protein: cap(protein * k * 4, 40), fiber: cap(fiber * k * 5, 15), whole: f.whole ? 10 : 0, fat: f.goodFat ? 15 : 0 }
  const down = { sugar: cap((sugar! * k - 2) * 2, 25), sat: cap(sat! * k * 3, 15), salt: cap(((sodium! * k - 150) / 100) * 2, 10) }
  let n = 40 + up.protein + up.fiber + up.whole + up.fat - down.sugar - down.sat - down.salt
  const drink = f.cat === 'drink' || f.cat === 'alcohol'
  const empty = drink && protein * k < 2 && fiber * k < 2
  if (n >= 50 && !empty && (goal === 'cut' || goal === 'same' ? kcal < 150 && (protein * k >= 5 || fiber * k >= 2) : kcal >= 250 || !!f.milky)) n += 10
  if (empty) n = Math.min(30, n)
  const score = Math.round(cap(n, 100))
  return { score, label: labelFor(score), why: empty ? (down.sugar >= 8 ? 'Quick energy from sugar, with almost no protein or fiber.' : 'Calories with almost no protein or fiber.') : reason(up, { ...down, salt: sodium! >= 250 ? down.salt : 0 }) }
}

/** One line. It says what is in the food, and never calls a food bad. */
function reason(up: Record<'protein' | 'fiber' | 'whole' | 'fat', number>, down: Record<'sugar' | 'sat' | 'salt', number>): string {
  const good = [up.protein >= 20 ? 'high protein' : up.protein >= 10 ? 'some protein' : '', up.fiber >= 8 ? 'plenty of fiber' : '', up.fat ? 'healthy fats' : ''].filter(Boolean).slice(0, 2)
  if (good.length < 2 && up.whole) good.push('a whole food')
  const less = [down.sugar >= 8 ? 'a lot of sugar' : down.sugar >= 3 ? 'some sugar' : '', down.sat >= 8 ? 'a lot of saturated fat' : down.sat >= 6 ? 'some saturated fat' : '', down.salt >= 3 ? 'a lot of salt' : ''].filter(Boolean).slice(0, 2)
  const a = good.length ? good.join(' and ') : 'gives you energy'
  const s = less.length ? `${a}, but ${less.join(' and ')}` : good.length ? a : 'gives you energy, with little protein or fiber'
  return `${s[0].toUpperCase()}${s.slice(1)}.`
}
