import { AGES, STOPPED } from './rules'
import { modeOf, type Item, type LibShake, type Meal } from '../data/library'
import { hasAllergy, namedIn, safeFor } from './allergens'
import { matchFood } from './recipe'
import { stemWord, words } from './foods'
import { dislikesAny, isMinor } from './shakes'
import type { Profile, Units } from './types'
import { fmtAmount } from './units'

// ---- short and easy, or a project ---------------------------------------------------------------------------
export type Effort = 'easy' | 'medium' | 'hard'
export type Size = 'snack' | 'regular' | 'large'
export const EFFORT: Record<Effort, { label: string; hint: string }> = {
  easy: { label: 'Easy', hint: '15 minutes or less' }, medium: { label: 'Medium', hint: '16 to 35 minutes' }, hard: { label: 'Hard', hint: 'more than 35 minutes' },
}
export const SIZE: Record<Size, string> = { snack: 'Snacks', regular: 'Regular meals', large: 'Larger meals' }
export const effortOf = (m: Pick<Meal, 'mins'>): Effort => (m.mins <= 15 ? 'easy' : m.mins <= 35 ? 'medium' : 'hard')
export const LARGE_FROM = 600
export const sizeOf = (m: Pick<Meal, 'snack' | 'kcal'>): Size => (m.snack ? 'snack' : m.kcal >= LARGE_FROM ? 'large' : 'regular')

// ---- who can have what ---------------------------------------------------------------------------------------
type Eater = Partial<Pick<Profile, 'age' | 'dairyFree' | 'dislikes' | 'goal' | 'budget' | 'allergies' | 'allergyOther'>>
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
export const allergySafe = (d: Pick<Meal, 'name' | 'items' | 'lines' | 'contains' | 'steps'>, p: Eater): boolean => (!hasAllergy(p) && !STOPPED.length) || safeFor([d.name, ...(d.items?.map((i) => i[0]) ?? []), ...(d.lines ?? [])].join(' ; '), p, [...d.contains, ...namedIn(d.steps.join(' '))])
const POWDER = /protein powder|creatine/i
/** Swaps to show this person. Under 18 never one with protein powder, and never one they are allergic to. */
export const swapsFor = (list: string[], p: Eater): string[] => list.filter((s) => !(isMinor(p) && POWDER.test(s)) && safeFor(s.split(' → ')[1] ?? '', p))
/** Dairy-free people only see what is dairy-free, or what has a swap for every bit of dairy. */
export function mealFits(m: Meal, p: Eater): boolean {
  if (disliked(m, p) || !allergySafe(m, p)) return false
  if (!p.dairyFree || !m.contains.includes('dairy')) return true
  return !!m.diet && m.diet.dairy.swaps.length > 0 && swapsFor(m.diet.dairy.swaps, p).length === m.diet.dairy.swaps.length
}
const BANDS: [string, number, number][] = [['9-13', 9, 13], ['14-18', 14, 18], ['19-50', 19, 50], ['51-65', 51, 65], ['65+', 65, 130]]
/** Shakes made for this age. Creatine, powder and caffeine are for adults only, whatever the list says. */
export function shakeFits(s: LibShake, p: Eater): boolean {
  const age = p.age ?? 0
  if ((s.creatine && age < AGES.creatine) || (s.caffeine && age < AGES.caffeine) || (s.powder && age < 18)) return false
  if (!s.ages.some((b) => { const x = BANDS.find((y) => y[0] === b); return !!x && age >= (x[0] === '19-50' ? 18 : x[1]) && age <= x[2] })) return false
  if (disliked(s, p) || !allergySafe(s, p)) return false
  return !p.dairyFree || !s.contains.includes('dairy') || (s.dairyFree.length > 0 && swapsFor(s.dairyFree, p).length === s.dairyFree.length)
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
  if (foods.length) return 'Nice. Add a protein food to it, such as chicken, eggs, beans or Greek yogurt, and it builds muscle too.'
  return 'Got it. We will look for food like this first.'
}

// ---- the list ------------------------------------------------------------------------------------------------
export interface Filter { q?: string; effort?: Effort; size?: Size; liked?: boolean }
export interface Taste { likes: readonly string[]; hidden: readonly string[]; ideas: readonly Idea[] }
/** What fits this person, best first: what they search for, what they like, their goal, then their budget. */
export function pickMeals(list: readonly Meal[], p: Eater, t: Taste, f: Filter = {}): Meal[] {
  const mode = modeOf(p.goal), liked = list.filter((m) => t.likes.includes(m.id)), fromLikes = new Set(liked.map((m) => m.cuisine).filter(Boolean)), q = f.q?.trim()
  return list.flatMap((m, i) => {
    if (t.hidden.includes(m.id) || !mealFits(m, p)) return []
    if (f.effort && effortOf(m) !== f.effort) return []
    if (f.size && sizeOf(m) !== f.size) return []
    if (f.liked && !t.likes.includes(m.id)) return []
    const hit = q ? match(m, q) : 0
    if (q && !hit) return []
    const idea = Math.min(4, t.ideas.reduce((n, x) => Math.max(n, match(m, x.text)), 0))
    const n = hit * 20 + (t.likes.includes(m.id) ? 6 : 0) + idea * 1.5 + (fromLikes.has(m.cuisine) ? 1 : 0) + (m.fits?.includes(mode) ? 2 : 0) + (p.budget === 'low' ? Math.max(0, 3 - m.cost) : 0) + (m.pic ? 1.5 : 0)
    return [{ m, n, i }]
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
const FRACTIONS: [number, string][] = [[0.125, '⅛'], [0.25, '¼'], [1 / 3, '⅓'], [0.375, '⅜'], [0.5, '½'], [0.625, '⅝'], [2 / 3, '⅔'], [0.75, '¾'], [0.875, '⅞']]
export function qtyText(n: number): string {
  const whole = Math.floor(n + 0.02), rest = n - whole
  if (rest < 0.03) return String(whole)
  const f = FRACTIONS.find(([v]) => Math.abs(v - rest) < 0.03)
  return f ? `${whole || ''}${f[1]}` : String(Math.round(n * 10) / 10)
}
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
