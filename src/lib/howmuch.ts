import { BASE } from '../data/shakes'
import type { Food } from '../data/foods'
import { guessIngredient } from './exact'
import { isLiquid } from './foods'
import { allMeasures, measureName, perMeasure, readNumber, showNumber, type Measure } from './measure'
import { EACH } from './recipe'
import { servingOf } from './serving'
import type { Units } from './types'

/**
 * "How much did you have?" Amounts of food are saved in grams (milliliters for drinks). This turns them into cups, spoons,
 * ounces or pieces and back. The weight of a cup or a piece comes from the portion of the food, never from a guess:
 * when we do not know it, that measure is not offered.
 */
export interface Weighs { unit: 'g'; /** grams in one ml */ dens?: number; /** grams in one piece */ each?: number; /** what one piece is called */ one?: string; /** grams in one serving on the label */ serve?: number }
const ML: Record<string, number> = { cup: 236.588, tbsp: 14.7868, tsp: 4.92892 }
const SIZES = /^(?:small|medium|large)$/
const single = (w: string): string => (/halves$/.test(w) ? w.replace(/halves$/, 'half') : /patties$/.test(w) ? w.replace(/ies$/, 'y') : /(?:ch|x)es$/.test(w) ? w.slice(0, -2) : /[^s]s$/.test(w) ? w.slice(0, -1) : w)
const plural = (w: string): string => (SIZES.test(w) ? w : /half$/.test(w) ? w.replace(/half$/, 'halves') : /[^aeiou]y$/.test(w) ? w.replace(/y$/, 'ies') : /(?:s|ch|x)$/.test(w) ? `${w}es` : `${w}s`)

type Known = Pick<Food, 'name' | 'cat' | 'portion' | 'grams' | 'per' | 'milky'> & Partial<Pick<Food, 'id' | 'code' | 'off' | 'fixed'>>
/** A product that is the same thing as one of our ingredients, and not only shares its name: peanut butter, but not peanut butter cups. */
export function sameAs(f: Known): string | undefined {
  const id = guessIngredient(f as Food), x = id ? BASE[id] : undefined, one = x && perMeasure(x, 'g')
  if (!x || !one) return undefined
  const kcal = x.kcal * one * 100, protein = x.protein * one * 100
  return Math.abs(f.per.kcal - kcal) <= Math.max(20, kcal * 0.2) && Math.abs(f.per.protein - protein) <= Math.max(3, protein * 0.3) ? id : undefined
}

export function weighs(f: Known): Weighs {
  const w = portionOf(f), serve = servingOf(f)
  return serve && serve !== w.each ? { ...w, serve } : w
}
function portionOf(f: Known): Weighs {
  const m = /^((?:\d+(?:\.\d+)?)?(?:\s*\d+\/\d+)?)\s+(.+)$/.exec(f.portion.trim()), n = m ? readNumber(m[1]) : undefined, word = m?.[2].replace(/ dry$/, '') ?? '', key = single(word)
  if (n && ML[key]) return { unit: 'g', dens: f.grams / (n * ML[key]), ...(EACH[f.name] ? { each: EACH[f.name], one: 'piece' } : {}) }
  const like = isLiquid(f as Food) ? undefined : sameAs(f), dens = isLiquid(f as Food) ? 1 : like ? BASE[like].dens : undefined
  const piece = n && f.grams > 0 && !/^(?:g|ml|oz|fl oz)\b/.test(word) ? (key === 'inch' ? { each: f.grams, one: 'serving' } : { each: f.grams / n, one: key }) : {}
  return { unit: 'g', ...(dens ? { dens } : {}), ...piece }
}
/** Every measure that works for this food. */
export const waysFor = (w: Weighs): Measure[] => [...(w.serve ? ['serving' as const] : []), ...(w.each ? ['piece' as const] : []), ...(w.dens ? ['cup' as const, 'floz' as const, 'tbsp' as const, 'tsp' as const] : []), 'g', 'oz', ...(w.dens ? ['ml' as const] : [])]
/** The measure it starts with: servings when there is a label, or else the one of its usual portion. */
export function firstWay(f: Known, u: Units): Measure {
  const w = weighs(f), v = /\b(cup|tbsp|tsp)s?\b/.exec(f.portion)?.[1] as Measure | undefined
  return w.serve ? 'serving' : v && w.dens ? v : w.each ? 'piece' : u === 'metric' ? (isLiquid(f as Food) ? 'ml' : 'g') : isLiquid(f as Food) ? 'floz' : 'oz'
}
export const wayName = (w: Weighs, m: Measure): string => (m === 'piece' && w.one ? (SIZES.test(w.one) ? `${w.one} size` : plural(w.one)) : measureName(m))
const pieces = (w: Weighs, grams: number): string => { const n = grams / w.each!; return `${showNumber(n, 'piece')} ${n > 1.02 ? plural(w.one!) : w.one}` }
/** The same amount in every measure we know, the pieces first. */
export function allWays(f: Known, grams: number): string[] {
  const w = weighs(f)
  return [...(w.each && grams > 0 ? [pieces(w, grams)] : []), ...allMeasures(w, grams, waysFor(w))]
}
/** One short text in the measure they picked: "1½ cups". */
export function inWay(f: Known, grams: number, m: Measure): string {
  const w = weighs(f), per = perMeasure(w, m)
  if (m === 'piece' && w.each) return pieces(w, grams)
  const n = grams / (per ?? 1), use = per ? m : 'g'
  return `${showNumber(n, use)} ${use === 'cup' || use === 'serving' ? `${use}${n > 1.02 ? 's' : ''}` : use === 'g' ? 'g' : measureName(use)}`
}
/** "Greek yogurt, 1 cup": for a list without any numbers of the food itself. */
export function withAmount(f: Food, grams: number, saved: Measure | undefined, u: Units): string {
  const m = saved && waysFor(weighs(f)).includes(saved) ? saved : firstWay(f, u)
  return `${f.name.slice(0, 60)}, ${inWay(f, grams, m)}`
}
