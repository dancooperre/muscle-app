import type { Ingredient } from '../data/shakes'
import type { Units } from './types'

/** Every way people measure food. Amounts are saved in the ingredient's own unit; this turns them into cups, spoons, ounces and back. */
export type Measure = 'serving' | 'cup' | 'floz' | 'tbsp' | 'tsp' | 'ml' | 'g' | 'oz' | 'scoop' | 'piece'
export const MEASURES: Measure[] = ['serving', 'cup', 'floz', 'tbsp', 'tsp', 'ml', 'g', 'oz', 'scoop', 'piece']
const LABEL: Record<Measure, [one: string, many: string]> = {
  serving: ['serving', 'servings'],   cup: ['cup', 'cups'], floz: ['fl oz', 'fl oz'], tbsp: ['tbsp', 'tbsp'], tsp: ['tsp', 'tsp'], ml: ['ml', 'ml'], g: ['g', 'g'], oz: ['oz', 'oz'], scoop: ['scoop', 'scoops'], piece: ['', ''],
}
export const measureName = (m: Measure): string => ({ serving: 'servings', cup: 'cups', floz: 'fl oz', tbsp: 'tbsp', tsp: 'tsp', ml: 'ml', g: 'grams', oz: 'oz', scoop: 'scoops', piece: 'pieces' })[m]
/** US kitchen measures in ml */
const ML = { cup: 236.588, floz: 29.5735, tbsp: 14.7868, tsp: 4.92892, ml: 1 }
const G = { g: 1, oz: 28.3495 }
const isVol = (m: Measure): m is keyof typeof ML => m in ML
const isWeight = (m: Measure): m is keyof typeof G => m in G

type Of = Pick<Ingredient, 'unit' | 'dens' | 'each' | 'serve'>
/** How many of the ingredient's own unit is one of this measure. Undefined when we do not know how heavy it is. */
export function perMeasure(x: Of, m: Measure): number | undefined {
  if (x.unit === m) return 1
  // everything goes through grams
  const grams = m === 'serving' ? x.serve : isWeight(m) ? G[m] : isVol(m) ? (x.dens ? ML[m] * x.dens : undefined) : x.each
  if (isVol(m) && isVol(x.unit)) return ML[m] / ML[x.unit]
  const own = x.unit === 'g' ? 1 : isVol(x.unit) ? (x.dens ? ML[x.unit] * x.dens : undefined) : x.each
  if (m === 'scoop' || m === 'piece') return x.each && own && (x.unit === 'g' && m === 'piece') ? x.each / own : undefined
  return grams !== undefined && own ? grams / own : undefined
}
export const isDrink = (x: Of): boolean => x.unit === 'ml'
/** The measures that make sense for it, the most useful first. */
export function measuresFor(x: Of): Measure[] {
  return MEASURES.filter((m) => perMeasure(x, m) !== undefined && (m !== 'floz' || isDrink(x)) && (m !== 'ml' || isDrink(x)) && (x.unit !== 'piece' && x.unit !== 'scoop' ? true : m === x.unit || m === 'serving' || isWeight(m) || (m === 'cup' && x.unit === 'piece')))
}
/** What people normally use when they have not chosen yet. */
export function usualMeasure(x: Of, u: Units): Measure {
  if (x.unit === 'ml') return u === 'metric' ? 'ml' : 'cup'
  if (x.unit === 'g') return u === 'metric' ? 'g' : x.dens ? 'cup' : 'oz'
  return x.unit as Measure
}

const FR: [number, string][] = [[1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'], [1 / 2, '½'], [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞']]
/** "1 1/2", "½", "1½", "0,5", "2" to a number. Undefined for anything else. */
export function readNumber(t: string): number | undefined {
  let s = t.trim().replace(',', '.')
  for (const [v, c] of FR) s = s.replace(c, ` ${Math.round(v * 24)}/24`)
  const m = /^(?:(\d+(?:\.\d+)?|\.\d+)(?!\/|\d))?\s*(?:(\d+)\/(\d+))?$/.exec(s.trim())
  if (!m || (m[1] === undefined && m[2] === undefined) || Number(m[3]) === 0) return undefined
  return Number(m[1] ?? 0) + (m[2] ? Number(m[2]) / Number(m[3]) : 0)
}
const spoon = (m: Measure) => m === 'serving' || m === 'cup' || m === 'tbsp' || m === 'tsp' || m === 'scoop' || m === 'piece'
/** The number on its own. Cups and spoons become the nearest kitchen fraction, but only when it is close. */
export function showNumber(n: number, m: Measure): string {
  if (spoon(m)) {
    const whole = Math.floor(n + 0.015), rest = n - whole
    if (Math.abs(rest) < 0.02) return String(whole)
    const f = FR.find(([v]) => Math.abs(v - rest) < 0.02)
    return f ? `${whole || ''}${f[1]}` : String(Math.round(n * 100) / 100)
  }
  return m === 'ml' || (m === 'g' && n >= 10) ? String(Math.round(n)) : String(Math.round(n * 10) / 10)
}
const say = (n: number, m: Measure): string => `${showNumber(n, m)} ${LABEL[m][n > 1.02 ? 1 : 0]}`.trim()
/** Cups and spoons rounded to what a real cup or spoon can measure. */
function kitchen(n: number, m: Measure): string {
  const whole = Math.floor(n), rest = n - whole, near = [[0, ''] as [number, string], ...FR, [1, ''] as [number, string]].reduce((a, b) => (Math.abs(b[0] - rest) < Math.abs(a[0] - rest) ? b : a))
  const v = near[0] === 1 ? whole + 1 : whole
  return `${v || ''}${near[1]}` ? `${v || ''}${near[1]} ${LABEL[m][whole + near[0] > 1 ? 1 : 0]}` : ''
}
/** The same amount in every usual measure, for people who measure in different ways. */
export function allMeasures(x: Of, amount: number, list: Measure[] = measuresFor(x)): string[] {
  const out: string[] = []
  for (const m of list) {
    const per = perMeasure(x, m)!, n = amount / per
    if (m === 'cup' ? n < 0.115 || n > 20 : m === 'tbsp' ? n < 0.24 || n > 16.5 : m === 'tsp' ? n < 0.12 || n > 6.5 : m === 'oz' ? n < 0.1 : n <= 0 || m === 'piece') continue
    const t = m === 'cup' || m === 'tbsp' || m === 'tsp' ? kitchen(n, m) : say(n, m)
    if (t) out.push(t)
  }
  return out
}
/** One short text: the amount in one measure. */
export const inMeasure = (x: Of, amount: number, m: Measure): string => { const per = perMeasure(x, m); return per ? say(amount / per, m) : say(amount, x.unit as Measure) }

const THIN = /\b(milk|water|broth|stock|juice|oil|vinegar|kefir|coffee|cream|sauce|syrup)\b/i
/** The other ways to measure one line of a recipe that is written in cups, spoons or ounces. */
export function recipeMeasures(what: string, qty: number, unit: string, grams: number): string[] {
  const m = ({ cup: 'cup', tbsp: 'tbsp', tsp: 'tsp', 'fl oz': 'floz', floz: 'floz' } as Record<string, Measure>)[unit]
  if (!(grams > 0)) return []
  if (!m) return unit === 'pinch' ? [] : [say(grams, 'g'), ...(unit === 'oz' || unit === 'lb' || grams < 7 ? [] : [say(grams / G.oz, 'oz')])]
  const ml = qty * ML[m as keyof typeof ML], thin = THIN.test(what) && !/powder|dry|shredded|cheese/i.test(what)
  const x: Of = thin ? { unit: 'ml', dens: grams / ml } : { unit: 'g', dens: grams / ml }
  const mine = kitchen(qty, m)
  return allMeasures(x, thin ? ml : grams).filter((t) => t !== mine)
}
