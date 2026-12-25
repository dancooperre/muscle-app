import { likesText } from './traintimes'
import { getExercise } from '../data/exercises'
import { INGREDIENT_LIST, SHAKES, shakeById, type Amounts } from '../data/shakes'
import { dietBlocks, dietText, hasDiet } from './diet'
import { avoidText, blockedBy, listed, picky, hasAllergy } from './allergens'
import { weekDays, type PlanSource } from './daytarget'
import { newId, type FoodState, type ShopItem } from './food'
import { GOAL_LABEL } from './nutrition'
import { isLoadable, loadableFor, stillLoads } from './loading'
import { hasLoad, programWeek, usable } from './program'
import type { Target } from './progress'
import type { PlannerState } from './planner'
import type { SessionLog } from './session'
import { isMinor, personalise, powderIn, recommend, swapIngredient, swapOptions, teenPowderOn, weOffer } from './shakes'
import { PHASE, phaseOf } from './season'
import { sportText, sportWork } from './sportplan'
import { targetsFor } from './tuning'
import type { Profile, Units } from './types'
import { parseYmd, weekKey } from './week'

/**
 * Almost everything on screen is worked out from the answers, so it changes with them. These are the things that were
 * saved earlier and would keep showing the old answer. Every change of the profile goes through `ripple`.
 * Workouts that were started, logs and records are never touched.
 */
export interface Saved extends PlanSource { units: Units; planner: PlannerState; food: FoodState; progress: Record<string, Target> }
type P = Partial<Profile>
type Out = Partial<Pick<Saved, 'sessions' | 'moves' | 'weeks' | 'planner' | 'food' | 'progress'>>

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const touched = (a: P, b: P, keys: (keyof Profile)[]) => keys.some((k) => !same(a[k], b[k]))
const LOADS = ['platesKg', 'dumbbellsKg', 'kettlebellsKg'] as const
const KIT: (keyof Profile)[] = ['equipment', 'gear', 'injuries', ...LOADS]
const TIMES: (keyof Profile)[] = ['warmupMins', 'workoutMins', 'cooldownMins']
const DAYS: (keyof Profile)[] = ['daysPerWeek', 'availableDays', 'level', 'goal']
const TRAINING: (keyof Profile)[] = [...KIT, ...TIMES, ...DAYS, 'focus', 'weightKg', 'sex', 'age', 'sport']
const TASTE: (keyof Profile)[] = ['dairyFree', 'eats', 'dislikes', 'allergies', 'allergyOther', 'age', 'teenPowder']
const PICKS: (keyof Profile)[] = [...TASTE, 'goal', 'appetite', 'budget', 'level']

const known = (id: string) => { try { return !!getExercise(id) } catch { return false } }
const loadout = (p: P, units: Units) => ({ units, platesKg: p.platesKg ?? [], dumbbellsKg: p.dumbbellsKg ?? [], kettlebellsKg: p.kettlebellsKg ?? [] })
/** A list they put together themselves stays, as long as they can still do and load all of it. */
function ownStillFits(s: SessionLog, p: P, units: Units): boolean {
  const o = { loadout: loadout(p, units) }
  return s.exercises.every((e) => {
    if (!known(e.exId)) return true
    const x = getExercise(e.exId), kgs = loadableFor(x.equipment, o.loadout)
    return x.custom || (usable(x, { equipment: p.equipment ?? [], gear: p.gear, injuries: p.injuries ?? [] }) && hasLoad(x, o) && e.plan.every((y) => isLoadable(kgs, y.kg)))
  })
}

/** Things still to buy that they can no longer have become what replaces them. Ticked ones are already in the kitchen. */
function freshShopping(list: ShopItem[], before: P, after: P): ShopItem[] {
  return list.map((it) => {
    const x = it.done ? undefined : INGREDIENT_LIST.find((y) => y.name.toLowerCase() === it.name.toLowerCase())
    if (!x || weOffer(x, after) || !weOffer(x, before)) return it
    const to = swapOptions(x.id, after).find((y) => weOffer(y, after))
    if (!to) return it
    const per = Object.values(swapIngredient({ [x.id]: 1 }, x.id, to.id))[0]
    return { ...it, name: to.name, unit: to.unit, ...(it.amount ? { amount: x.unit === to.unit ? it.amount : Math.round(it.amount * per) } : {}) }
  })
}

const mayHarm = (x: { name: string; food?: string }, f: FoodState, p: P): string[] => { const r = f.recipes.find((y) => y.id === x.food); const text = r ? `${x.name} ; ${r.items.map((i) => i.name).join(' ; ')}` : x.name, has = f.products.find((y) => y.id === x.food)?.has; return [...blockedBy(text, p, has), ...dietBlocks(text, p, has)] }
function freshFood(s: Saved, before: P, after: P, today: string): FoodState {
  let f = s.food
  if (touched(before, after, TASTE)) f = { ...f, shopping: freshShopping(f.shopping, before, after) }
  if (touched(before, after, ['allergies', 'allergyOther', 'eats']) && picky(after)) {
    // food planned for today or later that they can not have comes off the plan. What they ate stays.
    const planned = Object.fromEntries(Object.entries(f.planned).map(([d, l]) => [d, d < today ? l : l.filter((x) => !mayHarm(x, f, after).length)]).filter(([, l]) => l.length))
    if (!same(planned, f.planned)) f = { ...f, planned }
  }
  if (!f.shake) return f
  const key = weekKey(parseYmd(today)), week = programWeek(s.programStart ?? key, key), stage = s.tuning?.stage?.id
  const was = recommend(before, week, stage).id, now = recommend(after, week, stage).id
  // they just put powder in this shake, and that is how we know they use it: it stays the shake they are making
  const adding = !teenPowderOn(before) && teenPowderOn(after) && powderIn(f.shake.amounts) > 0
  if (was !== now && f.shake.from === was && !adding) {
    // they were on the shake we picked, so they get the new pick. Their own version of the old one is kept as a favourite.
    const mine = !sameAmounts(f.shake.amounts, personalise(shakeById(was)!.amounts, before).amounts)
    const name = `My ${SHAKES.find((x) => x.id === was)!.name}`
    return { ...f, shake: undefined, ...(mine ? { favs: [...f.favs, { id: newId(), name, amounts: f.shake.amounts }] } : {}) }
  }
  return touched(before, after, TASTE) ? { ...f, shake: { ...f.shake, amounts: personalise(f.shake.amounts, after).amounts } } : f
}
const sameAmounts = (a: Amounts, b: Amounts) => Object.keys({ ...a, ...b }).every((k) => Math.abs((a[k] ?? 0) - (b[k] ?? 0)) < 0.01)

export function ripple(s: Saved, before: P, after: P, today: string): Out {
  const out: Out = {}
  if (touched(before, after, TRAINING)) {
    const kept = Object.entries(s.sessions).filter(([, x]) => x.started !== false || (x.pick === 'own' && ownStillFits(x, after, s.units)))
    if (kept.length < Object.keys(s.sessions).length) out.sessions = Object.fromEntries(kept)
  }
  if (touched(before, after, [...LOADS])) {
    // the next weight must be one they can load today
    const o = loadout(after, s.units)
    out.progress = Object.fromEntries(Object.entries(s.progress).map(([id, t]) => {
      const kg = known(id) ? stillLoads(loadableFor(getExercise(id).equipment, o), t.kg) : t.kg
      return [id, kg === t.kg ? t : { kg, reps: t.reps }]
    }))
  }
  if (touched(before, after, DAYS)) {
    // a workout moved for the old week may not exist in the new one
    const kept = Object.entries(s.moves).filter(([from, to]) => from < today && to < today)
    if (kept.length < Object.keys(s.moves).length) out.moves = Object.fromEntries(kept)
  }
  if (touched(before, after, ['availableDays'])) {
    // days off picked on a Sunday were for the old days
    const key = weekKey(parseYmd(today))
    out.weeks = Object.fromEntries(Object.entries(s.weeks).map(([k, w]) => [k, k >= key ? { ...w, rest: undefined } : w]))
  }
  if (touched(before, after, TIMES)) {
    const slots = Object.fromEntries(Object.entries(s.planner.slots).map(([d, x]) => { const y = { ...x }; if (d >= today) delete y.mins; return [d, y] }))
    if (!same(slots, s.planner.slots)) out.planner = { ...s.planner, slots }
  }
  if (touched(before, after, PICKS)) { const food = freshFood(s, before, after, today); if (food !== s.food) out.food = food }
  return out
}

/** What a new answer did, in plain words, for the card after saving. */
export function whatChanged(a: Saved & { profile: Profile }, b: Saved & { profile: Profile }, today: string): string[] {
  const out: string[] = [], p = a.profile, q = b.profile, key = weekKey(parseYmd(today))
  const ta = targetsFor(p, a.tuning, today), tb = targetsFor(q, b.tuning, today), quiet = isMinor(q) || !!b.food.hideNumbers
  if (p.goal !== q.goal) out.push(`Goal: ${GOAL_LABEL[q.goal]}.`)
  if (ta.kcal !== tb.kcal) out.push(quiet ? `Your daily food goal went ${tb.kcal > ta.kcal ? 'up' : 'down'} a little.` : `Calories: ${ta.kcal.toLocaleString()} to ${tb.kcal.toLocaleString()} a day.`)
  if (ta.protein !== tb.protein) out.push(quiet ? 'Your protein goal moved with it.' : `Protein: ${ta.protein} to ${tb.protein} g a day.`)
  // a normal week, without its holidays
  const week = (s: Saved, x: Profile) => weekDays({ ...s, planner: { ...s.planner, holidays: { off: [] } } }, x, key, today).days.map((d) => (d.focus === 'Rest' ? '' : (d.label ?? d.focus)))
  const wa = week(a, p), wb = week(b, q), n = (w: string[]) => w.filter(Boolean).length
  if (!same(wa, wb)) out.push(n(wa) === n(wb) ? 'Your workout days are new. See the week on the Plan tab.' : `Workouts: ${n(wa)} to ${n(wb)} a week.`)
  if (touched(p, q, [...KIT, ...TIMES, 'focus', 'level'])) out.push('Your next workouts fit the new answer: exercises, sets, weights and time.')
  if (touched(p, q, ['trainTimes'])) out.push(`${likesText(q.trainTimes)} Times you picked yourself stay.`)
  const lead = q.sport?.lead, moved = !!q.sport && lead !== p.sport?.lead
  if (moved) out.push(lead ? `Your plan now puts ${lead} first. Your days stay the same.` : 'Your plan is back to the normal mix for your sport.')
  else if (sportWork(q) && !same(sportWork(p), sportWork(q))) out.push(`Your workouts now put first what ${sportText(q.sport)} needs.`)
  else if (sportWork(p) && !sportWork(q)) out.push('Your workouts no longer follow your sport.')
  const phase = (x: Profile) => (x.sport?.on ? phaseOf(x.sport, today) : undefined), now = phase(q)
  if (now && now !== phase(p)) out.push(`${PHASE[now].label}: ${now === 'in' ? 'your workouts are shorter now, at the same weight.' : 'your workouts are the full size again.'} Your days stay the same.`)
  const w = programWeek(b.programStart ?? key, key), sa = recommend(p, w, a.tuning?.stage?.id).id, sb = recommend(q, w, b.tuning?.stage?.id).id
  if (sa !== sb) out.push(`Your shake: ${shakeById(sb)!.name}.`)
  if (touched(p, q, ['eats'])) out.push(hasDiet(q) ? `Shakes, meals, snacks and tips now leave out ${dietText(q)}.` : 'Shakes, meals, snacks and tips now use every kind of food.')
  if (touched(p, q, ['allergies', 'allergyOther'])) out.push(hasAllergy(q) ? `Shakes, meals and tips now leave out ${avoidText(q)}. Always check the label too.` : 'No allergies now, so all shakes, meals and tips are back.')
  if (touched(p, q, ['allergies', 'allergyOther', 'eats'])) {
    const gone = Object.entries(a.food.planned).filter(([d]) => d >= today).flatMap(([, l]) => l.map((x) => x.name)).filter((n) => !Object.entries(b.food.planned).some(([d, l]) => d >= today && l.some((x) => x.name === n)))
    if (gone.length) out.push(`Taken off your food plan: ${listed([...new Set(gone)])}.`)
  }
  if (touched(p, q, ['dairyFree', 'dislikes'])) out.push('Shakes, meal ideas and your shopping list leave out what you do not want.')
  if (touched(p, q, ['tastes', 'foodsLiked'])) out.push(q.tastes === 'some' ? 'Your meal plan stays with the foods you ticked.' : 'Your meal plan uses every kind of food you can have.')
  if (p.meals !== q.meals) out.push(`Your food is split over ${q.meals} meals.`)
  if (touched(p, q, ['remindMethods', 'remindCount', 'calendar'])) out.push('Your reminders follow the new answer.')
  else if (!same(wa, wb) && q.calendar && q.calendar !== 'none' && q.remindMethods?.includes('calendar')) out.push('Add your workouts to your calendar again, so it has the new days.')
  return out
}
