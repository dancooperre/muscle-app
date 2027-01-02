import type { Meal } from '../data/library'
import { ANY_TIME, BREAKFAST, MICROWAVE, NO_HEAT } from '../data/mealtimes'
import { ALL_TASTES } from '../data/tastes'
import { modeOf } from '../data/library'
import type { DayPlan } from './week'
import { addDays, parseYmd, weekKey, weekdayIndex, ymd } from './week'
import { logMeal, mealId, newId, type FoodState, type Meal as Slot, type ShopItem } from './food'
import { match, effortOf, mealFor, toShop } from './library'
import { isMinor } from './shakes'
import type { Amounts } from '../data/shakes'
import { cheapPoints, mealPrice, shakePrice, thrift } from './prices'
import { allCan, eatersOf, familyServings } from './family'
import type { Profile } from './types'

/**
 * The meal plan of a week (Dan, December 21, 2026): they say which days have more or less time to cook, then pick the
 * meals themselves or let the app choose. The app looks at allergies, how they eat, dislikes, stars and Xs, the time to
 * cook, the muscles of the day and what they already have left over. Everything here is plain functions.
 */
export interface MenuPick {
  id: string; name: string; /** one serving */ kcal: number; protein: number; mins: number
  /** servings they eat */
  n: number
  /** left over from this day, so there is nothing to cook or buy */
  left?: string
  /** they picked it themselves: "Choose for me" never changes it */
  mine?: true
}
export type MenuDay = Record<string, MenuPick>
export interface Menu { days: Record<string, MenuDay>; /** time to cook by weekday, 0 is Monday */ time: Record<string, CookTime>; /** no question about meals on Sundays */ off?: true
  /** what they can cook with. Nothing here means a full kitchen */ kitchen?: 'micro' | 'none'
  /** no shopping for the meals of these days: they have food, or someone else buys it */ noShop?: { from: string; to: string }
  /** they go without a meal plan on these days: nothing planned shows, and the plan itself is kept */ flow?: { from: string; to: string } }
/** Time to cook on a day. `none`: that day nothing goes on the stove. */
/** 'none' is a pre-made day. */
export type CookTime = 'none' | 'easy' | 'medium' | 'hard'
export type Kitchen = 'full' | 'micro' | 'none'
export const KITCHEN: Record<Kitchen, string> = { full: 'Full kitchen', micro: 'Microwave only', none: 'No kitchen' }
export const EMPTY_MENU: Menu = { days: {}, time: {} }
export const menuOf = (f: Pick<FoodState, 'menu'>): Menu => f.menu ?? EMPTY_MENU

// ---- following the plan, or not ------------------------------------------------------------------------------
/** They go without a meal plan on this day: they said so, or they stopped the Sunday question and planned nothing. */
export const flows = (m: Menu, date: string): boolean => (!!m.flow && date >= m.flow.from && date <= m.flow.to) || (!!m.off && !Object.entries(m.days).some(([d, x]) => d >= date && Object.keys(x).length > 0))
/** Follow the plan, or go without one from this day on. */
export function setFollow(m: Menu, on: boolean, today: string): Menu {
  const { flow: _, off: __, ...rest } = m
  return on ? rest : { ...m, flow: { from: today, to: ALWAYS } }
}
const words = (t: string): string[] => t.toLowerCase().split(/[^\p{L}\d]+/u).filter((w) => w.length > 2 && !/^(?:and|with|the|some|had|for)$/.test(w))
/** What they logged is the planned meal, also in fewer words: "chili" for "Turkey chili". */
export function sameDish(what: string, name: string): boolean {
  const said = words(what), has = new Set(words(name))
  return what === name || (said.length > 0 && said.every((w) => has.has(w)))
}
type Followed = Pick<FoodState, 'menu'> & Partial<Pick<FoodState, 'days'>>
/** Places where they ate something else than planned, as "date/slot". */
export const swapped = (f: Followed): string[] => Object.entries(menuOf(f).days).flatMap(([d, all]) => Object.entries(all).flatMap(([s, x]) => { const what = f.days?.[d]?.meals[s]?.what; return what && !sameDish(what, x.name) ? [`${d}/${s}`] : [] }))
/** The plan as it really goes: without the days they go without one, and without a meal they had something else for. Its leftovers are cooked fresh then. */
export function followed(f: Followed): Menu {
  const m = menuOf(f), out = new Set(swapped(f))
  if (!out.size && !m.flow) return m
  return tidy({ ...m, days: Object.fromEntries(Object.entries(m.days).filter(([d]) => !flows(m, d)).map(([d, all]) => [d, Object.fromEntries(Object.entries(all).filter(([s]) => !out.has(`${d}/${s}`)))])) })
}

export const COOK: Record<CookTime, { label: string; hint: string }> = { none: { label: 'Pre-made', hint: 'no cooking' }, easy: { label: 'Little', hint: 'up to 15 min' }, medium: { label: 'Some', hint: 'up to 35 min' }, hard: { label: 'Lots', hint: 'more than 35 min' } }
export const timeOn = (m: Menu, date: string): CookTime => m.time[weekdayIndex(parseYmd(date))] ?? 'medium'
type Kind = 'breakfast' | 'snack' | 'main'
export const kindOf = (slot: string): Kind => (/snack/i.test(slot) ? 'snack' : /breakfast/i.test(slot) ? 'breakfast' : 'main')
/** Minutes in the kitchen for one meal. The most time goes to dinner. */
export const kitchenOf = (m: Menu): Kitchen => m.kitchen ?? 'full'
/** 0 is no heat at all, 1 a microwave, 2 a stove or an oven. */
export const heatFor = (m: Pick<Meal, 'id'>): 0 | 1 | 2 => (NO_HEAT.has(m.id) ? 0 : MICROWAVE.has(m.id) ? 1 : 2)
/** The most a meal may need on this day. */
export const heatOn = (m: Menu, date: string): 0 | 1 | 2 => (m.kitchen === 'none' ? 0 : m.kitchen === 'micro' || timeOn(m, date) === 'none' ? 1 : 2)
export function capFor(slot: string, t: CookTime): number {
  if (t === 'easy' || t === 'none') return 15
  if (/dinner|main/i.test(slot)) return t === 'medium' ? 35 : 90
  return t === 'hard' ? 45 : /lunch/i.test(slot) ? 25 : 15
}
const fitsKind = (m: Meal, k: Kind): boolean => k === 'breakfast' ? BREAKFAST.has(m.id) : k === 'snack' ? m.snack || !!m.dessert : !m.snack && !m.dessert && !m.side && (!BREAKFAST.has(m.id) || ANY_TIME.has(m.id))

// ---- "Do you like most foods, or only some?" ------------------------------------------------------------------
type Eater = Partial<Pick<Profile, 'tastes' | 'foodsLiked'>>
const TASTE_OF = new WeakMap<object, string[]>()
/** The foods of our list that are in a meal. */
export function tastesIn(m: Pick<Meal, 'items' | 'lines' | 'name'>): string[] {
  let t = TASTE_OF.get(m)
  if (!t) { const parts = [m.name, ...(m.items?.map((i) => i[0]) ?? m.lines ?? [])]; TASTE_OF.set(m, (t = ALL_TASTES.filter((x) => parts.some((y) => x.re.test(y))).map((x) => x.id))) }
  return t
}
export const tasteFits = (m: Pick<Meal, 'items' | 'lines' | 'name'>, p: Eater): boolean => p.tastes !== 'some' || tastesIn(m).every((x) => p.foodsLiked?.includes(x))

// ---- choosing ------------------------------------------------------------------------------------------------
export interface PlanDay { date: string; focus: DayPlan['focus']; slots: Slot[]; /** the shake of that day, for the price */ shake?: Amounts }
export interface Choose { days: PlanDay[]; menu: Menu; meals: readonly Meal[]; p: Profile; food: Pick<FoodState, 'likes' | 'hidden' | 'ideas' | 'prices' | 'limit' | 'money' | 'family'>; /** another number gives another week */ seed?: number }
const CARBS = /\b(?:rice|pasta|spaghetti|noodles|orzo|potato(?:es)?|bread|buns?|pita|naan|tortillas?|oats|quinoa|couscous|bulgur|polenta|plantains?|beans)\b/i
export const hasCarbs = (m: Pick<Meal, 'items' | 'lines'>): boolean => (m.items?.map((i) => i[0]) ?? m.lines ?? []).some((x) => CARBS.test(x) && !/green beans|rice vinegar/i.test(x))
/** Legs and full body are the big muscles: those days use the most energy. */
export const isBigDay = (focus: PlanDay['focus']): boolean => focus === 'Legs' || focus === 'Lower' || focus === 'Full body'
const chance = (text: string): number => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return ((h >>> 0) % 1000) / 1000 }
/** Servings that come close to what this meal should give. Under 18 it is always one: they eat until they are full. */
export const portionFor = (m: Pick<Meal, 'kcal'>, slot: Slot, p: Pick<Profile, 'age'>): number => (isMinor(p) ? 1 : Math.min(2, Math.max(1, Math.round((slot.kcal / m.kcal) * 2) / 2)))
export const pickOf = (m: Meal, n: number, more: Partial<MenuPick> = {}): MenuPick => ({ id: m.id, name: m.name, kcal: m.kcal, protein: m.protein, mins: m.mins, n, ...more })
/** What fits this person at all, the way they can have it. */
export const menuPool = (meals: readonly Meal[], p: Profile, hidden: readonly string[]): Meal[] => meals.flatMap((m) => { const x = hidden.includes(m.id) ? undefined : mealFor(m, p); return x && tasteFits(x, p) ? [x] : [] })

const FRESH = new WeakMap<object, string[]>()
const fresh = (m?: Meal): string[] => { if (!m) return []; let l = FRESH.get(m); if (!l) FRESH.set(m, (l = (m.items ?? []).map((i) => i[0].replace(/,.*$/, '').toLowerCase()).filter((x) => !AT_HOME.test(x)))); return l }
/** Best first for one place in the week, without what is already in the days around it. */
export function rankFor(c: Choose, pool: readonly Meal[], day: PlanDay, slot: Slot, around: Record<string, MenuDay>): Meal[] {
  const k = kindOf(slot.name), mode = modeOf(c.p.goal), minor = isMinor(c.p), all = Object.values(around).flatMap((d) => Object.values(d)), here = Object.values(around[day.date] ?? {}).map((x) => x.id)
  const before = around[ymd(addDays(parseYmd(day.date), -1))] ?? {}, lately = new Set(Object.values(before).map((x) => c.meals.find((m) => m.id === x.id)?.cuisine).filter(Boolean))
  const sweets = all.filter((x) => c.meals.find((m) => m.id === x.id)?.dessert).length, cuisines = new Set(c.meals.filter((m) => c.food.likes.includes(m.id)).map((m) => m.cuisine).filter(Boolean))
  const cheap = thrift(c.p, c.food)
  // food they already buy this week: a shorter list, and less goes to waste
  const bought = new Set(all.flatMap((x) => fresh(c.meals.find((m) => m.id === x.id))))
  return pool.filter((m) => !here.includes(m.id)).map((m) => {
    const liked = c.food.likes.includes(m.id), times = all.filter((x) => x.id === m.id && !x.left).length, n = portionFor(m, slot, c.p)
    let s = (liked ? 5 : 0) + (cuisines.has(m.cuisine) ? 1 : 0) + Math.min(3, c.food.ideas.reduce((a, x) => Math.max(a, match(m, x.text)), 0)) + (m.fits?.includes(mode) ? 1.5 : 0) + (m.pic ? 0.5 : 0)
    s += cheapPoints(mealPrice(m, c.food.prices), cheap)
    s -= times * (k === 'main' ? 9 : 3) * (liked ? 0.6 : 1)
    s += 3 * Math.min(1.1, slot.protein ? (m.protein * n) / slot.protein : 1)
    if (!minor) s -= (5 * Math.abs(n * m.kcal - slot.kcal)) / Math.max(200, slot.kcal)
    if (k === 'main') { s += isBigDay(day.focus) ? (hasCarbs(m) ? 2.5 : -1) : day.focus !== 'Rest' && m.protein >= 40 ? 1 : 0; if (lately.has(m.cuisine)) s -= 1.5 }
    const needs = fresh(m)
    if (needs.length) s += (4 * needs.filter((x) => bought.has(x)).length) / needs.length
    if (m.dessert) s -= 2 + sweets * 3
    return { m, s: s + chance(`${m.id}${day.date}${slot.id}${c.seed ?? 0}`) * 3 }
  }).sort((a, b) => b.s - a.s || (a.m.id < b.m.id ? -1 : 1)).map((x) => x.m)
}
/** The meals for one place: right kind and time first, then what takes the least time. */
export function choicesFor(c: Choose, all: readonly Meal[], day: PlanDay, slot: Slot, around: Record<string, MenuDay>): Meal[] {
  const eaters = eatersOf(c.food, day.date, slot.id), theirs = all.filter((m) => allCan(m, eaters) && !m.side), most = heatOn(c.menu, day.date), can = theirs.filter((m) => heatFor(m) <= most), pool = can.length ? can : theirs
  const k = kindOf(slot.name), cap = capFor(slot.name, timeOn(c.menu, day.date)), kind = pool.filter((m) => fitsKind(m, k))
  // a pre-made day gets food that comes ready. When too little of it fits this person, other meals without a stove
  const ready = timeOn(c.menu, day.date) === 'none' ? kind.filter((m) => effortOf(m) === 'premade') : [], right = ready.length > 2 ? ready : kind, quick = right.filter((m) => m.mins <= cap)
  // someone who eats only a few foods gets those again, and at any time of the day, before anything they do not like
  const list = quick.length > 2 ? quick : right.length ? [...right].sort((a, b) => a.mins - b.mins).slice(0, Math.max(3, quick.length)) : [...pool].sort((a, b) => a.mins - b.mins).slice(0, 8)
  return rankFor(c, list, day, slot, around)
}
const KEEP_DAYS = 3 // cooked food keeps 3 to 4 days in the fridge (USDA)
/** Fill every empty place. What is already there stays. */
export function fillMenu(c: Choose): Menu {
  const pool = menuPool(c.meals, c.p, c.food.hidden), out: Record<string, MenuDay> = Object.fromEntries(c.days.map((d) => [d.date, { ...c.menu.days[d.date] }])), byId = new Map(pool.map((m) => [m.id, m]))
  const spare = (day: PlanDay, slot: Slot): MenuPick | undefined => {
    const k = kindOf(slot.name), t = timeOn(c.menu, day.date)
    if (eatersOf(c.food, day.date, slot.id).length) return undefined // a shared dinner is cooked fresh
    if (k === 'snack' || (k === 'main' && /dinner|main/i.test(slot.name) && t !== 'easy' && t !== 'none')) return undefined
    if (k === 'main' && t !== 'easy' && t !== 'none' && chance(`${day.date}${c.seed ?? 0}`) < 0.5) return undefined
    for (let b = 1; b <= KEEP_DAYS; b++) {
      const from = ymd(addDays(parseYmd(day.date), -b))
      for (const x of Object.values(out[from] ?? {})) {
        const m = byId.get(x.id)
        if (!m || x.left || !fitsKind(m, k) || m.mins <= 10) continue
        const again = Object.values(out).flatMap((d) => Object.values(d)).filter((y) => y.id === x.id && y.left === from), n = portionFor(m, slot, c.p)
        if (again.length >= (k === 'breakfast' ? 2 : 1) || Object.values(out[day.date]).some((y) => y.id === x.id) || x.n + again.reduce((a, y) => a + y.n, 0) + n > m.serves) continue
        return pickOf(m, n, { left: from })
      }
    }
    return undefined
  }
  for (const day of c.days) for (const slot of [...day.slots].sort((a, b) => Number(/dinner|main/i.test(b.name)) - Number(/dinner|main/i.test(a.name)))) {
    if (out[day.date][slot.id]) continue
    const old = spare(day, slot), best = old ? undefined : choicesFor(c, pool, day, slot, { ...c.menu.days, ...out })[0]
    if (old ?? best) out[day.date][slot.id] = old ?? pickOf(best!, portionFor(best!, slot, c.p))
  }
  return { ...c.menu, days: { ...c.menu.days, ...out } }
}
/** The same days without what the app chose. Their own picks stay. */
export const clearChosen = (m: Menu, dates: string[]): Menu => tidy({ ...m, days: Object.fromEntries(Object.entries(m.days).map(([d, x]) => [d, dates.includes(d) ? Object.fromEntries(Object.entries(x).filter(([, y]) => y.mine)) : x])) })
/** Leftovers need a day on which it was cooked. Without one they are cooked fresh. */
export function tidy(m: Menu): Menu {
  const days = Object.fromEntries(Object.entries(m.days).filter(([, d]) => Object.keys(d).length).map(([date, d]) => [date, Object.fromEntries(Object.entries(d).map(([s, x]) => {
    if (!x.left || Object.values(m.days[x.left] ?? {}).some((y) => y.id === x.id && !y.left)) return [s, x]
    const { left: _, ...fresh } = x
    return [s, fresh]
  }))]))
  return { ...m, days }
}
/** Put one meal in its place, or leave the place empty. Leftovers the app planned follow the new meal when there is enough of it. */
export function setPick(m: Menu, date: string, slot: string, next: MenuPick | undefined, serves = 1): Menu {
  const old = m.days[date]?.[slot], day = { ...m.days[date] }
  if (next) day[slot] = next
  else delete day[slot]
  let days = { ...m.days, [date]: day }
  if (old && next && old.id !== next.id && !old.left) {
    let room = serves - next.n
    days = Object.fromEntries(Object.entries(days).map(([d, x]) => [d, Object.fromEntries(Object.entries(x).map(([s, y]) => {
      if (y.left !== date || y.id !== old.id || y.mine || y.n > room) return [s, y]
      room -= y.n
      return [s, { ...next, n: y.n, left: date, mine: undefined }]
    }))]))
  }
  return tidy({ ...m, days })
}
/** Meals that no longer fit a new answer, and places that no longer exist, are filled again. Says how many changed. */
export function fixMenu(c: Choose): { menu: Menu; changed: number } {
  const ok = new Set(menuPool(c.meals, { ...c.p, tastes: 'most' }, c.food.hidden).map((m) => m.id)), liked = new Set(menuPool(c.meals, c.p, c.food.hidden).map((m) => m.id))
  const byId = new Map(c.meals.map((m) => [m.id, m]))
  // what someone at home can not have goes too, also when they picked it themselves
  const together = (date: string, slot: string, id: string): boolean => { const raw = byId.get(id); return !!raw && allCan(asEaten(raw, c.p), eatersOf(c.food, date, slot)) }
  let changed = 0
  const touched: PlanDay[] = [], days = { ...c.menu.days }
  for (const d of c.days) {
    const now = days[d.date]
    if (!now) continue
    const kept = Object.fromEntries(Object.entries(now).filter(([s, x]) => d.slots.some((y) => y.id === s) && ok.has(x.id) && together(d.date, s, x.id) && (x.mine || liked.has(x.id))))
    const gone = Object.keys(now).length - Object.keys(kept).length
    if (!gone) continue
    changed += gone; days[d.date] = kept
    touched.push(d)
  }
  return changed ? { changed, menu: tidy(fillMenu({ ...c, days: touched, menu: tidy({ ...c.menu, days }) })) } : { menu: c.menu, changed: 0 }
}

// ---- what it costs --------------------------------------------------------------------------------------------
export interface WeekCost { meals: number; shake: number; /** the portions of the people at home */ family: number; total: number; /** the part of the weekly limit for these days */ limit?: number; over: number }
/** Dollars for what they eat on these days, leftovers too, with the shake of each day. An estimate. */
export function weekCost(c: Choose, menu = c.menu): WeekCost {
  const byId = new Map(c.meals.map((m) => [m.id, m]))
  let meals = 0, shake = 0, family = 0
  for (const d of c.days) {
    for (const [slot, x] of Object.entries(menu.days[d.date] ?? {})) {
      const raw = byId.get(x.id), one = raw && mealPrice(asEaten(raw, c.p), c.food.prices)
      if (one) { meals += x.n * one; family += familyServings(c.food, d.date, slot) * one }
    }
    if (d.shake) shake += shakePrice(d.shake, c.food.prices)
  }
  const total = meals + family + shake, limit = c.food.limit ? (c.food.limit * c.days.length) / 7 : undefined
  return { meals, shake, family, total, limit, over: limit === undefined ? 0 : Math.max(0, total - limit) }
}
const asEaten = (m: Meal, p: Profile): Meal => mealFor(m, p) ?? m
export interface Cheaper { date: string; slot: Slot; from: MenuPick; to: Meal; n: number; saves: number }
/** A cheaper meal for one place that still fits the day, the time and what they can have, and is not in this week yet. */
function cheaperFor(c: Choose, pool: readonly Meal[], menu: Menu, day: PlanDay, slot: Slot, wide: boolean): Cheaper | undefined {
  const now = menu.days[day.date]?.[slot.id], raw = now && c.meals.find((m) => m.id === now.id)
  if (!now || !raw || now.left) return undefined
  const all = Object.values(menu.days).flatMap((d) => Object.values(d)), most = kindOf(slot.name) === 'main' ? 0 : 2, more = familyServings(c.food, day.date, slot.id), pays = (now.n + more) * (mealPrice(asEaten(raw, c.p), c.food.prices) ?? 0)
  const list = choicesFor({ ...c, menu }, pool, day, slot, menu.days).slice(0, wide ? 60 : 15).flatMap((m, rank) => {
    const n = portionFor(m, slot, c.p), saves = pays - (n + more) * (mealPrice(m, c.food.prices) ?? Infinity)
    return saves >= 0.4 && all.filter((x) => x.id === m.id).length <= most && (wide || m.protein * n >= Math.min(slot.protein, now.protein * now.n) * 0.7) ? [{ m, n, saves, s: saves - rank * (wide ? 0.02 : 0.08) }] : []
  }).sort((a, b) => b.s - a.s)
  return list[0] && { date: day.date, slot, from: now, to: list[0].m, n: list[0].n, saves: list[0].saves }
}
const DAY_NAME = new Intl.DateTimeFormat('en-US', { weekday: 'long' })
export const whenText = (w: Cheaper): string => `${DAY_NAME.format(parseYmd(w.date))}, ${w.slot.name.toLowerCase()}`
const byPrice = (c: Choose, menu: Menu) => c.days.flatMap((day) => day.slots.flatMap((slot) => {
  const x = menu.days[day.date]?.[slot.id], raw = x && !x.left && c.meals.find((m) => m.id === x.id)
  return x && raw ? [{ day, slot, x, usd: (x.n + familyServings(c.food, day.date, slot.id)) * (mealPrice(asEaten(raw, c.p), c.food.prices) ?? 0) }] : []
})).sort((a, b) => b.usd - a.usd)
export const swapIn = (menu: Menu, w: Cheaper, mine = false): Menu => setPick(menu, w.date, w.slot.id, pickOf(w.to, w.n, mine ? { mine: true } : {}), w.to.serves)
/** Cheaper meals in place of the dearest ones until the week is under their limit. What they picked themselves stays, and so does how much they eat. */
export function fitLimit(c: Choose, start: Menu): Menu {
  const pool = menuPool(c.meals, c.p, c.food.hidden)
  let menu = start
  for (const wide of [false, true]) for (const { day, slot, x } of byPrice(c, menu)) {
    if (!weekCost(c, menu).over) return menu
    const w = x.mine ? undefined : cheaperFor(c, pool, menu, day, slot, wide)
    if (w) menu = swapIn(menu, w)
  }
  return menu
}
/** When they are over: what to swap, the biggest savings first, also for meals they picked. */
export function swapIdeas(c: Choose, most = 3): Cheaper[] {
  if (!weekCost(c).over) return []
  const pool = menuPool(c.meals, c.p, c.food.hidden), used = new Set<string>()
  return byPrice(c, c.menu).slice(0, 10).flatMap(({ day, slot }) => cheaperFor(c, pool, c.menu, day, slot, false) ?? cheaperFor(c, pool, c.menu, day, slot, true) ?? []).sort((a, b) => b.saves - a.saves).filter((w) => !used.has(w.to.id) && used.add(w.to.id)).slice(0, most)
}

// ---- eating it -----------------------------------------------------------------------------------------------
/** Tick a planned meal: it takes the place of our estimate for that meal. Under 18 the estimate stays, and only the name is new. */
export function eatPick(f: FoodState, date: string, slot: Slot, x: MenuPick, p: Pick<Profile, 'age'>, at: number, plants?: { fiber: number; produce: number }): FoodState {
  const e = isMinor(p) ? { kcal: slot.kcal, protein: slot.protein, fiber: slot.fiber, produce: slot.produce } : { kcal: Math.round(x.kcal * x.n), protein: Math.round(x.protein * x.n), fiber: plants ? plants.fiber * x.n : slot.fiber, produce: plants ? plants.produce * x.n : slot.produce }
  return logMeal(f, date, slot.id, { ...e, what: x.name }, at)
}
export const servingsText = (n: number): string => (n === 1 ? '1 serving' : `${Math.floor(n)}${n % 1 ? ' 1/2' : ''} servings`)

// ---- shopping ------------------------------------------------------------------------------------------------
/** Servings to cook for one planned meal: what they and the people at home eat that day, and the leftovers planned from it. */
export function toCook(m: Menu, date: string, slot: string, f: Pick<FoodState, 'family'> = {}): number {
  const x = m.days[date]?.[slot]
  if (!x || x.left) return 0
  return Object.entries(m.days).flatMap(([d, all]) => Object.entries(all).map(([s, y]) => ({ d, s, y }))).filter(({ d, s, y }) => (d === date && s === slot) || (y.left === date && y.id === x.id)).reduce((n, { d, s, y }) => n + y.n + familyServings(f, d, s), 0)
}
/** Things most kitchens have. They come last on the list, so people look before they buy. */
export const AT_HOME = /^(?:salt|black pepper|ground |dried |garlic powder|onion powder|smoked paprika|paprika|chili powder|curry powder|garam masala|italian seasoning|bay leaves|baking |cornstarch|vanilla|.*seasoning|.*\boil$|.*vinegar$|cayenne|crushed red pepper|mustard seeds|sesame seeds|garlic$|butter$|.*mayonnaise|.*mustard|fish sauce|sriracha|.*masala|.*spice$|za'atar|saffron|kashmiri|sumac|.*soy sauce|.*tamari|hot sauce|ketchup|brown sugar|honey|maple syrup|all-purpose flour)/i
/** Grams of one egg, lime or onion, for things people buy by the piece. */
export function pieceGrams(meals: readonly Meal[]): Map<string, number> {
  const g = new Map<string, number>()
  for (const m of meals) for (const [what, qty, unit, grams] of m.items ?? []) if (unit === 'each' && grams / qty >= 1) { const k = what.replace(/,.*$/, '').toLowerCase(); g.set(k, Math.max(g.get(k) ?? 0, grams / qty)) }
  return g
}
/** They do not shop for this day. */
export const skipsShop = (m: Menu, date: string): boolean => !!m.noShop && date >= m.noShop.from && date <= m.noShop.to
export const ALWAYS = '9999-12-31'
export function menuNeeds(plan: Menu, meals: readonly Meal[], p: Profile, from: string, f: Partial<Pick<FoodState, 'family' | 'days'>> = {}): Omit<ShopItem, 'id'>[] {
  const m = followed({ menu: plan, days: f.days })
  const out = new Map<string, Omit<ShopItem, 'id'>>()
  for (const [date, d] of Object.entries(m.days)) if (date >= from && !skipsShop(m, date)) for (const [slot, x] of Object.entries(d)) {
    const raw = x.left ? undefined : meals.find((y) => y.id === x.id), meal = raw && (mealFor(raw, p) ?? raw)
    if (!meal) continue
    for (const i of toShop(meal, toCook(m, date, slot, f) / meal.serves)) {
      const was = out.get(i.name.toLowerCase()), amount = (i as { amount?: number }).amount
      out.set(i.name.toLowerCase(), was ? { ...was, ...(amount ? { amount: (was.amount ?? 0) + amount } : {}) } : { ...i, plan: true })
    }
  }
  const one = pieceGrams(meals)
  return [...out.values()].filter((x) => x.amount !== 0).map((x) => {
    const g = one.get(x.name.toLowerCase()), name = x.name[0].toUpperCase() + x.name.slice(1)
    return g && x.amount ? { ...x, name, unit: 'piece', amount: Math.ceil(x.amount / g - 0.05) || 1 } : { ...x, name }
  })
}
/** The meal plan's part of the shopping list. What they typed in, bought or took off stays as it was. `fresh` starts a new week. */
export function syncShopping(f: FoodState, needs: Omit<ShopItem, 'id'>[], fresh = false): FoodState {
  const own = f.shopping.filter((x) => !x.plan), old = f.shopping.filter((x) => x.plan && !(fresh && (x.done || x.gone)))
  const next = needs.flatMap((x): ShopItem[] => {
    const same = old.filter((y) => y.name.toLowerCase() === x.name.toLowerCase()), have = same.filter((y) => y.done || y.gone), mine = same.find((y) => y.set && !y.done && !y.gone), got = have.reduce((a, y) => a + (y.amount ?? 0), 0), open = same.find((y) => !y.done && !y.gone)
    if (f.pantry?.some((y) => y.toLowerCase() === x.name.toLowerCase())) return have // they always have it at home
    if (mine) return [...have, mine] // they typed how much they want
    if (have.length && (x.amount ?? 0) <= got) return have
    return [...have, { ...x, name: x.name.slice(0, 60), id: open?.id ?? newId(), ...(x.amount ? { amount: x.amount - got } : {}) }]
  })
  return { ...f, shopping: [...own, ...next].slice(-300) }
}

// ---- which days ----------------------------------------------------------------------------------------------
/** The days still ahead in this week, or all of the next one. Someone who starts on a Thursday gets Thursday to Sunday. */
export function menuDates(today: string, next: boolean): string[] {
  const start = next ? addDays(parseYmd(weekKey(parseYmd(today))), 7) : parseYmd(today), n = next ? 7 : 7 - weekdayIndex(start)
  return Array.from({ length: n }, (_, k) => ymd(addDays(start, k)))
}
export const hasMenu = (m: Menu, dates: string[]): boolean => dates.some((d) => Object.keys(m.days[d] ?? {}).length > 0)

// ---- saved data ----------------------------------------------------------------------------------------------
const DATE = /^\d{4}-\d{2}-\d{2}$/
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const num = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max
export function cleanMenu(v: unknown): Menu | undefined {
  if (!isObj(v)) return undefined
  const days: Menu['days'] = {}
  for (const [date, d] of Object.entries(isObj(v.days) ? v.days : {}).filter(([k]) => DATE.test(k)).sort().slice(-60)) {
    const day = Object.fromEntries(Object.entries(isObj(d) ? d : {}).flatMap(([s, x]): [string, MenuPick][] => isObj(x) && mealId(s) === s && s.length <= 30 && typeof x.id === 'string' && typeof x.name === 'string' && x.name && num(x.kcal, 5000) && num(x.protein, 500) && num(x.mins, 1000) && num(x.n, 10) && x.n
      ? [[s, { id: x.id.slice(0, 20), name: x.name.slice(0, 120), kcal: x.kcal as number, protein: x.protein as number, mins: x.mins as number, n: x.n as number, ...(typeof x.left === 'string' && DATE.test(x.left) ? { left: x.left } : {}), ...(x.mine === true ? { mine: true as const } : {}) }]] : []))
    if (Object.keys(day).length) days[date] = day
  }
  const time = Object.fromEntries(Object.entries(isObj(v.time) ? v.time : {}).filter(([k, t]) => /^[0-6]$/.test(k) && ['none', 'easy', 'medium', 'hard'].includes(t as string))) as Menu['time']
  const no = isObj(v.noShop) ? v.noShop : {}, flow = isObj(v.flow) ? v.flow : {}, date = (x: unknown): x is string => typeof x === 'string' && DATE.test(x)
  return { days, time, ...(v.off === true ? { off: true as const } : {}), ...(v.kitchen === 'micro' || v.kitchen === 'none' ? { kitchen: v.kitchen } : {}), ...(date(no.from) && date(no.to) ? { noShop: { from: no.from, to: no.to } } : {}), ...(date(flow.from) && date(flow.to) ? { flow: { from: flow.from, to: flow.to } } : {}) }
}
