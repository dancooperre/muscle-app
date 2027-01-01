import { getExercise, hasExercise } from '../data/exercises'
import { MAIN_LIFTS } from '../data/mainlifts'
import { newBests, steadyWeeks } from './gains'
import { earned, startDate, story, workoutDates, type Badge, type Source, type Story } from './milestones'
import { liftHistory, type Best } from './records'
import { weekAvg } from './trend'
import type { Profile, Units } from './types'
import { fmtWeight } from './units'
import { addDays, parseYmd, ymd } from './week'

/**
 * Goals people set for themselves, and the look back at them each January (Dan, December 31, 2026: "a year in review of all the goals
 * that they set and which ones they've accomplished and which ones they're getting to").
 * Whether a goal is reached is worked out from what they logged. Only a goal in their own words is ticked by hand.
 * A goal that is not reached is never a failure: it goes on into the new year, or they let it go.
 */
export const KINDS = ['workouts', 'weeks', 'stronger', 'reps', 'lift', 'weight', 'own'] as const
export type GoalKind = (typeof KINDS)[number]
export const FAR = ['Not yet', 'Started', 'Almost'] as const
export interface MyGoal {
  id: string
  kind: GoalKind
  /** the day they set it. Only what they do from then on counts. */
  made: string
  /** the day they want to be there: always the end of a year */
  due: string
  /** workouts, weeks, reps, or percent for `stronger` */
  n?: number
  exId?: string
  /** the weight to reach, for `lift` and `weight` */
  kg?: number
  /** where they were when they set it: kg, reps or estimated max */
  from?: number
  text?: string
  /** own goals only: how far they say they are, and the day they did it */
  far?: 0 | 1 | 2
  done?: string
  /** the day they let it go */
  gone?: string
  /** we said congrats */
  seen?: boolean
}
export const MAX_GOALS = 10
export const TEXT_MAX = 80
export const REPS_MOVES = ['push-up', 'pull-up', 'chin-up', 'dip'].filter(hasExercise)
/** Percent stronger than the day they set it. */
export const PCTS = [10, 20, 30] as const

/**
 * The kinds of goals for someone. Under 18 there is never a goal for body weight or for a certain weight on the bar, only for beating their
 * own past, and under 14 only for showing up, clean reps and their own words. Hidden numbers hide the body weight goal too.
 */
export function kindsFor(p: Partial<Pick<Profile, 'age'>>, hideNumbers = false): GoalKind[] {
  const age = p.age ?? 0
  return KINDS.filter((k) => (k === 'stronger' ? age >= 14 : k === 'lift' ? age >= 18 : k === 'weight' ? age >= 18 && !hideNumbers : true))
}
/** Goals that do not fit their age are not shown, for example after a birth date was corrected. Nothing is deleted. */
export const shownGoals = (l: MyGoal[], p: Partial<Pick<Profile, 'age'>>, hideNumbers = false): MyGoal[] => { const ok = kindsFor(p, hideNumbers); return l.filter((g) => ok.includes(g.kind)) }

// ---- dates ----------------------------------------------------------------------------------------
export const yearEnd = (y: number): string => `${y}-12-31`
export const yearOf = (date: string): number => Number(date.slice(0, 4))
/** The year a goal set today is for. From October on that is next year, because a few weeks are not enough. */
export const goalYear = (today: string): number => yearOf(today) + (Number(today.slice(5, 7)) >= 10 ? 1 : 0)
const daysTo = (a: string, b: string) => Math.max(0, Math.round((parseYmd(b).getTime() - parseYmd(a).getTime()) / 864e5))
export const weeksLeft = (today: string, due: string): number => Math.max(1, Math.floor((daysTo(today, due) + 1) / 7))

// ---- how much to ask -------------------------------------------------------------------------------
const tidy = (n: number) => (n >= 50 ? Math.round(n / 10) * 10 : n >= 10 ? Math.round(n / 5) * 5 : Math.max(1, Math.round(n)))
const picks = (l: number[], most: number) => [...new Set(l.map((n) => Math.min(most, n)))]
/** Never more workouts than their plan has: a goal must not cost anyone their rest days. */
export const mostWorkouts = (days: number, today: string, due: string): number => Math.max(1, days * weeksLeft(today, due))
export const workoutPicks = (days: number, today: string, due: string): number[] => { const most = mostWorkouts(days, today, due); return picks([0.5, 0.65, 0.8].map((x) => tidy(most * x)), most) }
export const weekPicks = (today: string, due: string): number[] => { const w = weeksLeft(today, due); return picks([0.5, 0.7, 0.85].map((x) => Math.max(1, Math.round(w * x))), w) }

/** Body weight that can be reached at a healthy pace: at most 0.5% a week up and 1% down, 15% in all, and never under the healthy weight for their height. */
export function weightRoom(p: Pick<Profile, 'heightCm'>, now: number, today: string, due: string): { min: number; max: number } {
  const w = weeksLeft(today, due), low = 18.5 * (p.heightCm / 100) ** 2
  return { min: Math.min(now, Math.max(low, now * (1 - Math.min(0.15, 0.01 * w)))), max: now * (1 + Math.min(0.15, 0.005 * w)) }
}
/** Words about losing weight in someone's own goal. It is saved as they typed it, with a kind note when they are young or already light. */
export const aboutWeight = (text: string): boolean => /\b(los(e|ing)|drop|cut(ting)?|slim(mer)?|skinn(y|ier)|thin(ner)?|diet(ing)?|calories?|fat|weigh(t|s)?|pounds?|lbs?|kilos?|kg)\b/i.test(text)

// ---- where they are ---------------------------------------------------------------------------------
export interface GoalSource extends Source { typedMax?: readonly { exId: string; date: string; kg: number; reps: number }[] }
export interface Standing { /** the day it was reached */ done?: string; /** 0 to 1 */ at: number; /** where they are now, in the unit of the goal */ now?: number }
const part = (now: number, from: number, to: number) => (Math.abs(to - from) < 1e-6 ? 1 : Math.min(1, Math.max(0, (now - from) / (to - from))))
const listOf = (s: GoalSource, exId = ''): Best[] => liftHistory(s.sessions, s.logs, s.typedMax)[exId] ?? []

/** What counts for a lift goal: the weight on the bar, the estimated max for "stronger", clean reps without extra weight for `reps`. */
const valueOf = (kind: GoalKind) => (b: Best): number => (kind === 'lift' ? b.kg : kind === 'stronger' ? b.max : b.kg > 0 ? 0 : b.reps)
/** The best they had up to a day, the starting point of a new goal. */
export const bestBefore = (s: GoalSource, kind: 'lift' | 'stronger' | 'reps', exId: string, today: string): number => Math.max(0, ...listOf(s, exId).filter((b) => b.date <= today).map(valueOf(kind)))
/** Lifts someone can pick: for `stronger` only what they have done, because it is measured from there. */
export function liftsFor(s: GoalSource, kind: 'lift' | 'stronger' | 'reps', today: string, injuries: string[] = []): string[] {
  // never a goal on something that can bother a sore spot
  const fine = (id: string) => !getExercise(id).avoid.some((a) => injuries.includes(a))
  if (kind === 'reps') return REPS_MOVES.filter(fine)
  const did = Object.entries(liftHistory(s.sessions, s.logs, s.typedMax)).filter(([, l]) => l.some((b) => b.date <= today && b.max > 0)).sort((a, b) => Number(MAIN_LIFTS.includes(b[0])) - Number(MAIN_LIFTS.includes(a[0])) || b[1].length - a[1].length).map(([id]) => id)
  return (kind === 'stronger' ? did : [...new Set([...did, ...MAIN_LIFTS])]).filter(fine)
}

/** How far a goal is, looking only at what was logged up to `to`. */
export function standing(g: MyGoal, s: GoalSource, to: string): Standing {
  const inside = (d: string) => d >= g.made && d <= to
  if (g.kind === 'own') return g.done && g.done <= to ? { done: g.done, at: 1 } : { at: (g.far ?? 0) * 0.4 }
  if (g.kind === 'workouts' || g.kind === 'weeks') {
    const n = g.n ?? 1, dates = workoutDates(s).filter(inside), list = g.kind === 'workouts' ? dates : steadyWeeks(dates)
    return { ...(list[n - 1] ? { done: list[n - 1] } : {}), at: Math.min(1, list.length / n), now: list.length }
  }
  if (g.kind === 'weight') {
    const from = g.from ?? 0, goal = g.kg ?? from, days = Object.keys(s.weights).filter(inside).sort()
    // one weigh-in can be off, so the average of the week decides
    const avg = (d: string) => weekAvg(Object.fromEntries(Object.entries(s.weights).filter(([x]) => x >= g.made)), d)?.kg ?? from
    const done = days.find((d) => (goal >= from ? avg(d) >= goal - 0.05 : avg(d) <= goal + 0.05)), now = days.length ? avg(days[days.length - 1]) : from
    return { ...(done ? { done } : {}), at: done ? 1 : part(now, from, goal), now }
  }
  const value = valueOf(g.kind), from = g.from ?? 0, goal = goalValue(g), list = listOf(s, g.exId).filter((b) => inside(b.date))
  const done = list.find((b) => value(b) >= goal - 0.05)?.date, now = Math.max(from, ...list.map(value))
  return { ...(done ? { done } : {}), at: done ? 1 : part(now, from, goal), now }
}
const goalValue = (g: MyGoal): number => (g.kind === 'lift' ? g.kg ?? 0 : g.kind === 'stronger' ? (g.from ?? 0) * (1 + (g.n ?? 0) / 100) : g.n ?? 0)

/** The goal in words. */
export function goalName(g: MyGoal, u: Units): string {
  const ex = g.exId ? getExercise(g.exId).name : ''
  switch (g.kind) {
    case 'workouts': return `Do ${g.n} ${g.n === 1 ? 'workout' : 'workouts'}`
    case 'weeks': return `Train twice or more in ${g.n} ${g.n === 1 ? 'week' : 'weeks'}`
    case 'stronger': return `Get ${g.n}% stronger on ${ex}`
    case 'reps': return `${g.n} clean reps of ${ex}`
    case 'lift': return `Lift ${fmtWeight(g.kg ?? 0, u)} on ${ex}`
    case 'weight': return `Weigh ${fmtWeight(g.kg ?? 0, u)}`
    case 'own': return g.text ?? ''
  }
}
/** Where they are, in one short line. */
export function goalLine(g: MyGoal, st: Standing, u: Units): string {
  const now = st.now ?? 0
  switch (g.kind) {
    case 'workouts': return `${now} of ${g.n} workouts`
    case 'weeks': return `${now} of ${g.n} weeks`
    case 'stronger': { const pct = Math.floor((g.from ? now / g.from - 1 : 0) * 100 + 1e-6); return pct > 0 ? `${pct}% stronger so far` : 'Measured from your best on the day you set it' }
    case 'reps': return now ? `Best so far: ${now} ${now === 1 ? 'rep' : 'reps'}` : 'No reps logged yet'
    case 'lift': return now ? `Best so far: ${fmtWeight(now, u)}` : 'Not logged yet'
    case 'weight': return `Now ${fmtWeight(now, u)}, from ${fmtWeight(g.from ?? now, u)}`
    case 'own': return FAR[g.far ?? 0]
  }
}

// ---- lists ------------------------------------------------------------------------------------------
export interface Placed { goal: MyGoal; st: Standing }
const place = (l: MyGoal[], s: GoalSource, to: string): Placed[] => l.map((goal) => ({ goal, st: standing(goal, s, to) }))
/** The goals they work on now, the reached ones (newest first), and the ones they let go. */
export function sortGoals(l: MyGoal[], s: GoalSource, today: string): { open: Placed[]; done: Placed[]; gone: MyGoal[] } {
  const all = place(l, s, today)
  return { open: all.filter((x) => !x.st.done && !x.goal.gone), done: all.filter((x) => x.st.done).sort((a, b) => (a.st.done! < b.st.done! ? 1 : -1)), gone: all.filter((x) => x.goal.gone && !x.st.done).map((x) => x.goal) }
}

// ---- the year in review -------------------------------------------------------------------------------
export interface YearReview {
  year: number; from: string; to: string
  /** the app came during this year, so it is not a whole one */ part: boolean
  story: Story; bests: number; weeks: number; badges: Badge[]
  done: Placed[]; going: Placed[]
}
/** Everything about one year, or this year until today. Nothing when they did not use the app then. */
export function yearReview(year: number, goals: MyGoal[], s: GoalSource, today: string): YearReview | undefined {
  const start = [startDate(s), ...goals.map((g) => g.made)].filter((x): x is string => !!x).sort()[0], first = `${year}-01-01`, to = yearEnd(year) < today ? yearEnd(year) : today
  if (!start || start > to || first > today) return undefined
  const from = start > first ? start : first, inside = (d: string) => d >= from && d <= to
  // let go during the look back still belongs to that year, let go before it does not
  const list = place(goals.filter((g) => g.made <= to && !(g.gone && g.gone <= to)), s, to).filter((x) => !x.st.done || x.st.done >= from)
  const history = liftHistory(s.sessions, s.logs, s.typedMax)
  return {
    year, from, to, part: from > first, story: story(s, from, to),
    bests: newBests(history).filter((b) => inside(b.date)).length, weeks: steadyWeeks(workoutDates(s).filter(inside)).length,
    badges: earned(s, to).filter((b) => inside(b.date)),
    done: list.filter((x) => x.st.done).sort((a, b) => (a.st.done! < b.st.done! ? -1 : 1)), going: list.filter((x) => !x.st.done).sort((a, b) => b.st.at - a.st.at),
  }
}
/** Something to look back on: a workout or a goal. */
const worthIt = (r: YearReview | undefined): r is YearReview => !!r && (r.story.workouts > 0 || r.done.length + r.going.length > 0)
/** The years with something in them, newest first. This year counts once there is something. */
export function reviewYears(goals: MyGoal[], s: GoalSource, today: string): number[] {
  const first = [startDate(s), ...goals.map((g) => g.made)].filter((x): x is string => !!x).sort()[0], out: number[] = []
  if (first) for (let y = yearOf(today); y >= Math.max(2020, yearOf(first)); y--) if (worthIt(yearReview(y, goals, s, today))) out.push(y)
  return out
}
/** "Later" hides the card for this many days. */
export const LATER_DAYS = 3
/** The year to look back on now: in January and February, until they did it. */
export function reviewDue(goals: MyGoal[], s: GoalSource, asked: Record<string, string>, today: string): number | undefined {
  const y = yearOf(today) - 1, later = asked[`reviewlater:${y}`]
  if (Number(today.slice(5, 7)) > 2 || asked[`review:${y}`] || (later && today < ymd(addDays(parseYmd(later), LATER_DAYS)))) return undefined
  return worthIt(yearReview(y, goals, s, today)) ? y : undefined
}
/** After the look back every goal that is still open goes on until the end of the new year. */
export const carryOn = (goals: MyGoal[], s: GoalSource, today: string): MyGoal[] => goals.map((g) => (g.gone || g.due >= today || standing(g, s, today).done ? g : { ...g, due: yearEnd(goalYear(today)) }))

// ---- saved data ----------------------------------------------------------------------------------------
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(parseYmd(v).getTime())
const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : undefined)
export function cleanGoals(raw: unknown): MyGoal[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  return raw.flatMap((x): MyGoal[] => {
    if (typeof x !== 'object' || x === null || typeof x.id !== 'string' || seen.has(x.id) || !KINDS.includes(x.kind) || !isDay(x.made) || !isDay(x.due)) return []
    const kind = x.kind as GoalKind, n = num(x.n, 1, 5000), kg = num(x.kg, 1, 1000), from = num(x.from, 0, 5000), text = typeof x.text === 'string' ? x.text.trim().slice(0, TEXT_MAX) : '', exId = typeof x.exId === 'string' && hasExercise(x.exId) ? x.exId : undefined
    if (kind === 'own' ? !text : kind === 'weight' ? !kg || !from : kind === 'lift' ? !kg || !exId : kind === 'stronger' ? !n || !exId || !from : kind === 'reps' ? !n || !exId : !n) return []
    seen.add(x.id)
    return [{
      id: x.id, kind, made: x.made, due: x.due, ...(n && kind !== 'own' ? { n } : {}), ...(kg ? { kg } : {}), ...(from !== undefined ? { from } : {}), ...(exId ? { exId } : {}), ...(kind === 'own' ? { text } : {}),
      ...(kind === 'own' && [1, 2].includes(x.far) ? { far: x.far } : {}), ...(kind === 'own' && isDay(x.done) ? { done: x.done } : {}), ...(isDay(x.gone) ? { gone: x.gone } : {}), ...(x.seen === true ? { seen: true } : {}),
    }]
  }).slice(0, 300)
}
