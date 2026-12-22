import { EXERCISES, getExercise } from '../data/exercises'
import { partOf } from '../data/parts'
import { MUSCLE_TABS, ranked, tabOf } from './picker'
import type { PlannerState } from './planner'
import { hasLoad, plan, shrinkSets, usable, type GenProfile, type PlannedExercise } from './program'
import type { Loadout } from './loading'
import type { Target } from './progress'
import { groupsOfMuscles, type Group } from './restdays'
import { isStarted, type SessionLog } from './session'
import type { Profile } from './types'
import { addDays, parseYmd, weekKey, weekdayIndex, ymd } from './week'

/**
 * "Do another workout": one workout a day is the plan, and people who want more can add one. It trains muscles that
 * did not work yet today, and never moves or replaces anything in the week.
 */

// ---- saved next to the day's own workout: "2026-12-22", then "2026-12-22#2" -----------------------------
export const sessionKey = (date: string, no = 1): string => (no > 1 ? `${date}#${no}` : date)
export const keyOf = (s: Pick<SessionLog, 'date' | 'no'>): string => sessionKey(s.date, s.no)
/** The extra workouts of one day, in order. */
export const extrasOn = (all: Record<string, SessionLog>, date: string): (SessionLog & { no: number })[] =>
  Object.values(all).filter((s): s is SessionLog & { no: number } => s.date === date && (s.no ?? 1) > 1).sort((a, b) => a.no - b.no)
const did = (s: SessionLog) => isStarted(s) && s.exercises.some((e) => e.sets.length > 0)

/** How many workouts one day may have in all. Children keep to their one plan, and teens and new lifters to two. */
export function dayCap(p: Pick<Profile, 'age' | 'level'>): number {
  if (p.age < 14) return 1
  if (p.age < 18 || p.level === 'new') return 2
  return p.level === 'beginner' ? 3 : 5
}
export const ORDINAL = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth']

export interface AnotherCtx {
  gp: GenProfile; loadout: Loadout; progress: Record<string, Target>; deload: boolean
  /** 2 for the second workout of the day */
  no: number
  /** exercises already done today */
  done: string[]
  /** muscle groups of a lift they logged without exercises */
  groups?: Group[]
  /** what is planned the day before and after */
  yesterday: Group[]; tomorrow: Group[]
}
export interface Another { planned: PlannedExercise[]; muscles: string[]; why: string }

const GROUP: Record<string, Group | undefined> = Object.fromEntries(MUSCLE_TABS.map((t) => [t.id, groupsOfMuscles(t.muscles)[0]]))
/** Bigger muscles first, core last, so the order of the day makes sense. */
const ORDER = ['chest', 'back', 'quads', 'hamstrings', 'glutes', 'shoulders', 'biceps', 'triceps', 'calves', 'core']

/** Different muscles than today, light on whatever trains tomorrow, and smaller every time. */
export function another(c: AnotherCtx): Another {
  const want = c.no > 2 || c.gp.level === 'new' ? 3 : 4
  const worked = new Set(c.done.map(tabOf)), today = new Set([...(c.groups ?? []), ...groupsOfMuscles(c.done.flatMap((id) => getExercise(id).primary))])
  // 0 = rested, 1 = trains the day before or after, 2 = its bigger muscles worked today
  const near = (t: string) => { const g = GROUP[t]; return !!g && (c.tomorrow.includes(g) || c.yesterday.includes(g)) }
  const fresh = ORDER.filter((t) => !worked.has(t) && !(GROUP[t] && c.groups?.includes(GROUP[t])))
  const tier = (t: string) => (GROUP[t] && today.has(GROUP[t]) ? 2 : near(t) ? 1 : 0), small = (t: string) => tier(t) > 0
  const tabs = [...[0, 1, 2].flatMap((n) => fresh.filter((t) => t !== 'core' && tier(t) === n)), 'core']
  const chosen: string[] = [], light = new Set<string>()
  const take = (t: string): boolean => {
    const other = (id: string) => !chosen.some((x) => tabOf(x) === t && partOf(getExercise(x)) === partOf(getExercise(id)))
    // a muscle that is not fully rested gets a small exercise and fewer sets
    const e = ranked(t, c.gp, c.loadout).find((x) => usable(x, c.gp) && hasLoad(x, { loadout: c.loadout }) && !c.done.includes(x.id) && !chosen.includes(x.id) && other(x.id) && !(small(t) && x.big))
    if (!e) return false
    chosen.push(e.id)
    if (small(t)) light.add(e.id)
    return true
  }
  for (const t of tabs) { if (chosen.length >= want) break; take(t) }
  // few muscles left: a second exercise for another part of the ones that are fresh
  for (const t of tabs) { if (chosen.length >= want) break; take(t) }
  const big = (id: string) => (getExercise(id).pattern === 'core' ? 2 : getExercise(id).big ? 0 : 1)
  const planned = chosen.sort((a, b) => big(a) - big(b)).map((id) => {
    const x = plan(EXERCISES.find((e) => e.id === id)!, c.gp, { focus: 'Full body', deload: c.deload, progress: c.progress, loadout: c.loadout })
    return light.has(id) || c.no > 2 || worked.has(tabOf(id)) ? shrinkSets([x], 'shrunk')[0] : x
  })
  const muscles = [...new Set(chosen.map((id) => MUSCLE_TABS.find((t) => t.id === tabOf(id))!.label))]
  const parts = [c.done.length || c.groups?.length ? 'These muscles did not do the main work yet today.' : 'These fit between the workouts around today.']
  if (light.size) parts.push('Muscles that are not fully rested get small exercises and 2 sets, so your next workout does not suffer.')
  if (c.no > 2) parts.push('Each extra workout is shorter, because you are more tired by now.')
  return { planned, muscles, why: parts.join(' ') }
}

export const MANY_SETS = 24
/** A kind word when the day gets long. Never a refusal below the cap. */
export function tiredNote(sets: number, no: number): string | undefined {
  if (no > 2) return `This would be workout ${no} today. Eat and drink something first, and stop when your reps drop.`
  return sets >= MANY_SETS ? `You already did ${sets} sets today. That is plenty, so only add more if you feel fresh.` : undefined
}

// ---- after 3 weeks in a row on the same day: "add it to my week?" -------------------------------------------
export const HABIT_WEEKS = 3
const ASK_AGAIN = 84
/** How many days a week may have a second workout planned. */
export const doubleCap = (p: Pick<Profile, 'age' | 'level'>): number => (p.age < 14 ? 0 : p.age < 18 || p.level === 'new' ? 1 : p.level === 'beginner' ? 2 : 5)
/** The weekday (0 = Monday) to ask about on Sunday, if there is one. */
export function habitDay(sessions: Record<string, SessionLog>, planner: Pick<PlannerState, 'doubles' | 'asked'>, p: Pick<Profile, 'age' | 'level'>, today: string): number | undefined {
  const on = planner.doubles ?? []
  if (on.length >= doubleCap(p)) return undefined
  const key = weekKey(parseYmd(today)), dates = new Set(Object.values(sessions).filter((s) => (s.no ?? 1) > 1 && did(s)).map((s) => s.date))
  return [0, 1, 2, 3, 4, 5, 6].find((d) => {
    const no = planner.asked[`double:${d}`]
    if (on.includes(d) || (no && ymd(addDays(parseYmd(no), ASK_AGAIN)) > today)) return false
    return Array.from({ length: HABIT_WEEKS }, (_, k) => ymd(addDays(parseYmd(key), d - 7 * k))).every((x) => dates.has(x))
  })
}
/** Is a second workout part of this day? */
export const isDouble = (planner: Pick<PlannerState, 'doubles'>, p: Pick<Profile, 'age' | 'level'>, date: string): boolean =>
  (planner.doubles ?? []).slice(0, doubleCap(p)).includes(weekdayIndex(parseYmd(date)))
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
