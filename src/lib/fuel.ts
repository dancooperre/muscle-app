import { FOODS, type Food } from '../data/foods'
import { dayOf, eaten, fiberTarget, PRODUCE_TARGET, type Eaten, type FoodState } from './food'
import { safeLines, type Allergic } from './allergens'
import { entryFor, STAPLES, suits } from './foods'
import type { Profile } from './types'
import { addDays, parseYmd, ymd } from './week'

export interface DayGoal { kcal: number; protein: number }
export interface Fuel { total: number; protein: number; kcal: number; plants: number; /** easy week: only protein counts */ easy: boolean }
const part = (had: number, want: number) => (want > 0 ? Math.min(1, Math.max(0, had / want)) : 1)

/** 0 to 100. It only ever fills up: eating more than the target adds nothing, and takes nothing away. */
export function fuel(had: Required<Eaten>, goal: DayGoal, easy = false): Fuel {
  if (easy) { const p = part(had.protein, goal.protein) * 100; return { total: Math.round(p), protein: p, kcal: 0, plants: 0, easy } }
  const protein = part(had.protein, goal.protein) * 50, kcal = part(had.kcal, goal.kcal) * 30
  const plants = part(had.produce, PRODUCE_TARGET) * 10 + part(had.fiber, fiberTarget(goal.kcal)) * 10
  return { total: Math.round(protein + kcal + plants), protein, kcal, plants, easy }
}
export const ON_TARGET = 80
export const isEasy = (f: FoodState, date: string): boolean => !!f.easyUntil && date <= f.easyUntil

// ---- what to eat next --------------------------------------------------------------------------------
const list = (xs: string[]) => (xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}`)
const tryIt = (xs: string[]) => (xs.length ? ` Try ${list(xs)}.` : '')
const said = (f: Food) => f.name.replace(/,.*$/, '').toLowerCase()
/** The one thing that fills the ring most. `day` rotates the ideas so it is not always the same food. */
export function nextBite(had: Required<Eaten>, goal: DayGoal, p: Partial<Profile>, o: { easy?: boolean; shake?: boolean; day?: number } = {}): { text: string; foods: Food[] } | undefined {
  const x = fuel(had, goal, o.easy)
  if (x.total >= 99) return undefined
  const turn = <T>(a: T[]) => { const k = a.length ? (o.day ?? 0) % a.length : 0; return [...a.slice(k), ...a.slice(0, k)] }
  const pool = STAPLES.filter((f) => suits(f, p) && !f.milky)
  const uniq = (a: Food[]) => a.filter((f, i) => a.findIndex((g) => said(g) === said(f) || (g.cat === f.cat && a.some((h) => h.cat !== f.cat))) === i).slice(0, 2)
  const needP = Math.ceil(goal.protein - had.protein), needK = goal.kcal - had.kcal
  const lost = { p: o.easy ? 100 - x.protein : 50 - x.protein, k: o.easy ? 0 : 30 - x.kcal, v: o.easy ? 0 : 20 - x.plants }
  if (needP >= 5 && lost.p >= Math.max(lost.k, lost.v)) {
    const foods = uniq(turn(pool.filter((f) => (f.per.protein * f.grams) / 100 >= 12)))
    return { text: `You need ${needP} g more protein.${tryIt([...foods.map(said), ...(o.shake ? ['your shake'] : [])])}`, foods }
  }
  if (lost.v >= lost.k) {
    const foods = uniq(turn(pool.filter((f) => ['fruit', 'veg', 'beans'].includes(f.cat) && (f.per.fiber ?? 0) >= 2)))
    return { text: `Fruit, vegetables and fiber are next.${tryIt(foods.map(said))}`, foods }
  }
  const lean = p.goal === 'cut' || p.goal === 'same'
  const foods = uniq(turn(pool.filter((f) => (lean ? ['fruit', 'beans', 'protein'].includes(f.cat) : ['nuts', 'grain'].includes(f.cat)) && (lean || (f.per.kcal * f.grams) / 100 >= 100))))
  return { text: `You have ${(Math.round(needK / 10) * 10).toLocaleString()} kcal left today.${tryIt(foods.map(said))}`, foods }
}

// ---- the week, not one day ---------------------------------------------------------------------------
export interface WeekDay { date: string; logged: boolean; fuel: number; on: boolean; had: Required<Eaten>; goal: DayGoal }
const somethingOn = (f: FoodState, date: string) => { const d = dayOf(f, date); return Object.keys(d.meals).length + d.log.length > 0 }
export function weekOf(f: FoodState, today: string, goal: (date: string) => DayGoal, n = 7): WeekDay[] {
  return Array.from({ length: n }, (_, k) => {
    const date = ymd(addDays(parseYmd(today), k - n + 1)), had = eaten(dayOf(f, date)), g = goal(date), t = fuel(had, g, isEasy(f, date)).total
    return { date, logged: somethingOn(f, date), fuel: t, on: t >= ON_TARGET, had, goal: g }
  })
}
/** Monday to Sunday, up to today. */
export const onTarget = (days: WeekDay[]): string => `This week: ${days.filter((d) => d.on).length} of ${days.length} ${days.length === 1 ? 'day' : 'days'} on target.`

export const SPREAD_MAX = 250
/** After a low day, an offer to add a little to the next days. Never the other way round after a big day. */
export function spreadOffer(f: FoodState, today: string, yesterday: WeekDay, p: Pick<Profile, 'goal'>): { kcal: number; days: number } | undefined {
  if (p.goal === 'cut' || !yesterday.logged || isEasy(f, today) || isEasy(f, yesterday.date) || f.seen.spread === today || extraFor(f, today)) return undefined
  const short = yesterday.goal.kcal - yesterday.had.kcal
  if (short < yesterday.goal.kcal * 0.15) return undefined
  const days = Math.min(4, Math.ceil(short / SPREAD_MAX))
  return { days, kcal: Math.min(SPREAD_MAX, Math.round(short / days / 10) * 10) }
}
export function extraFor(f: FoodState, date: string): number {
  if (!f.extra) return 0
  const n = Math.round((parseYmd(date).getTime() - parseYmd(f.extra.from).getTime()) / 864e5)
  return n >= 0 && n < f.extra.days ? Math.min(SPREAD_MAX, f.extra.kcal) : 0
}
/** Very little food for three finished days in a row. Kind words only, and not again for two weeks. */
export function careNote(f: FoodState, today: string, days: WeekDay[]): boolean {
  const last = days.filter((d) => d.date < today).slice(-3)
  const seen = f.seen.care
  if (seen && today < ymd(addDays(parseYmd(seen), 14))) return false
  return last.length === 3 && last.every((d) => d.logged && d.had.kcal < d.goal.kcal * 0.5)
}

// ---- one tip a day --------------------------------------------------------------------------------------
export interface Tip { title: string; lines: string[] }
/** Tied to what they did. Nothing useful to say means no tip. */
export function dailyTip(f: FoodState, today: string, days: WeekDay[], p: Pick<Profile, 'goal' | 'appetite' | 'dairyFree'> & Allergic): Tip | undefined {
  if (f.tipsOff || f.seen.tip === today) return undefined
  const past = days.filter((d) => d.date < today && d.logged), last3 = past.slice(-3)
  const run = (g: (d: WeekDay) => boolean) => last3.length === 3 && last3.every(g)
  if (run((d) => d.had.protein < d.goal.protein * 0.8)) return { title: 'Protein was low 3 days in a row. Here are 3 quick fixes.', lines: safeLines([p.dairyFree || p.allergies?.includes('milk') ? 'Add a pea protein or soy milk shake.' : 'Add a tub of Greek yogurt.', 'Start with the protein on your plate.', 'Keep canned tuna, eggs or beans at home.', 'Cook extra chicken or lentils, so there is some for tomorrow.', 'Have your shake every day this week.'], p).slice(0, 3) }
  if (p.goal !== 'cut' && run((d) => d.had.kcal < d.goal.kcal * 0.85)) return { title: 'You have been a bit under your calories.', lines: safeLines(['Drink some of them: a shake takes less room than a meal.', 'Add a spoon of olive oil or peanut butter to food you already eat.', 'Add a spoon of olive oil to food you already eat.', p.appetite === 'small' ? 'Try five small meals instead of three big ones.' : 'Add one snack at the same time every day.'], p).filter((x, i, a) => !(x.startsWith('Add a spoon') && a[i - 1]?.startsWith('Add a spoon'))) }
  if (run((d) => d.had.produce < 3)) return { title: 'Fruit and vegetables were low 3 days in a row.', lines: safeLines(['Put a banana or berries in your shake.', 'Frozen vegetables count, and take 3 minutes.', 'Beans count too, and bring protein.', 'Add one more vegetable to dinner.'], p).slice(0, 3) }
  const y = days.find((d) => d.date === ymd(addDays(parseYmd(today), -1)))
  if (y?.on) return { title: 'Yesterday was on target. What made it work?', lines: ['Do the same breakfast again today.', 'Tap + and then "Yesterday again" to log it in one go.'] }
  return undefined
}
/** Alcohol after training: one plain fact, no scolding. */
export const ALCOHOL_FACT = 'A lot of alcohol after lifting slows muscle building, even with protein.'

export const allFoods = (f: FoodState): Food[] => [...f.products, ...FOODS]
export { entryFor }
