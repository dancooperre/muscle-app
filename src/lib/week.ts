import { busyDaysFrom, weeklySchedule, type PlanDay, type Split } from './plan'
import type { CustomDay } from './plandraft'
import { deloadSets } from './program'
import { GENTLE_WEEKS, isHeavyBeginner, stepGoal } from './nutrition'
import type { Activity, BodyFocus, Goal, Level, LiftOnTop } from './types'

export type Feel = 'fresh' | 'okay' | 'spent'
export interface ActivityLog { id: string; date: string; activity: string; mins?: number; feel: Feel }
/** Saved at the Sunday check-in for one week. */
export interface WeekOverride { sportsDays: number[]; kcalAdjust: number; acceptedAt: number }

export const SPENT_KCAL = 200
export const SPENT_PROTEIN = 10
export const SPENT_WEEK_KCAL = 150

const pad = (n: number) => String(n).padStart(2, '0')
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parseYmd = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
/** 0 = Monday ... 6 = Sunday */
export const weekdayIndex = (d: Date) => (d.getDay() + 6) % 7
export const weekStart = (d: Date) => addDays(d, -weekdayIndex(d))
export const weekKey = (d: Date) => ymd(weekStart(d))

export function logsInWeek(logs: ActivityLog[], key: string): ActivityLog[] {
  const end = ymd(addDays(parseYmd(key), 7))
  return logs.filter((l) => l.date >= key && l.date < end)
}

/** Weekly calorie change from last week's logs: two or more Spent days means +150 kcal a day. */
export function weeklyKcalAdjust(lastWeek: ActivityLog[]): { kcal: number; why: string } {
  const spent = lastWeek.filter((l) => l.feel === 'spent').length
  if (spent >= 2) return { kcal: SPENT_WEEK_KCAL, why: `You logged ${spent} Spent days last week, so you burned more than planned. +${SPENT_WEEK_KCAL} kcal a day this week.` }
  if (lastWeek.length === 0) return { kcal: 0, why: 'No activity logged last week, so no change.' }
  return { kcal: 0, why: `You logged ${lastWeek.length} ${lastWeek.length === 1 ? 'session' : 'sessions'} and ${spent} felt Spent. Fewer than 2 Spent days, so no change.` }
}

export interface PlanProfile {
  goal?: Goal
  weightKg?: number
  heightCm?: number
  level: Level
  daysPerWeek: number
  focus?: BodyFocus
  liftOnTop?: LiftOnTop
  activeNow?: boolean
  activities?: Activity[]
  activeWhich?: number[]
}

export interface DayPlan extends PlanDay {
  date: string
  shrunk: boolean
  spent: boolean
  movedFrom?: number
  movedTo?: number
  kcal: number
  protein: number
  /** fat-loss goal: daily step goal */
  steps?: number
}

export interface WeekInput {
  profile: PlanProfile
  /** Monday of the week, YYYY-MM-DD */
  key: string
  baseKcal: number
  baseProtein: number
  /** from the Sunday check-in; falls back to the quiz days */
  sportsDays?: number[]
  logs: ActivityLog[]
  kcalAdjust?: number
  /** every 5th week: same exercises, fewer sets */
  deload?: boolean
  /** the user moved a workout from one weekday to another (0 = Mon) */
  moves?: { from: number; to: number }[]
  /** program week number (1 = first week), used for the step goal and joint-friendly start */
  weekNo?: number
  /** the person's own plan: which of their days fall on which weekday. Replaces the automatic schedule. */
  customDays?: CustomDay[]
}

const hasLift = (d: DayPlan) => d.focus !== 'Rest'

export function planWeek(i: WeekInput): { split: Split; days: DayPlan[]; notes: string[]; busy: number[] } {
  const p = i.profile
  const busy = i.sportsDays ?? busyDaysFrom(p)
  const cut = p.goal === 'cut'
  const weekNo = i.weekNo ?? 1
  const heavy = cut && p.weightKg !== undefined && p.heightCm !== undefined && isHeavyBeginner({ level: p.level, weightKg: p.weightKg, heightCm: p.heightCm })
  const gentle = heavy && weekNo <= GENTLE_WEEKS
  const { split, week } = weeklySchedule(p.level, p.daysPerWeek, { focus: p.focus, busyDays: busy, liftOnTop: p.liftOnTop, cut, gentle })
  const start = parseYmd(i.key)
  const adj = i.kcalAdjust ?? 0
  const days: DayPlan[] = week.map((d) => ({
    ...d, date: ymd(addDays(start, d.day)), shrunk: false, spent: false,
    kcal: i.baseKcal + adj, protein: i.baseProtein,
    ...(cut ? { steps: stepGoal({ heavyBeginner: heavy, week: weekNo }) } : {}),
  }))
  if (i.customDays?.length) {
    for (const d of days) {
      const c = i.customDays.find((x) => x.day === d.day)
      if (c) Object.assign(d, { focus: 'Full body' as const, sets: { upper: 3, lower: 3 }, light: undefined, cardio: undefined, label: c.name, custom: c.id })
      else Object.assign(d, { focus: 'Rest' as const, sets: {}, light: undefined, label: undefined, custom: undefined })
    }
  }
  const notes: string[] = []
  if (i.deload) {
    for (const d of days) d.sets = Object.fromEntries(Object.entries(d.sets).map(([r, n]) => [r, deloadSets(n as number)]))
    notes.push('Deload week: same exercises, but about 60% of the sets (2 sets each), so your body can catch up.')
  }
  for (const m of i.moves ?? []) {
    const a = days[m.from], b = days[m.to]
    if (!a || !b || a.focus === 'Rest' || b.focus !== 'Rest') continue
    Object.assign(b, { focus: a.focus, sets: a.sets, light: a.light, label: a.label, custom: a.custom, movedFrom: m.from, cardio: undefined })
    Object.assign(a, { focus: 'Rest' as const, sets: {}, light: undefined, label: undefined, custom: undefined, movedTo: m.to })
    notes.push(`You moved ${a.name}'s workout to ${b.name}.`)
  }
  if (adj) notes.push(`+${adj} kcal a day this week, from last week's activity logs.`)

  const logged = new Set(logsInWeek(i.logs, i.key).map((l) => weekdayIndex(parseYmd(l.date))))
  const taken = (d: number) => busy.includes(d) || logged.has(d)

  const spentDays = [...new Set(logsInWeek(i.logs, i.key).filter((l) => l.feel === 'spent').map((l) => weekdayIndex(parseYmd(l.date))))].sort((a, b) => a - b)
  for (const d of spentDays) {
    const day = days[d]
    day.spent = true
    day.kcal += SPENT_KCAL
    day.protein += SPENT_PROTEIN
    const extra = `+${SPENT_KCAL} kcal and +${SPENT_PROTEIN} g protein on ${day.name}`
    if (!hasLift(day)) { notes.push(`You felt Spent on ${day.name}: ${extra}.`); continue }

    // move the workout to the next free day: not a sports day, then not next to another lifting day
    const free = (t: number) => days[t].focus === 'Rest' && !taken(t)
    const apart = (t: number) => !(t > 0 && hasLift(days[t - 1])) && !(t < 6 && hasLift(days[t + 1]))
    let target = -1
    for (let t = d + 1; t < 7 && target < 0; t++) if (free(t) && apart(t)) target = t
    for (let t = d + 1; t < 7 && target < 0; t++) if (free(t)) target = t

    if (target >= 0) {
      const t = days[target]
      Object.assign(t, { focus: day.focus, sets: day.sets, light: day.light, label: day.label, custom: day.custom, movedFrom: d, cardio: undefined })
      Object.assign(day, { focus: 'Rest' as const, sets: {}, light: undefined, label: undefined, custom: undefined, movedTo: target })
      notes.push(`You felt Spent on ${day.name}: moved that workout to ${t.name}, and ${extra}.`)
    } else {
      day.sets = Object.fromEntries(Object.entries(day.sets).map(([r, n]) => [r, Math.min(2, n as number)]))
      day.shrunk = true
      notes.push(`You felt Spent on ${day.name} and there is no free day left this week, so that workout shrinks to 2 sets. ${extra}.`)
    }
  }
  return { split, days, notes, busy }
}

/** Workouts the user moved (from date -> to date), as weekday pairs for one week. */
export function movesForWeek(moves: Record<string, string>, key: string): { from: number; to: number }[] {
  const start = parseYmd(key)
  const inWeek = (d: string) => d >= key && d < ymd(addDays(start, 7))
  return Object.entries(moves)
    .filter(([from, to]) => inWeek(from) && inWeek(to))
    .map(([from, to]) => ({ from: weekdayIndex(parseYmd(from)), to: weekdayIndex(parseYmd(to)) }))
}
