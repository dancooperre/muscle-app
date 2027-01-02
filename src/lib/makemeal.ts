import { FOODS, type Food } from '../data/foods'
import { BREAKFAST, ANY_TIME } from '../data/mealtimes'
import type { Meal as LibMeal } from '../data/library'
import { blockedBy, listed, safeFor } from './allergens'
import { dietBlocks, dietText } from './diet'
import type { FoodState } from './food'
import { byId, suits } from './foods'
import { mealFor } from './library'
import { mealTotal, readMeal, type MealLine } from './mealtext'
import { AT_HOME, kindOf } from './menu'
import { warnFor } from './ownfood'
import { scoopsOf } from './powder'
import { recipeFood } from './recipe'
import { isMinor } from './shakes'
import type { Goal, Profile } from './types'

/**
 * "This is what I have, make me a meal with this many calories that fits my meal plan" (Dan, January 1, 2027).
 * Everything is worked out on the phone from our food list: nothing is sent, and no number is made up.
 */

// ---- what they have at home ----------------------------------------------------------------------------------
/** `grams` is the most there is of it. Left out when there is plenty. */
export interface Have { id: string; grams?: number }
export const MAX_HAVE = 60
export interface Stock { food: Food; grams?: number }
type Kept = Pick<FoodState, 'have' | 'products' | 'recipes'>
/** The foods behind the ids. One that is gone from their own products is passed over. */
export const stockOf = (f: Kept): Stock[] => (f.have ?? []).flatMap((h) => {
  const food = byId.get(h.id) ?? f.products.find((x) => x.id === h.id) ?? f.recipes.map(recipeFood).find((x) => x.id === h.id)
  return food ? [{ food, ...(h.grams ? { grams: h.grams } : {}) }] : []
})
/** Put it on the list, or change how much there is. */
export const putHave = (f: FoodState, h: Have): FoodState => {
  const have = f.have ?? [], next: Have = h.grams ? { id: h.id, grams: h.grams } : { id: h.id }
  return { ...f, have: have.some((x) => x.id === h.id) ? have.map((x) => (x.id === h.id ? next : x)) : [...have, next].slice(-MAX_HAVE) }
}
export const dropHave = (f: FoodState, id: string): FoodState => ({ ...f, have: (f.have ?? []).filter((x) => x.id !== id) })
/** What they ate is not at home any more. Only foods with an amount go down. */
export const useUp = (f: FoodState, lines: readonly PlateLine[]): FoodState => ({
  ...f, have: (f.have ?? []).flatMap((h) => {
    const used = lines.find((l) => l.food.id === h.id)
    if (!used || !h.grams) return [h]
    const left = Math.round(h.grams - used.grams)
    return left >= 5 ? [{ ...h, grams: left }] : []
  }),
})
export const cleanHave = (v: unknown): Have[] | undefined => {
  if (!Array.isArray(v)) return undefined
  const out = new Map<string, Have>()
  for (const x of v as { id?: unknown; grams?: unknown }[]) if (x && typeof x.id === 'string' && x.id && x.id.length <= 80) out.set(x.id, typeof x.grams === 'number' && x.grams > 0 && x.grams <= 10000 ? { id: x.id, grams: x.grams } : { id: x.id })
  return out.size ? [...out.values()].slice(0, MAX_HAVE) : undefined
}
/** "chicken, 3 eggs and rice" as foods they have. `text` is what is left when we do not know a food. */
export function readHave(text: string, own: Food[] = []): { found: Stock[]; unknown: string[] } {
  const found = new Map<string, Stock>(), unknown: string[] = []
  for (const l of readMeal(text.replace(/^\s*(?:i have|i've got|this is what i have|what i have is)[:,]?\s+/i, ''), own)) {
    // in the kitchen "oats" are the dry ones
    const oats = /\boats\b/i.test(l.text) && !/bran|milk/i.test(l.text) ? FOODS.find((f) => f.name === 'Oats, dry') : undefined, food = oats ?? l.food
    if (!food) { unknown.push(l.text); continue }
    const grams = saysAmount(l.text) && !l.dish && !(oats && oats !== l.food && !/cup|g\b|oz/i.test(l.text)) ? l.grams : undefined
    found.set(food.id, { food, ...(grams ? { grams } : {}) })
  }
  return { found: [...found.values()], unknown }
}
/** Did they say how much, or only what? "3 eggs" is a limit, "eggs" is not. */
export const saysAmount = (text: string): boolean => /\d|[½⅓⅔¼¾⅛]|\b(?:an?|one|two|three|four|five|six|seven|eight|half|couple)\b/i.test(text)

// ---- what each food is for -----------------------------------------------------------------------------------
type Role = 'protein' | 'starch' | 'bread' | 'cereal' | 'cream' | 'milk' | 'veg' | 'fruit' | 'fat' | 'cheese' | 'nut' | 'flavor' | 'dish'
const ROLES = new WeakMap<Food, { r?: Role }>()
/** Undefined means that it has no place on a plate by itself: flour, spices, soda, candy. */
export const roleOf = (f: Food): Role | undefined => { let x = ROLES.get(f); if (!x) ROLES.set(f, (x = { r: findRole(f) })); return x.r }
function findRole(f: Food): Role | undefined {
  const n = f.name.toLowerCase(), c = f.cat
  if (f.noKcal || f.per.kcal <= 0) return undefined
  if (c === 'meal' || f.plants !== undefined) return 'dish'
  if (c === 'protein' || c === 'fish') return /yolk|anchov/.test(n) ? undefined : 'protein'
  if (c === 'beans') return /hummus/.test(n) ? 'fat' : 'protein'
  if (c === 'fruit') return /avocado/.test(n) ? 'fat' : /lemon|lime/.test(n) ? undefined : /plantain/.test(n) ? 'starch' : 'fruit'
  if (c === 'veg') return /potato|fries|hash brown|corn\b|squash/.test(n) ? 'starch' : /guacamole/.test(n) ? 'fat' : /garlic|ginger|jalape|paste|pickle|seaweed/.test(n) ? undefined : /salsa|tomato sauce|crushed/.test(n) ? 'flavor' : /edamame/.test(n) ? 'protein' : 'veg'
  if (c === 'grain') return /flour|starch|crumbs|popcorn|graham|stuffing/.test(n) ? undefined : /oat|granola|cereal|flakes|wheat germ|shredded wheat|muesli|cream of wheat|bran/.test(n) ? 'cereal' : /bread|bagel|muffin|pita|tortilla|naan|\bbun|croissant|pancake|waffle|cracker|saltine|rice cake|biscuit|roll|toast|wrap/.test(n) ? 'bread' : 'starch'
  if (c === 'nuts') return /trail mix|coconut/.test(n) ? undefined : 'nut'
  if (c === 'dairy') return /powder|ice cream|half and half|evaporated|heavy cream/.test(n) ? undefined : /milk|kefir/.test(n) ? 'milk' : /yogurt|cottage|ricotta/.test(n) ? 'cream' : /cream cheese|sour cream|butter/.test(n) ? 'fat' : 'cheese'
  if (c === 'fat') return 'fat'
  if (c === 'sauce') return /pasta sauce|pesto|salsa|barbecue|teriyaki|gravy|ketchup|soy sauce/.test(n) ? 'flavor' : undefined
  return undefined
}
/** Sweet and savory plates are made of other things, so nobody gets salmon with oatmeal. */
type Style = 'plate' | 'bowl' | 'toast' | 'dish'
const LEAD: Record<Style, readonly Role[]> = { plate: ['protein'], bowl: ['cream', 'milk'], toast: ['nut'], dish: ['dish'] }
const BASE: Record<Style, readonly Role[]> = { plate: ['starch', 'bread'], bowl: ['cereal'], toast: ['bread'], dish: [] }
const MORE: Record<Style, readonly Role[]> = {
  plate: ['protein', 'veg', 'fat', 'cheese', 'flavor', 'fruit', 'milk'], bowl: ['cream', 'milk', 'fruit', 'nut'], toast: ['fruit', 'milk', 'cream'], dish: ['veg', 'fruit', 'milk', 'protein'],
}
/** Nobody buys beans with chicken in the fridge: these do the same work on a plate. */
const jobOf = (r: Role): string => (r === 'protein' || r === 'cream' ? 'protein' : r === 'starch' || r === 'bread' || r === 'cereal' ? 'carbs' : r)
/** How many of one kind go together. */
const MOST: Partial<Record<Role, number>> = { protein: 2, veg: 3, fruit: 2 }

// ---- what stays off the plate --------------------------------------------------------------------------------
export interface Out { food: Food; why: string }
/** Why a food they have is not for this person. Undefined when it is fine. */
export function notForYou(f: Food, p: Partial<Profile>): string | undefined {
  const bad = blockedBy(f.name, p, f.has)
  if (bad.length) return `It may have ${listed(bad)}, and you told us to leave that out.`
  if (dietBlocks(f.name, p, f.has).length) return `You do not eat ${dietText(p)}.`
  if (f.cat === 'alcohol') return 'We do not put alcohol in a meal.'
  const warn = warnFor(f.name, p)
  if (warn) return warn
  if (scoopsOf(f, f.grams) > 0) return 'Protein powder goes in a shake. Use the shake builder for it.'
  return suits(f, p) ? undefined : 'You told us you do not want this.'
}
export function sortStock(stock: readonly Stock[], p: Partial<Profile>): { use: Stock[]; out: Out[] } {
  const use: Stock[] = [], out: Out[] = []
  for (const s of stock) {
    const why = notForYou(s.food, p) ?? (roleOf(s.food) ? undefined : 'It is not something we build a meal with. Use it as you like.')
    if (why) out.push({ food: s.food, why }); else use.push(s)
  }
  return { use, out }
}

// ---- the plate -----------------------------------------------------------------------------------------------
export interface PlateLine { food: Food; grams: number; /** they do not have it yet */ add?: true }
export interface Plate { style: Style; lines: PlateLine[]; kcal: number; protein: number }
export interface Want { kcal: number; protein: number; /** the meal of the day it is for */ slot?: string; goal?: Goal }
/** Small things that fill what is missing. Nobody has to buy a whole other dinner. */
const ADD = ['Egg', 'Greek yogurt, plain nonfat', 'Tuna, canned in water', 'Black beans', 'Tofu, firm', 'Whole milk', 'Soy milk, unsweetened', 'Whole-wheat bread', 'White rice', 'Corn tortillas', 'Potato, baked', 'Oats, dry', 'Mixed vegetables, frozen', 'Tomato', 'Banana', 'Apple', 'Olive oil', 'Cheddar cheese', 'Avocado', 'Peanut butter', 'Sunflower seeds']
  .flatMap((n) => FOODS.find((f) => f.name === n) ?? [])
const PIECES = /\b(?:slices?|large|eggs?|tortillas?|links?|patt(?:y|ies)|buns?|muffin|sticks?|waffles?|pancakes?|cakes?|hot dog|burger|sandwich|burrito)\b/
/** The smallest step and the most that is normal in one meal, in grams. */
function limits(s: Stock, want: number): { from: number; to: number; step: number } {
  const { food: f } = s, r = roleOf(f)!, n = Number(/^\d+/.exec(f.portion)?.[0] ?? 1) || 1, big = Math.max(1, want / 800)
  const step = PIECES.test(f.portion) ? f.grams / n : f.grams / (r === 'fat' || r === 'nut' ? 2 : 4)
  const times = { protein: 2, starch: 2.5, bread: 2, cereal: 2.5, cream: 2, milk: 1.5, veg: 2, fruit: 1.5, fat: 2, cheese: 2, nut: 2, flavor: 1, dish: 2 }[r]
  const meat = (f.cat === 'protein' || f.cat === 'fish') && !/bacon|pepperoni|salami|jerky|sausage|hot dog/i.test(f.name)
  const most = Math.max(f.grams * times, meat ? 200 : 0) * (r === 'veg' || r === 'flavor' || r === 'fat' ? 1 : big), to = Math.min(most, s.grams ?? Infinity)
  return { from: Math.min(to, PIECES.test(f.portion) ? step : f.grams / 2), to, step }
}

type Pick1 = Stock & { add?: true }
/** What the foods say by themselves, whatever the portions are. Lower is better. */
function together(l: readonly Pick1[], w: Want, style: Style): number {
  const roles = l.map((x) => roleOf(x.food)), kind = w.slot === undefined ? undefined : kindOf(w.slot), eggs = l.some((x) => /^egg/i.test(x.food.name))
  const miss = (style === 'plate' && !roles.includes('protein') ? 0.25 : 0) + (style === 'plate' && !roles.includes('veg') ? 0.08 : 0) + (style === 'bowl' && !roles.includes('fruit') ? 0.05 : 0) + (style === 'plate' && !roles.some((r) => r === 'starch' || r === 'bread') ? 0.06 : 0)
  const odd = !kind ? 0 : kind === 'main' ? (style === 'bowl' || style === 'toast' ? 0.3 : eggs && roles.includes('protein') ? 0.2 : 0) : kind === 'breakfast' ? (style === 'plate' && !eggs ? 0.25 : 0) : style === 'plate' ? 0.15 : 0
  const two = style === 'plate' && kind !== 'breakfast' && roles.filter((r) => r === 'protein').length > 1 ? 0.1 : 0
  return miss + odd + two + l.filter((x) => x.add).length * 0.12 - l.filter((x) => !x.add).length * 0.03
}
/** Portions, one food at a time and then two against each other, until nothing gets better. */
function fit(stock: readonly Pick1[], w: Want, style: Style): { lines: PlateLine[]; n: number } {
  const lim = stock.map((s) => limits(s, w.kcal)), fixed = together(stock, w, style), size = stock.length
  const kcal = stock.map((s) => s.food.per.kcal / 100), protein = stock.map((s) => s.food.per.protein / 100), usual = stock.map((s) => s.food.grams)
  const g = stock.map((s, i) => Math.min(lim[i].to, Math.max(lim[i].from, s.food.grams)))
  /** close to the calories first, then the protein, then portions people really eat */
  const cost = (): number => {
    let k = 0, pr = 0, strange = 0
    for (let i = 0; i < size; i++) { k += kcal[i] * g[i]; pr += protein[i] * g[i]; strange += Math.abs(Math.log2(g[i] / usual[i])) }
    const off = (k - w.kcal) / w.kcal, part = pr / Math.max(1, w.protein)
    return fixed + Math.abs(off) * (off > 0 && w.goal === 'cut' ? 4 : 3) + Math.max(0, 1 - part) * 1.5 + Math.max(0, part - 1.4) * 0.5 + strange * 0.015
  }
  const can = (i: number, d: number): boolean => { const v = g[i] + d * lim[i].step; return v <= lim[i].to + 0.01 && v >= lim[i].from - 0.01 }
  let best = cost()
  for (let round = 0; round < 24; round++) {
    let to: [i: number, d: number, j: number] | undefined
    for (let i = 0; i < size; i++) for (const d of [-1, 1]) {
      if (!can(i, d)) continue
      const was = g[i]
      g[i] += d * lim[i].step
      for (let j = -1; j < size; j++) {
        if (j === i || (j >= 0 && !can(j, -d))) continue
        const old = j < 0 ? 0 : g[j]
        if (j >= 0) g[j] -= d * lim[j].step
        const n = cost()
        if (n < best - 1e-6) { best = n; to = [i, d, j] }
        if (j >= 0) g[j] = old
      }
      g[i] = was
    }
    if (!to) break
    const [i, d, j] = to
    g[i] += d * lim[i].step
    if (j >= 0) g[j] -= d * lim[j].step
  }
  return { lines: stock.map((s, i) => ({ food: s.food, grams: g[i], ...(s.add ? { add: true as const } : {}) })), n: best }
}

/**
 * Up to three different meals from what they have, best first. At most two small things are added, and only when they
 * bring the meal closer to what was asked. With `only` nothing is added.
 */
export function makePlates(stock: readonly Stock[], w: Want, p: Partial<Profile>, only = false, most = 3): Plate[] {
  const { use } = sortStock(stock, p)
  if (!use.length || !(w.kcal > 0)) return []
  const have = new Set(use.map((s) => s.food.id)), adds = only ? [] : ADD.filter((f) => !have.has(f.id) && !notForYou(f, p)).map((food) => ({ food, add: true as const }))
  const all: Pick1[] = [...use, ...adds], found: { plate: Plate; n: number; key: string }[] = []
  for (const style of ['plate', 'bowl', 'toast', 'dish'] as Style[]) {
    const own = (rs: readonly Role[]) => use.filter((s) => rs.includes(roleOf(s.food)!))
    const bases = own(BASE[style]).slice(0, 8), first = own(LEAD[style]).slice(0, 8)
    // only an apple, or only a tomato: then the rest is built around that
    const here = own([...LEAD[style], ...BASE[style], ...MORE[style]])
    const leads = first.length || bases.length || style === 'toast' || style === 'dish' ? first : own(MORE[style].filter((r) => (style === 'bowl') === (r === 'fruit' || r === 'nut')))
    // a plate starts with something they have, never with two things to buy
    for (const a of [...leads, undefined]) for (const b of [...bases, undefined]) {
      const start = [a, b].flatMap((x) => x ?? [])
      if (!start.length || (style === 'toast' && !(a && b)) || (style === 'dish' && !a) || (style === 'bowl' && !a && !b)) continue
      let now = fit(start, w, style), set: Pick1[] = start
      for (let k = 0; k < 5; k++) {
        let better: typeof now | undefined, with_: typeof set | undefined
        for (const x of all) {
          const r = roleOf(x.food)!
          if (set.some((s) => s.food.id === x.food.id) || (x.add && set.filter((s) => s.add).length >= 2)) continue
          if (x.add && here.some((s) => jobOf(roleOf(s.food)!) === jobOf(r) && !set.some((y) => y.food.id === s.food.id))) continue
          if (!MORE[style].includes(r) && !(BASE[style].includes(r) && !set.some((s) => BASE[style].includes(roleOf(s.food)!)))) continue
          if (set.filter((s) => roleOf(s.food) === r).length >= (MOST[r] ?? 1)) continue
          const t = fit([...set, x], w, style)
          if (t.n < (better ?? now).n - 0.01) { better = t; with_ = [...set, x] }
        }
        if (!better || !with_) break
        now = better; set = with_
      }
      const total = mealTotal(asLines(now.lines))
      found.push({ n: now.n, key: now.lines.map((l) => l.food.id).sort().join(), plate: { style, lines: now.lines.map((l) => ({ ...l, grams: Math.round(l.grams * 10) / 10 })), kcal: total.kcal, protein: total.protein } })
    }
  }
  const out: Plate[] = [], lead = (x: Plate) => x.lines.filter((l) => ['protein', 'cream', 'nut', 'dish', 'starch', 'bread', 'cereal'].includes(roleOf(l.food)!)).map((l) => l.food.id).sort().join()
  for (const x of found.sort((a, b) => a.n - b.n)) {
    // another meal has another main part, not only another side, and is not far worse
    if (out.length && (x.n > found[0].n + 0.8 || out.some((o) => lead(o) === lead(x.plate)))) continue
    out.push(x.plate)
    if (out.length >= most) break
  }
  return out
}
export const asLines = (l: readonly PlateLine[]): MealLine[] => l.map((x) => ({ text: x.food.name, food: x.food, grams: x.grams }))

const short = (f: Food) => f.name.replace(/,.*$/, '')
const said = (l: PlateLine): string => (l.food.name === 'Egg' && l.grams > l.food.grams * 1.2 ? 'Eggs' : short(l.food))
/** "Chicken breast with white rice and broccoli" */
export function plateName(l: readonly PlateLine[]): string {
  const order: Role[] = ['dish', 'protein', 'cream', 'cereal', 'bread', 'starch', 'nut', 'veg', 'fruit', 'cheese', 'milk', 'flavor', 'fat']
  const names = [...new Set([...l].sort((a, b) => order.indexOf(roleOf(a.food)!) - order.indexOf(roleOf(b.food)!)).filter((x, _, all) => all.length < 4 || !['fat', 'flavor'].includes(roleOf(x.food)!)).map(said))]
  return names.length < 2 ? names[0] ?? '' : `${names[0]} with ${listed(names.slice(1, 5).map((x) => x.toLowerCase()))}`.slice(0, 120)
}
/** How to make it, with the safe temperatures of the USDA. Written in F: show it with stepText. */
export function plateSteps({ lines }: { lines: readonly PlateLine[] }): string[] {
  const out: string[] = [], say = (re: RegExp, not?: RegExp) => lines.filter((l) => re.test(l.food.name) && !not?.test(l.food.name)).map((l) => said(l).toLowerCase())
  const put = (names: string[], text: (x: string) => string) => { if (names.length) out.push(text(listed([...new Set(names)]))) }
  const ready = /deli|canned|jerky|smoked|salad|pepperoni|salami|nugget|fish sticks|veggie/i
  const of = (role: Role) => lines.filter((l) => roleOf(l.food) === role)
  put(of('starch').map((l) => short(l.food).toLowerCase()), (x) => `Cook the ${x} until soft, or warm up what is cooked already.`)
  put(say(/chicken|turkey|duck/i, ready), (x) => `Cook the ${x} to 165 F in the thickest part.`)
  put(say(/ground (?:beef|bison)|bison, ground|sausage/i, /turkey|chicken/i), (x) => `Cook the ${x} to 160 F, with no pink left.`)
  put(say(/steak|roast beef|pork (?:chop|tenderloin)|lamb|venison/i, /tuna/i), (x) => `Cook the ${x} to 145 F, then let it rest for 3 minutes.`)
  put(say(/liver|pulled pork/i), (x) => `Heat the ${x} all the way through, to 165 F.`)
  put(lines.filter((l) => l.food.cat === 'fish' && !ready.test(l.food.name)).map((l) => short(l.food).toLowerCase()), (x) => `Cook the ${x} to 145 F, until it is no longer see-through.`)
  put(say(/\b(?:ham|bacon|hot dog|nuggets|fish sticks)\b/i, /^turkey breast/i), (x) => `Heat the ${x} until steaming hot, as the pack says.`)
  put(say(/^eggs?\b/i), (x) => `Cook the ${x} until the white and the yolk are firm.`)
  const beans = lines.filter((l) => l.food.cat === 'beans' && roleOf(l.food) === 'protein'), soy = /tofu|tempeh|falafel|burger/i, ready2 = /cooked|frozen|sauerkraut|coleslaw/i
  put(beans.filter((l) => soy.test(l.food.name)).map((l) => short(l.food).toLowerCase()), (x) => `Pan-fry the ${x} until golden and hot.`)
  put(beans.filter((l) => !soy.test(l.food.name)).map((l) => short(l.food).toLowerCase()), (x) => `Drain and warm the ${x}, or cook as the pack says.`)
  const fresh = of('veg').filter((l) => !ready2.test(l.food.name)), raw = /lettuce|cucumber|tomato|celery|radish|raw/i
  put(fresh.filter((l) => raw.test(l.food.name)).map((l) => short(l.food).toLowerCase()), (x) => `Wash and cut the ${x}.`)
  put(fresh.filter((l) => !raw.test(l.food.name)).map((l) => short(l.food).toLowerCase()), (x) => `Wash the ${x}, then steam or pan-fry until tender.`)
  put(of('veg').filter((l) => /cooked|frozen/i.test(l.food.name)).map((l) => short(l.food).toLowerCase()), (x) => `Cook the ${x} until hot.`)
  put(of('dish').map((l) => short(l.food).toLowerCase()), (x) => `Heat the ${x} all the way through, to 165 F.`)
  const bowl = lines.some((l) => roleOf(l.food) === 'cereal') || (lines.some((l) => roleOf(l.food) === 'cream') && !of('protein').length && !of('bread').length)
  out.push(bowl ? 'Put it all together in a bowl.' : of('bread').length ? 'Put it together on or next to the bread, and enjoy.' : 'Put it all on one plate, and add herbs or spices you like.')
  return out
}

// ---- recipes of the library that use what they have -----------------------------------------------------------
/** The same thing under two names: "boneless skinless chicken breast" and "Chicken breast". The first line that fits counts. */
const SAME: [string, RegExp][] = ([
  ['', /broth|bouillon|stock\b|vinegar|vanilla|seasoning|masala|chil[il]i? powder|garlic powder|onion powder|cocoa|chocolate|noodle soup/],
  ['coconut milk', /coconut milk/], ['soy milk', /soy milk/], ['almond milk', /almond milk/], ['milk powder', /milk powder/], ['peanut butter', /peanut butter/], ['almond butter', /almond butter/], ['seed butter', /seed butter|tahini/],
  ['sausage', /sausage/], ['chicken', /chicken (?:breast|thigh|drum|wing)|rotisserie|precooked chicken/], ['ground turkey', /ground turkey/], ['turkey', /turkey breast|deli turkey/], ['bacon', /bacon/], ['ground beef', /ground (?:beef|bison)|bison, ground/], ['steak', /steak(?!.*tuna)|sirloin/], ['pork', /pork (?:tender|chop|shoulder)/], ['lamb', /lamb/],
  ['salmon', /salmon/], ['tuna', /tuna/], ['white fish', /\bcod\b|tilapia|halibut/], ['shrimp', /shrimp/], ['egg noodles', /egg noodle/], ['rice noodles', /rice noodle/], ['egg whites', /egg white/], ['eggs', /\beggs?\b(?! roll)/],
  ['tofu', /tofu/], ['tempeh', /tempeh/], ['edamame', /edamame/], ['green beans', /green beans/], ['chickpeas', /chickpeas?\b(?!.*(?:flour|pasta))/], ['lentils', /lentils?\b(?!.*(?:soup|pasta))/], ['black beans', /black beans/], ['kidney beans', /kidney beans/], ['pinto beans', /pinto beans/], ['white beans', /cannellini|white beans/],
  ['soy yogurt', /soy yogurt/], ['yogurt', /yogurt/], ['cottage cheese', /cottage cheese/], ['ricotta', /ricotta/], ['cream cheese', /cream cheese/], ['cheddar', /cheddar/], ['mozzarella', /mozzarella/], ['parmesan', /parmesan/], ['feta', /feta/], ['milk', /\bmilk\b/], ['butter', /^butter\b/],
  ['rice cakes', /rice cakes?/], ['rice', /\brice\b(?! drink)/], ['quinoa', /quinoa/], ['couscous', /couscous/], ['bulgur', /bulgur/], ['tortillas', /tortillas?\b(?! chips)/], ['pita', /pita/], ['naan', /naan/], ['english muffin', /english muffin/], ['bun', /\bbuns?\b/], ['bread crumbs', /crumbs/], ['bread', /\bbread\b/], ['oats', /\boats\b|oatmeal/], ['pasta', /\bpasta\b(?! sauce)|spaghetti/], ['granola', /granola/],
  ['sweet potato', /sweet potato/], ['potato', /potato(?! salad)/], ['bell pepper', /bell pepper/], ['broccoli', /broccoli/], ['spinach', /spinach/], ['kale', /\bkale\b/], ['lettuce', /romaine|lettuce/], ['tomato sauce', /marinara|pasta sauce|tomato sauce/], ['canned tomatoes', /tomatoes, crushed|(?:crushed|diced) tomatoes/], ['tomato paste', /tomato paste/], ['tomato', /tomato/], ['cucumber', /cucumber/], ['green onions', /green onion/], ['onion', /onion/], ['carrots', /carrot/], ['zucchini', /zucchini/], ['mushrooms', /mushroom/], ['peas', /\bpeas\b(?!.*black-eyed)/], ['corn', /(?:sweet|frozen) corn/], ['cabbage', /cabbage|coleslaw mix/], ['cauliflower', /cauliflower/], ['celery', /celery/], ['mixed vegetables', /mixed vegetables|stir-fry vegetables/],
  ['avocado', /avocado|guacamole/], ['banana', /banana/], ['berries', /berries/], ['apple', /\bapples?\b(?! cider| juice)/], ['orange', /\boranges?\b(?! juice| chicken)/], ['mango', /mango/], ['pineapple', /pineapple/], ['peach', /peach/], ['pear', /\bpears?\b/], ['dates', /\bdates\b/], ['raisins', /raisins/],
  ['hummus', /hummus/], ['salsa', /salsa/], ['almonds', /almonds/], ['walnuts', /walnuts/], ['peanuts', /peanuts/], ['pumpkin seeds', /pumpkin seeds/], ['sunflower seeds', /sunflower seeds/], ['chia', /chia/], ['pesto', /pesto/],
] as [string, RegExp][])
/** What an ingredient is, in one plain word. Undefined when we do not know it well enough to match it. */
export const plainKind = (name: string): string | undefined => SAME.find(([, re]) => re.test(name.toLowerCase()))?.[0] || undefined

export interface Match { m: LibMeal; /** servings that come closest to the calories */ n: number; have: string[]; need: string[]; /** they have it, but maybe not enough */ low: string[] }
const isMain = (m: LibMeal, slot?: string): boolean => {
  const k = slot === undefined ? undefined : kindOf(slot), early = BREAKFAST.has(m.id) || ANY_TIME.has(m.id)
  return !m.side && !m.dessert && (k === undefined || (k === 'snack' ? m.snack : k === 'breakfast' ? early && !m.snack : !m.snack && (!BREAKFAST.has(m.id) || ANY_TIME.has(m.id))))
}
/** Library meals they can nearly make: at most two things to get, and close to the calories with 1, 1½ or 2 servings. */
export function matchMeals(meals: readonly LibMeal[], stock: readonly Stock[], w: Want, p: Partial<Profile>, f: Pick<FoodState, 'hidden' | 'likes' | 'pantry'>, most = 4): Match[] {
  const mine = new Map(sortStock(stock, p).use.flatMap((s): [string, number][] => { const k = plainKind(s.food.name); return k ? [[k, s.grams ?? Infinity]] : [] })), pantry = new Set((f.pantry ?? []).map((x) => x.toLowerCase())), minor = isMinor(p)
  if (!mine.size) return []
  return meals.flatMap((raw): Match[] => {
    if (f.hidden.includes(raw.id) || !isMain(raw, w.slot)) return []
    const m = mealFor(raw, p)
    if (!m) return []
    const n = minor ? 1 : Math.min(2, Math.max(1, Math.round((w.kcal / m.kcal) * 2) / 2)), have: string[] = [], need: string[] = [], low: string[] = []
    for (const [x, g] of m.items?.map((i): [string, number] => [i[0], (i[3] / m.serves) * n]) ?? (m.lines ?? []).map((l): [string, number] => [l, 0])) {
      const k = plainKind(x), name = x.replace(/,.*$/, '')
      if (k && mine.has(k)) { have.push(name); if (mine.get(k)! < g * 0.7) low.push(name) }
      else if (!AT_HOME.test(x) && !pantry.has(name.toLowerCase())) need.push(name)
    }
    if (!have.length || need.length > 2 || need.length > have.length || (!minor && Math.abs(m.kcal * n - w.kcal) > w.kcal * 0.15)) return []
    return [{ m, n, have, need, low }]
  }).sort((a, b) => a.need.length - b.need.length || Number(f.likes.includes(b.m.id)) - Number(f.likes.includes(a.m.id)) || b.have.length - a.have.length || Math.abs(a.m.kcal * a.n - w.kcal) - Math.abs(b.m.kcal * b.n - w.kcal)).slice(0, most)
}

// ---- how big -------------------------------------------------------------------------------------------------
export const LEAST = 100, MOST_KCAL = 2000
/** Without numbers people pick a size. Under 18 there is never a smaller one than their plan. */
export const SIZES = { plan: { label: 'As in my plan', times: 1 }, big: { label: 'Extra hungry', times: 1.3 } } as const
export type PlateSize = keyof typeof SIZES
/** The protein that goes with these calories: the same share as the meal in their plan. */
export const proteinFor = (kcal: number, m: { kcal: number; protein: number }): number => (m.kcal > 0 ? Math.round(m.protein * Math.min(1.5, kcal / m.kcal)) : 0)
/** One honest line when the food at home is not enough, or too much of a gap is left. Undefined when it is close. */
export function gapText(plate: Pick<Plate, 'kcal'>, want: number, hide: boolean): string | undefined {
  if (Math.abs(plate.kcal - want) <= Math.max(40, want * 0.08)) return undefined
  const less = plate.kcal < want
  if (hide) return less ? 'This is a bit smaller than the meal in your plan. Add a food you have, or have a snack later.' : 'This is a bit bigger than the meal in your plan. That is fine.'
  return less ? `This is the closest we get: ${want - plate.kcal} kcal under what you asked. Add a food you have to get there.` : `This is the closest we get with normal portions: ${plate.kcal - want} kcal over what you asked.`
}
/** Nothing with an allergen may ever come out. Used by the tests and as a last look before it is shown. */
export const plateSafe = (x: Plate, p: Partial<Profile>): boolean => x.lines.every((l) => safeFor(l.food.name, p, l.food.has))
