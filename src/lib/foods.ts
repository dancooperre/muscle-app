import { AGES } from './rules'
import { ALSO, FOODS, type Food, type FoodCat, type Nutri } from '../data/foods'
import { noMilk, safeFor } from './allergens'
import { scoopsOf } from './powder'
import type { FoodEntry } from './food'
import { foodScore } from './foodScore'
import { foodPiece } from './pieces'
import { dislikesAny, isMinor } from './shakes'
import type { Goal, Profile } from './types'

type Eater = Partial<Pick<Profile, 'age' | 'dairyFree' | 'eats' | 'dislikes' | 'allergies' | 'allergyOther'>>
export const byId = new Map(FOODS.map((f) => [f.id, f]))
const lower = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export const words = (s: string): string[] => lower(s).split(/[^a-z0-9%]+/).filter(Boolean)
export const stemWord = (w: string) => (w.length > 3 ? w.replace(/(?:ies|y)$/, 'i').replace(/(?:oes|es|s)$/, '') : w)

/** Alcohol is only ever shown to people who are old enough. */
export const canDrink = (p: Eater): boolean => p.age !== undefined && p.age >= AGES.alcohol
const PLANT = /soy milk|almond milk|almond butter|peanut butter|coconut|cream of wheat/i
const DAIRY = /cheese|milk|yogurt|butter\b|cream|whey|kefir|ricotta|feta|mozzarella|parmesan|pizza|lasagna|quesadilla|half and half|pudding|chocolate cake|ranch|caesar|croissant/i
export const hasDairy = (f: Pick<Food, 'name' | 'cat'>): boolean => !PLANT.test(f.name) && (f.cat === 'dairy' || DAIRY.test(f.name))
/** Fine to suggest to this person. Search still finds everything except alcohol under 21. */
export const suits = (f: Food, p: Eater): boolean => !(p.dairyFree && hasDairy(f)) && !dislikesAny(p.dislikes, words(f.name)) && (f.cat !== 'alcohol' || canDrink(p)) && safeFor(f.name, p, f.has)

/** What people mean by one plain word. */
const USUAL: Record<string, string> = { milk: 'Whole milk', bread: 'Whole-wheat bread', cheese: 'Cheddar cheese', rice: 'White rice', chicken: 'Chicken breast', turkey: 'Turkey breast', beef: 'Ground beef, 90% lean', steak: 'Steak, sirloin', yogurt: 'Yogurt, plain', pasta: 'Pasta', tuna: 'Tuna, canned in water', berries: 'Frozen strawberries' }
/** Words can be in any order. Whole names first, then the plainest match. */
export function searchFoods(q: string, p: Eater, extra: Food[] = [], max = 30): Food[] {
  const want = words(q).map(stemWord)
  if (!want.length) return []
  const scored: { f: Food; n: number }[] = []
  for (const f of [...extra, ...FOODS]) {
    if (f.cat === 'alcohol' && !canDrink(p)) continue
    const name = words(f.name).map(stemWord), also = words(ALSO[f.name] ?? '').map(stemWord)
    let n = 0
    for (const w of want) {
      const k = name.findIndex((x) => x === w), start = name.findIndex((x) => x.startsWith(w))
      const hit = k === 0 ? 10 : k > 0 ? 7 : start === 0 ? 6 : start > 0 ? 4 : also.includes(w) ? 5 : also.some((x) => x.startsWith(w)) ? 3 : 0
      if (!hit) { n = -1; break }
      n += hit
    }
    // the last word says what a food is: "rice" means white rice before rice cakes
    if (n > 0 && words(f.name.replace(/,.*$/, '')).map(stemWord).pop() === want[want.length - 1]) n += 5
    if (n > 0) scored.push({ f, n: n - name.length * 0.3 + (f.staple ? 1 : 0) })
  }
  const usual = want.length === 1 ? USUAL[words(q)[0]] : undefined
  for (const x of scored) if (x.f.name === usual) x.n += 20
  return scored.sort((a, b) => b.n - a.n || a.f.name.localeCompare(b.f.name)).slice(0, max).map((x) => x.f)
}

// ---- a portion of a food ----------------------------------------------------------------------
const scale = (n: number, g: number) => (n * g) / 100
/** Servings of fruit and vegetables: 80 g, or 30 g when dried. */
export const produceIn = (f: Pick<Food, 'cat' | 'whole' | 'per'>, g: number): number => (f.whole && ['fruit', 'veg', 'beans'].includes(f.cat) ? g / (f.cat === 'fruit' && f.per.kcal > 200 ? 30 : 80) : 0)
const entryPiece = (f: Food, grams: number): FoodEntry['piece'] => { const p = foodPiece(f); return { of: f.name, one: p.one, n: grams / p.grams, kcal: scale(f.per.kcal, p.grams), protein: scale(f.per.protein, p.grams) } }
export const entryFor = (f: Food, grams = f.grams): Omit<FoodEntry, 'id' | 'at'> => ({
  name: f.name, kind: f.plants !== undefined ? 'recipe' : f.cat === 'drink' || f.cat === 'alcohol' ? 'drink' : 'food', food: f.id, grams,
  kcal: Math.round(scale(f.per.kcal, grams)), protein: Math.round(scale(f.per.protein, grams)), fiber: scale(f.per.fiber ?? 0, grams), produce: f.plants !== undefined ? (f.plants * grams) / f.grams : produceIn(f, grams), piece: entryPiece(f, grams), ...powderPart(f, grams),
})
/** The scoops of protein powder in it, for the limit of a day under 18. */
export const powderPart = (f: Food, grams: number): { powder?: number } => { const n = scoopsOf(f, grams); return n > 0 ? { powder: n } : {} }
/** "2 slices", "1.5 × 1 cup": the usual portion times something. */
export const portionText = (f: Food, grams: number): string => {
  const k = Math.round((grams / f.grams) * 4) / 4
  return Math.abs(k * f.grams - grams) > 1 || !k ? '' : k === 1 ? f.portion : `${k} × ${f.portion}`
}
export const isLiquid = (f: Food): boolean => f.cat === 'drink' || f.cat === 'alcohol' || !!f.milky

export const STAPLES = FOODS.filter((f) => f.staple)
const DRINK_NAMES = ['Water', 'Whole milk', 'Black coffee', 'Cola', 'Orange juice', 'Sports drink', 'Milkshake, chocolate', 'Tea', 'Diet cola', 'Chocolate milk', 'Soy milk, unsweetened', 'Energy drink', 'Sweet iced tea', 'Lemon-lime soda', 'Apple juice', 'Coconut water', 'Hot chocolate']
const drink = (n: string) => FOODS.find((f) => f.name === n)!
export function drinksFor(p: Eater): Food[] {
  const list = DRINK_NAMES.map(drink).filter((f) => suits(f, p))
  const soy = list.findIndex((f) => f.name.startsWith('Soy'))
  if (noMilk(p) && soy > 0) list.splice(1, 0, ...list.splice(soy, 1))
  return canDrink(p) ? [...list, ...FOODS.filter((f) => f.cat === 'alcohol' && suits(f, p))] : list
}

// ---- the same kind of food ----------------------------------------------------------------------
const KINDS: [string, RegExp][] = [
  ['nut-spread', /(?:peanut|almond|nut|seed|cashew) butter|butter.*peanut|hazelnut spread|nutella|tahini/], ['ice-cream', /ice cream|frozen yogurt|sherbet|sorbet|gelato|frozen dessert/],
  ['plant-milk', /(?:soy|almond|oat|coconut|rice) ?-?(?:milk|drink)|soymilk/], ['shake', /shake|protein drink/], ['yogurt', /yogh?urt|kefir|skyr/], ['cream-cheese', /cream cheese|sour cream/], ['cottage', /cottage|ricotta/],
  ['pizza', /pizza/], ['burger', /burger/], ['pasta-meal', /lasagna|mac and cheese|macaroni and cheese|ravioli|spaghetti and/], ['soup', /soup|stew|chili|minestrone|ramen/], ['wrap', /burrito|taco|quesadilla/], ['sandwich', /sandwich/],
  ['cheese-snack', /cheese (?:puffs|crackers)/], ['cheese', /cheese|cheddar|mozzarella|parmesan|feta|swiss/], ['chips', /chips|crisps|pretzel|popcorn|nachos|puffs/], ['bar', /\bbars?\b/], ['cracker', /cracker|rice cakes|crispbread/],
  ['cereal', /cereal|granola|muesli|flakes|shredded wheat|oatmeal|oats|cheerios|cream of wheat|grits/], ['bread', /bread|bagel|muffin, english|english muffin|pita|tortilla|naan|\bbun\b|toast/], ['cookie', /cookie|biscuit|brownie|cake|donut|doughnut|muffin|pie|roll|pastr|croissant/],
  ['candy', /chocolate|candy|candies|gummy|marshmallow|sweets|confection/], ['spread', /jam|honey|syrup|sugar/], ['alcohol', /beer|wine|spirits|vodka|whisk|cocktail|alcohol/], ['juice', /juice|nectar/], ['soda', /soda|cola|root beer|ginger ale|lemonade|iced tea|energy drink|sports drink|soft drink/],
  ['milk', /milk/], ['deli', /deli|ham\b|bacon|salami|pepperoni|hot dog|sausage|jerky|frankfurter/], ['beef', /beef|steak|bison|venison/], ['poultry', /chicken|turkey|duck/], ['pork', /pork/], ['fish', /tuna|salmon|sardine|fish|cod|tilapia|shrimp|seafood/],
  ['beans', /beans|lentil|chickpea|hummus|peas/], ['pasta', /pasta|noodle|spaghetti|macaroni/], ['rice', /rice|quinoa|couscous|bulgur|barley/], ['dressing', /dressing|mayonnaise|vinaigrette/], ['oil', /\boil\b|butter|margarine/], ['nuts', /nuts|almond|cashew|pistachio|pecan|trail mix|seeds/], ['sauce', /sauce|ketchup|mustard|salsa|gravy/],
]
export const kindOf = (name: string, more = ''): string | undefined => { const t = lower(name), m = lower(more); return (KINDS.find(([, r]) => r.test(t)) ?? KINDS.find(([, r]) => r.test(m)))?.[0] }
/** What to try instead of, when the same kind has nothing better. */
const NEAR: Record<string, string[]> = { soda: ['drink', 'milk'], juice: ['fruit', 'milk'], candy: ['fruit', 'nuts'], cookie: ['fruit', 'yogurt'], 'ice-cream': ['yogurt'], chips: ['nuts'], spread: ['nut-spread'], bar: ['nuts'], shake: ['milk'], deli: ['poultry'] }

/** The same kind of food with a clearly higher score, from our own list. Never a claim that a shop has it, never paid. */
export function betterPicks(f: Food, p: Eater & { goal: Goal }, max = 3): Food[] {
  const mine = foodScore(f, p.goal)?.score ?? 0, kind = f.kind ?? kindOf(f.name) ?? f.cat
  const inKind = (k: string) => FOODS.filter((x) => x.id !== f.id && (kindOf(x.name) ?? x.cat) === k && suits(x, p)).map((x) => ({ x, n: foodScore(x, p.goal)?.score ?? 0 })).filter((y) => y.n >= mine + 8 && y.n >= 50).sort((a, b) => b.n - a.n || Number(!!b.x.staple) - Number(!!a.x.staple)).map((y) => y.x)
  const out = inKind(kind)
  for (const k of NEAR[kind] ?? []) if (out.length < max) out.push(...(k === 'fruit' ? FOODS.filter((x) => x.cat === 'fruit' && x.staple && suits(x, p) && (foodScore(x, p.goal)?.score ?? 0) >= mine + 8) : inKind(k)).filter((x) => !out.includes(x)))
  return out.slice(0, max)
}

/** Grams of protein for each unit of money. */
export const proteinPerMoney = (f: Food, packGrams: number, price: number): number | undefined => (packGrams > 0 && price > 0 ? Math.round((f.per.protein * packGrams) / 100 / price) : undefined)

// ---- ideas for people under 18: no numbers at all --------------------------------------------------
export function teenIdeas(p: Eater): { energy: Food[]; protein: Food[] } {
  const ok = STAPLES.filter((f) => suits(f, p) && !['drink', 'alcohol'].includes(f.cat))
  const by = (k: (f: Food) => number) => [...ok].sort((a, b) => k(b) - k(a)).slice(0, 8)
  return { energy: by((f) => (['grain', 'fruit', 'nuts', 'veg'].includes(f.cat) ? (f.per.kcal * f.grams) / 100 : 0)), protein: by((f) => (f.per.protein * f.grams) / 100) }
}
export const minorOf = isMinor

// ---- foods the user made or scanned ------------------------------------------------------------------
export const CATS: FoodCat[] = ['fruit', 'veg', 'beans', 'nuts', 'grain', 'protein', 'fish', 'dairy', 'fat', 'meal', 'snack', 'sweet', 'sauce', 'drink', 'alcohol']
const num = (v: unknown, max: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : undefined)
const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
export function cleanNutri(v: unknown): Nutri | undefined {
  if (!obj(v)) return undefined
  const kcal = num(v.kcal, 950), protein = num(v.protein, 100), carbs = num(v.carbs, 100) ?? 0, fat = num(v.fat, 100) ?? 0
  if (kcal === undefined || protein === undefined) return undefined
  const o: Nutri = { kcal, protein, carbs, fat }
  for (const [k, max] of [['fiber', 100], ['sugar', 100], ['sat', 100], ['sodium', 40000]] as const) { const n = num(v[k], max); if (n !== undefined) o[k] = n }
  return o
}
export function cleanUserFood(v: unknown): Food | undefined {
  if (!obj(v) || typeof v.id !== 'string' || typeof v.name !== 'string' || !v.name.trim()) return undefined
  const per = cleanNutri(v.per), grams = num(v.grams, 5000)
  if (!per || !grams) return undefined
  return {
    id: v.id.slice(0, 60), name: v.name.slice(0, 80), cat: CATS.includes(v.cat as FoodCat) ? (v.cat as FoodCat) : 'meal', portion: typeof v.portion === 'string' && v.portion ? v.portion.slice(0, 40) : '1 portion', grams, per,
    ...(v.whole === true ? { whole: true } : {}), ...(v.goodFat === true ? { goodFat: true } : {}), ...(v.milky === true ? { milky: true } : {}), ...(typeof v.kind === 'string' ? { kind: v.kind.slice(0, 20) } : {}),
    ...(typeof v.code === 'string' && /^\d{8,14}$/.test(v.code) ? { code: v.code } : {}), ...(v.off === true ? { off: true } : {}), ...(num(v.at, 1e14) !== undefined ? { at: v.at as number } : {}), ...(num(v.pack, 1e5) !== undefined ? { pack: v.pack as number } : {}), ...(v.fixed === true ? { fixed: true } : {}), ...(v.noSize === true ? { noSize: true as const } : {}), ...(v.noKcal === true ? { noKcal: true as const } : {}),
    ...(Array.isArray(v.has) ? { has: v.has.filter((x): x is string => typeof x === 'string').slice(0, 40).map((x) => x.slice(0, 40)) } : {}),
  }
}
