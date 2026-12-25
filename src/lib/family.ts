import type { Meal } from '../data/library'
import { ALLERGEN_IDS, ALLERGENS, blockedBy, listed, type AllergenId } from './allergens'
import { dietBlocks, DIET_NAME, EATS, type Eats } from './diet'
import type { FoodState } from './food'
import { allergySafe } from './library'
import { cleanName } from './name'
import { parseYmd, weekdayIndex } from './week'

/**
 * People at home (Dan, December 21, 2026): shared dinners that everyone can have, a portion for each person, and one
 * shopping list. First name, age and allergies stay on the phone. Never calories or body numbers for them, at any age.
 */
export interface Person {
  id: string; name: string
  /** in whole years, on the day it was typed */
  age: number; at: string
  allergies: AllergenId[]; allergyOther?: string; eats?: Eats
  /** servings they really eat, when our guess was not right */
  n?: number
}
export interface Family { people: Person[]; /** weekdays without a shared dinner, 0 is Monday */ alone?: number[] }
export const MAX_FAMILY = 12
type Has = Pick<FoodState, 'family'>

/** They get older without typing it again. We do not know the birthday, so it goes up a year after it was typed. */
export function ageNow(p: Pick<Person, 'age' | 'at'>, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(p.at.slice(0, 4)) - (today.slice(5) < p.at.slice(5) ? 1 : 0)
  return p.age + Math.max(0, years)
}
/**
 * A first guess for how much of a grown-up serving they eat. One quarter for ages 1 to 3 is from the American Academy of
 * Pediatrics, half and three quarters follow the USDA meal pattern for child care. Babies need food of their own.
 */
export const usualPortion = (age: number): number => (age < 1 ? 0 : age < 4 ? 0.25 : age < 6 ? 0.5 : age < 13 ? 0.75 : 1)
export const portionOf = (p: Person, today: string): number => p.n ?? usualPortion(ageNow(p, today))
const PART: Record<number, string> = { 0.25: '1/4', 0.5: '1/2', 0.75: '3/4' }
export const portionText = (n: number): string => {
  const whole = Math.floor(n), part = PART[Math.round((n - whole) * 4) / 4]
  return n === 0 ? 'nothing from this meal' : `${[whole || '', part ?? ''].filter(Boolean).join(' ')} ${n > 1 ? 'servings' : n < 1 ? 'of a serving' : 'serving'}`
}

/** Dinner is what a family shares. Someone with one meal a day shares that one. */
export const sharedSlot = (slot: string): boolean => /^(?:dinner|main-meal)$/.test(slot)
/** Who eats along on this day. Nobody when it is not a shared dinner. */
export const eatersOf = (f: Has, date: string, slot: string): Person[] => (sharedSlot(slot) && !f.family?.alone?.includes(weekdayIndex(parseYmd(date))) ? f.family?.people ?? [] : [])
/** Servings to cook for them, on top of their own. */
export const familyServings = (f: Has, date: string, slot: string): number => eatersOf(f, date, slot).reduce((n, p) => n + portionOf(p, date), 0)
const CAN = new WeakMap<object, WeakMap<object, boolean>>()
/** Everyone can have it. One allergy at the table leaves out the whole meal, for a baby too, because babies touch everything. */
export const allCan = (m: Pick<Meal, 'name' | 'items' | 'lines' | 'contains' | 'steps'>, people: readonly Person[]): boolean => {
  if (!people.length) return true
  let kept = CAN.get(people)
  if (!kept) CAN.set(people, (kept = new WeakMap()))
  let ok = kept.get(m)
  if (ok === undefined) kept.set(m, (ok = people.every((p) => allergySafe(m, p))))
  return ok
}
/** "Not for Mia: may have milk." for every person who can not have a meal they open anywhere in the app. */
export function notFor(m: Pick<Meal, 'name' | 'items' | 'lines' | 'contains'>, people: readonly Person[]): string[] {
  const text = [m.name, ...(m.items?.map((i) => i[0]) ?? []), ...(m.lines ?? [])].join(' ; ')
  return people.flatMap((p) => {
    const bad = blockedBy(text, p, m.contains), not = dietBlocks(text, p, m.contains)
    return bad.length ? [`Not for ${p.name}: may have ${listed(bad)}.`] : not.length && p.eats && p.eats !== 'all' ? [`Not for ${p.name}, who is ${DIET_NAME[p.eats]}: it has ${listed(not)}.`] : []
  })
}

const NUTTY = /\b(?:nuts?|peanuts|almonds|walnuts|cashews|pecans|pistachios|seeds|pepitas|hemp hearts)\b/i, WHOLE = /\b(?:grapes?|cherry tomatoes|corn(?! tortilla)|beans|chickpeas|edamame|olives|carrots?|celery|apples?|raisins|berries|sausage|popcorn)\b/i, HOT = /\b(?:cayenne|chili powder|crushed red pepper|gochu\w+|sriracha|jalape\w+|chipotle|harissa|berbere|hot sauce|curry paste|kashmiri)\b/i
/** What to do for the small ones at the table, for this meal. */
export function careFor(m: Pick<Meal, 'items' | 'lines'>, people: readonly Person[], today: string): string[] {
  const what = (m.items?.map((i) => i[0]) ?? m.lines ?? []).filter((x) => !/butter|\boil\b|flour|powder|milk/i.test(x) || /chili powder/i.test(x)).join(' ; ')
  const names = (from: number, to: number) => listed(people.filter((p) => { const a = ageNow(p, today); return a >= from && a < to }).map((p) => p.name)).replace(/ or /g, ' and ')
  const baby = names(0, 1), small = names(1, 4), kids = names(1, 9), out: string[] = []
  if (baby) out.push(`${baby}: babies need food of their own. Never give honey before the first birthday, and ask your child's doctor what fits.`)
  if (small) {
    out.push(`${small}: cut everything into small, soft pieces, and sit with them while they eat.`)
    if (NUTTY.test(what)) out.push(`${small}: leave out whole or chopped nuts and seeds. They can choke on them.`)
    if (WHOLE.test(what)) out.push(`${small}: mash or cut small, round and hard foods such as beans, corn, tomatoes and carrots.`)
  }
  if (kids && HOT.test(what)) out.push(`${kids}: take their part out before you add the hot spices.`)
  return out
}

// ---- changing it -------------------------------------------------------------------------------------------------
export const savePerson = (f: FoodState, p: Person): FoodState => { const l = f.family?.people ?? []; return { ...f, family: { ...f.family, people: l.some((x) => x.id === p.id) ? l.map((x) => (x.id === p.id ? p : x)) : [...l, p].slice(0, MAX_FAMILY) } } }
export const dropPerson = (f: FoodState, id: string): FoodState => { const { family, ...rest } = f, people = family?.people.filter((x) => x.id !== id) ?? []; return people.length ? { ...f, family: { ...family, people } } : rest }
export const setAlone = (f: FoodState, day: number, shared: boolean): FoodState => ({ ...f, family: { people: f.family?.people ?? [], alone: shared ? f.family?.alone?.filter((d) => d !== day) : [...new Set([...(f.family?.alone ?? []), day])] } })

// ---- saved data ----------------------------------------------------------------------------------------------------
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
export function cleanFamily(v: unknown): Family | undefined {
  if (!isObj(v) || !Array.isArray(v.people)) return undefined
  const people = v.people.filter(isObj).flatMap((x): Person[] => {
    const name = cleanName(typeof x.name === 'string' ? x.name : ''), age = x.age
    if (!name || typeof x.id !== 'string' || !x.id || typeof age !== 'number' || !Number.isInteger(age) || age < 0 || age > 120 || typeof x.at !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x.at)) return []
    const eats = EATS.find((e) => e.value === x.eats)?.value
    return [{ id: x.id.slice(0, 40), name, age, at: x.at, allergies: Array.isArray(x.allergies) ? ALLERGEN_IDS.filter((a) => (x.allergies as unknown[]).includes(a) && a in ALLERGENS) : [],
      ...(typeof x.allergyOther === 'string' && x.allergyOther.trim() ? { allergyOther: x.allergyOther.slice(0, 200) } : {}), ...(eats ? { eats } : {}), ...(typeof x.n === 'number' && x.n >= 0 && x.n <= 3 ? { n: x.n } : {}) }]
  }).slice(0, MAX_FAMILY)
  const alone = Array.isArray(v.alone) ? [0, 1, 2, 3, 4, 5, 6].filter((d) => (v.alone as unknown[]).includes(d)) : []
  return people.length ? { people, ...(alone.length ? { alone } : {}) } : undefined
}
