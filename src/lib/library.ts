import { AGES, STOPPED } from './rules'
import { modeOf, type Item, type LibShake, type Meal } from '../data/library'
import { namedIn, picky, safeFor } from './allergens'
import { animalIn, dietBlocks, isVegan } from './diet'
import { matchFood } from './recipe'
import { stemWord, words } from './foods'
import { qtyText } from './plain'
import { dislikesAny, isMinor } from './shakes'
import { cheapPoints, mealPrice, thrift } from './prices'
import type { FoodState } from './food'
import type { Profile, Units } from './types'
import { PREMADE } from '../data/mealtimes'
import { fmtAmount } from './units'

// ---- short and easy, or a project ---------------------------------------------------------------------------
/** Pre-made is a choice of its own, never "easy": easy still means cooking (Dan, December 29, 2026). */
export type Effort = 'premade' | 'easy' | 'medium' | 'hard'
export type Size = 'snack' | 'dessert' | 'regular' | 'large'
export const EFFORT: Record<Effort, { label: string; hint: string }> = {
  premade: { label: 'Pre-made', hint: 'comes ready, no cooking' }, easy: { label: 'Easy', hint: '15 minutes or less' }, medium: { label: 'Medium', hint: '16 to 35 minutes' }, hard: { label: 'Hard', hint: 'more than 35 minutes' },
}
export const SIZE: Record<Size, string> = { snack: 'Snacks', dessert: 'Desserts', regular: 'Regular meals', large: 'Larger meals' }
export const effortOf = (m: Pick<Meal, 'id' | 'mins'>): Effort => (PREMADE.has(m.id) ? 'premade' : m.mins <= 15 ? 'easy' : m.mins <= 35 ? 'medium' : 'hard')
export const LARGE_FROM = 600
export const sizeOf = (m: Pick<Meal, 'snack' | 'kcal' | 'dessert'>): Size => (m.dessert ? 'dessert' : m.snack ? 'snack' : m.kcal >= LARGE_FROM ? 'large' : 'regular')

// ---- who can have what ---------------------------------------------------------------------------------------
type Eater = Partial<Pick<Profile, 'age' | 'dairyFree' | 'eats' | 'dislikes' | 'goal' | 'budget' | 'allergies' | 'allergyOther'>>
const textOf = (d: Pick<Meal, 'name' | 'items' | 'lines'>): string => [d.name, ...(d.items?.map((i) => i[0]) ?? []), ...(d.lines ?? [])].join(' ')
const WORDS = new WeakMap<object, string[]>()
const wordsOf = (d: Pick<Meal, 'name' | 'items' | 'lines'>): string[] => { let w = WORDS.get(d); if (!w) WORDS.set(d, (w = [...new Set(words(textOf(d)))])); return w }
/** People also type an allergy as a food they do not want, so what a recipe contains counts too. */
const ALSO_CALLED: Record<string, string[]> = { dairy: ['dairy', 'milk', 'lactose'], wheat: ['wheat', 'gluten'], egg: ['egg'], soy: ['soy', 'soya'], fish: ['fish', 'seafood'], shellfish: ['shellfish', 'shrimp', 'seafood'], sesame: ['sesame'], peanut: ['peanut', 'nut'], treenut: ['nut', 'tree nut', 'treenut'] }
function disliked(d: Pick<Meal, 'name' | 'items' | 'lines' | 'contains'>, p: Eater): boolean {
  if (!p.dislikes?.trim()) return false
  const w = words(textOf(d)), pairs = w.slice(1).map((x, i) => `${w[i]} ${x}`)
  return dislikesAny(p.dislikes, [...w, ...pairs, ...d.contains.flatMap((c) => ALSO_CALLED[c] ?? [c])])
}
/** An allergy leaves out the whole recipe, also when one ingredient could be swapped: that is the safe choice. */
export const allergySafe = (d: Pick<Meal, 'name' | 'items' | 'lines' | 'contains' | 'steps'>, p: Eater): boolean => (!picky(p) && !STOPPED.length) || safeFor([d.name, ...(d.items?.map((i) => i[0]) ?? []), ...(d.lines ?? [])].join(' ; '), p, [...d.contains, ...namedIn(d.steps.join(' '))])
const POWDER = /protein powder|creatine/i
/** Swaps to show this person. Under 18 never one with protein powder, and never one they are allergic to. */
export const swapsFor = (list: string[], p: Eater): string[] => list.filter((s) => !(isMinor(p) && POWDER.test(s)) && safeFor(s.split(' → ')[1] ?? '', p))
/**
 * Swaps that make the same dish with another ingredient. A swap that is not here is not a real one (yeast is not melted
 * cheese, and "leave out" is no swap), so that dish is left out and people get one that fits as it is.
 * per 100 g: kcal and protein of the old and the new one (USDA). `g`: grams in one unit of the new one.
 */
const REAL: { from: RegExp; to: RegExp; name: string; old: [number, number]; new: [number, number]; g: Record<string, number>; adds?: string[] }[] = [
  { from: /greek yogurt/i, to: /soy yogurt/i, name: 'plain soy yogurt', old: [59, 10.2], new: [66, 4], g: { cup: 245 }, adds: ['soy'] },
  { from: /^2% milk/i, to: /soy milk/i, name: 'unsweetened soy milk', old: [50, 3.3], new: [33, 2.9], g: { cup: 244 }, adds: ['soy'] },
  { from: /^butter/i, to: /olive oil/i, name: 'olive oil', old: [717, 0.9], new: [884, 0], g: { tbsp: 13.5 } },
  { from: /grated parmesan/i, to: /nutritional yeast/i, name: 'nutritional yeast', old: [420, 28.4], new: [375, 50], g: { tbsp: 5 } },
  { from: /paneer/i, to: /extra-firm tofu/i, name: 'extra-firm tofu', old: [320, 20], new: [91, 10], g: { block: 397 }, adds: ['soy'] },
  { from: /(?:cottage cheese|ricotta)/i, to: /silken tofu/i, name: 'silken tofu', old: [84, 11], new: [55, 5], g: { block: 340 }, adds: ['soy'] },
  { from: /dry milk powder/i, to: /silken tofu/i, name: 'silken tofu', old: [362, 36], new: [55, 5], g: { block: 340 }, adds: ['soy'] },
  { from: /dry milk powder/i, to: /pea protein/i, name: 'pea protein powder', old: [362, 36], new: [385, 75], g: { scoop: 30 } },
  { from: /whey protein/i, to: /pea protein/i, name: 'pea protein powder', old: [400, 80], new: [385, 75], g: { scoop: 30 } },
  { from: /chocolate chips/i, to: /dairy-free chocolate/i, name: 'dairy-free dark chocolate chips', old: [540, 6], new: [540, 6], g: { cup: 170, tbsp: 11, same: 1 } },
  { from: /^honey/i, to: /maple syrup/i, name: 'maple syrup', old: [304, 0.3], new: [260, 0], g: { tbsp: 20, tsp: 6.7 } },
]
/** The recipe with every swap worked in: ingredients, allergens, calories and protein. Undefined when one is not a real swap. */
export function adapt<T extends Meal | LibShake>(d: T, swaps: readonly string[], p: Eater): T | undefined {
  if (!swaps.length || !d.items || swapsFor([...swaps], p).length < swaps.length) return undefined
  const items = [...d.items], adds: string[] = [], said: string[] = [], serves = 'serves' in d ? d.serves : 1
  let kcal = 0, protein = 0
  for (const s of swaps) {
    const [from, to = ''] = s.split(' → '), r = REAL.find((x) => x.from.test(from) && x.to.test(to)), k = r ? items.findIndex((i) => r.from.test(i[0])) : -1
    if (!r || k < 0 || items.some((i, j) => j !== k && r.from.test(i[0]))) return undefined
    const m = /^(?:(\d+) )?(?:(\d+)\/(\d+)|(\d+)) (cup|tbsp|tsp|blocks?|scoops?)\b/.exec(to), was = items[k]
    let next: Item
    if (m) {
      const n = Number(m[1] ?? 0) + (m[2] ? Number(m[2]) / Number(m[3]) : Number(m[4])), unit = m[5].replace(/s$/, ''), g = r.g[unit]
      if (!g) return undefined
      next = [r.name, n, unit, Math.round(n * g * 10) / 10]
    } else if (r.g.same) next = [r.name, was[1], was[2], was[3]]
    else return undefined
    kcal += (next[3] * r.new[0] - was[3] * r.old[0]) / 100; protein += (next[3] * r.new[1] - was[3] * r.old[1]) / 100
    items[k] = next; adds.push(...(r.adds ?? [])); said.push(`${next[0]} instead of ${was[0].replace(/,.*$/, '')}`)
  }
  const dk = Math.round(kcal / serves), dp = Math.round(protein / serves)
  const name = d.name.replace(/\bprotein shake\b/, 'plant protein shake')
  const out: T = { ...d, name, items, contains: [...new Set([...d.contains.filter((x) => x !== 'dairy'), ...adds])], kcal: d.kcal + dk, protein: d.protein + dp, swapped: said }
  if ('modes' in out && out.modes) out.modes = Object.fromEntries(Object.entries(out.modes).map(([k, [a, b]]) => [k, [a + dk, b + dp]])) as Meal['modes']
  // a name that promises cheese, or milk that is still in it, means it is another dish now
  return animalIn(`${name} ; ${items.map((i) => i[0]).join(' ; ')}`).includes('dairy') ? undefined : out
}
/** The meal as this person can have it: as written, or without dairy with real swaps. Undefined when it is not for them. */
export function mealFor(m: Meal, p: Eater): Meal | undefined {
  if (disliked(m, p) || !allergySafe(m, p)) return undefined
  if (!p.dairyFree || !m.contains.includes('dairy')) return m
  const out = adapt(m, m.diet?.dairy.swaps ?? [], p)
  return out && !disliked(out, p) && allergySafe(out, p) ? out : undefined
}
export const mealFits = (m: Meal, p: Eater): boolean => !!mealFor(m, p)
const BANDS: [string, number, number][] = [['9-13', 9, 13], ['14-18', 14, 18], ['19-50', 19, 50], ['51-65', 51, 65], ['65+', 65, 130]]
/** Shakes made for this age. Creatine, powder and caffeine are for adults only, whatever the list says. */
export const shakeFits = (s: LibShake, p: Eater): boolean => !!shakeFor(s, p)
/** The same for a shake. Vegans get it with plant milk, soy yogurt and maple syrup, which make the same shake. */
export function shakeFor(s: LibShake, p: Eater): LibShake | undefined {
  const age = p.age ?? 0
  if ((s.creatine && age < AGES.creatine) || (s.caffeine && age < AGES.caffeine) || (s.powder && age < 18)) return undefined
  if (!s.ages.some((b) => { const x = BANDS.find((y) => y[0] === b); return !!x && age >= (x[0] === '19-50' ? 18 : x[1]) && age <= x[2] })) return undefined
  const ok = (x: LibShake | undefined) => (x && !disliked(x, p) && allergySafe(x, p) ? x : undefined)
  if (isVegan(p) && dietBlocks(textOf(s), p, s.contains).length) return ok(adapt(s, s.vegan, p))
  return p.dairyFree && s.contains.includes('dairy') ? ok(adapt(s, s.dairyFree, p)) : ok(s)
}

// ---- "Other": what they made themselves teaches the app what they like ----------------------------------------
export interface Idea { id: string; text: string; at: number }
/** Words for a kind of food that are not in the recipes themselves. */
const THEMES: [RegExp, string[]][] = [
  [/mexic|taco|burrito|tex.?mex/i, ['Tex-Mex', 'Latin American']], [/latin|cuban|brazil|peru/i, ['Latin American']], [/\basian?\b/i, ['Chinese', 'Japanese', 'Korean', 'Southeast Asian']],
  [/thai|vietnam|indones|filipin|malay/i, ['Southeast Asian']], [/chin(?:a|ese)|stir.?fry|takeout/i, ['Chinese']], [/japan|sushi|ramen|teriyaki/i, ['Japanese']], [/korea|bibimbap|bulgogi/i, ['Korean']],
  [/india|curry|tikka|masala/i, ['Indian']], [/ital|pasta|pizza/i, ['Italian']], [/greek|mediterr/i, ['Mediterranean']], [/middle.?east|turk|leban|shawarma|kebab|falafel/i, ['Middle Eastern']],
  [/americ|burger|bbq|barbecue|diner/i, ['American', 'Southern']], [/south(?:ern)?\b|soul|cajun/i, ['Southern']], [/afric|moroc|ethiop/i, ['African']], [/polish|russia|ukrain|eastern/i, ['Eastern European']],
]
const FILLER = new Set(['the', 'and', 'with', 'some', 'for', 'more', 'food', 'foods', 'meal', 'meals', 'theme', 'night', 'made', 'add', 'added', 'something', 'like', 'want', 'recipe', 'recipes', 'idea', 'ideas', 'high', 'extra', 'from'].map(stemWord))
export const cuisinesIn = (text: string): string[] => [...new Set(THEMES.flatMap(([re, c]) => (re.test(text) ? c : [])))]
/** How well a recipe goes with something they typed: the kind of food, its name, then what is in it. */
export function match(m: Pick<Meal, 'name' | 'items' | 'lines'> & Partial<Pick<Meal, 'cuisine' | 'diet' | 'mins'>>, text: string): number {
  const name = words(m.name).map(stemWord), all = wordsOf(m).map(stemWord), c = words(m.cuisine ?? '').map(stemWord)
  let n = m.cuisine && cuisinesIn(text).includes(m.cuisine) ? 4 : 0
  for (const w of words(text).map(stemWord)) {
    if (w.length < 3 || FILLER.has(w)) continue
    n += c.includes(w) ? 4 : name.some((x) => x.startsWith(w)) ? 3 : all.some((x) => x.startsWith(w)) ? 1 : 0
  }
  if (/vegetarian|veggie|meat.?(?:less|free)|no meat/i.test(text) && m.diet?.veg.ok) n += 4
  if (/quick|fast|easy/i.test(text) && (m.mins ?? 99) <= 15) n += 2
  return n
}
/** Does what they made help their goal? Looked up on the phone, in plain words and without numbers. */
export function ideaHelp(text: string): string {
  const parts = text.split(/,|\band\b|\bwith\b|\+|&|\n/).map((x) => x.trim()).filter(Boolean).slice(0, 12)
  const foods = parts.flatMap((x) => matchFood(x) ?? [])
  const rich = foods.find((f) => f.per.protein >= 9 && f.per.protein * 4 >= f.per.kcal * 0.2)
  if (rich) return `Good one. The ${rich.name.replace(/,.*$/, '').toLowerCase()} gives you protein, which builds muscle.`
  if (foods.length) return 'Nice. Add a protein food to it, and it builds muscle too.'
  return 'Got it. We will look for food like this first.'
}

// ---- the list ------------------------------------------------------------------------------------------------
export interface Filter { q?: string; effort?: Effort; size?: Size; liked?: boolean }
export interface Taste extends Partial<Pick<FoodState, 'prices' | 'money'>> { likes: readonly string[]; hidden: readonly string[]; ideas: readonly Idea[] }
/** What fits this person, best first: what they search for, what they like, their goal, then their budget. */
export function pickMeals(list: readonly Meal[], p: Eater, t: Taste, f: Filter = {}): Meal[] {
  const mode = modeOf(p.goal), liked = list.filter((m) => t.likes.includes(m.id)), fromLikes = new Set(liked.map((m) => m.cuisine).filter(Boolean)), q = f.q?.trim(), cheap = thrift(p, t)
  return list.flatMap((m, i) => {
    const mine = t.hidden.includes(m.id) ? undefined : mealFor(m, p)
    if (!mine) return []
    if (f.effort && effortOf(m) !== f.effort) return []
    if (f.size && sizeOf(m) !== f.size) return []
    if (f.liked && !t.likes.includes(m.id)) return []
    const hit = q ? match(m, q) : 0
    if (q && !hit) return []
    const idea = Math.min(4, t.ideas.reduce((n, x) => Math.max(n, match(m, x.text)), 0))
    const n = hit * 20 + (t.likes.includes(m.id) ? 6 : 0) + idea * 1.5 + (fromLikes.has(m.cuisine) ? 1 : 0) + (m.fits?.includes(mode) ? 2 : 0) + cheapPoints(mealPrice(mine, t.prices), cheap) + (m.pic ? 1.5 : 0)
    return [{ m: mine, n, i }]
  }).sort((a, b) => b.n - a.n || a.i - b.i).map((x) => x.m)
}
/** A few for the Eat tab, other ones every day, never three of the same kitchen. */
export function mealsOfTheDay(sorted: readonly Meal[], day: number, n = 4): Meal[] {
  const pool = sorted.slice(0, 24), out: Meal[] = []
  for (let k = 0; k < pool.length && out.length < n; k++) {
    const m = pool[(k * 5 + day * 3) % pool.length]
    if (!out.includes(m) && out.filter((x) => x.cuisine === m.cuisine).length < 2) out.push(m)
  }
  return out
}

// ---- words on screen -------------------------------------------------------------------------------------------
export { qtyText }
/** "bananas, sliced" becomes "banana, sliced" when there is only one. */
const oneOf = (what: string) => what.replace(/^([^,(]*?)(tomato|potato)es\b/, '$1$2').replace(/\bleaves\b/, 'leaf').replace(/^([^,(]*?\w[^s\W])s(?=$|[,(])/, '$1')
/** "crumbled feta → leave out" in plain words. */
export const swapText = (s: string): string => {
  const [from, to = ''] = s.split(' → ')
  return `${from}: ${/^leave/.test(to) ? 'leave it out' : `use ${to.replace(/^((?:\d+ )?\d+\/\d+|\d+) (cup|can|block|scoop|clove|slice)\b/, (m, n: string, u: string) => (/^(?:1|\d+\/\d+)$/.test(n) ? m : `${n} ${u}s`))}`}`
}
/** Kitchen measures for US people, grams for the rest. `times` makes more servings. */
export function itemText([what, qty, unit, grams]: Item, units: Units, times = 1): string {
  const n = qty * times
  if (units === 'metric' && !['each', 'tbsp', 'tsp', 'clove', 'slice', 'stalk', 'pinch', 'scoop', 'can'].includes(unit)) return `${fmtAmount(Math.max(1, grams * times), 'g', 'metric')} ${what}`
  if (unit === 'each') return `${qtyText(n)} ${n > 1 ? what : oneOf(what)}`
  const many = n > 1 && ['cup', 'can', 'clove', 'slice', 'stalk', 'pack', 'scoop'].includes(unit) ? 's' : n > 1 && unit === 'pinch' ? 'es' : ''
  return `${qtyText(n)} ${unit}${many} ${what}`
}
export const stepText = (s: string, units: Units): string => s.replace(/(\d{3}) F\b/g, (_, f: string) => (units === 'metric' ? `${Number(f) < 200 ? Math.round((Number(f) - 32) / 1.8) : Math.round((Number(f) - 32) / 18) * 10} °C` : `${f} °F`))
const ALLERGY: Record<string, string> = { treenut: 'tree nuts', peanut: 'peanuts', egg: 'eggs' }
export const containsText = (list: string[]): string => (list.length ? `Contains ${list.map((x) => ALLERGY[x] ?? x).join(', ')}.` : 'None of the common allergens.')
/** The same recipe, bigger or lighter for their goal. Nobody under 18 gets a lighter one. */
export function goalTip(m: Meal, p: Eater, hide: boolean): string | undefined {
  const mode = modeOf(p.goal), v = m.modes?.[mode]
  if (!v || mode === 'lean' || (mode === 'cut' && isMinor(p)) || Math.abs(v[0] - m.kcal) < 40) return undefined
  const how = mode === 'gain' ? 'To gain more, use half again as much rice, pasta, bread or potato, and twice the oil, nuts or cheese.' : 'To lose fat, use half the rice, pasta, bread, potato and oil, and more vegetables.'
  return hide ? how : `${how} That is about ${v[0]} kcal and ${v[1]} g protein.`
}
/** What to buy, in grams, so the shopping list can add things up. */
export const toShop = (d: Pick<Meal, 'items' | 'lines'>, times = 1) => d.items ? d.items.map((i) => ({ name: i[0].replace(/,.*$/, ''), amount: Math.round(i[3] * times), unit: 'g' as const })) : (d.lines ?? []).map((name) => ({ name }))
