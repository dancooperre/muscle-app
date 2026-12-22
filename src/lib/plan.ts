import { placeCardio, type CardioKind } from './cardio'
import type { Activity, BodyFocus, Level, LiftOnTop } from './types'

export type Focus = 'Full body' | 'Upper' | 'Lower' | 'Push' | 'Pull' | 'Legs'
export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

export type Region = 'upper' | 'lower'
export interface PlanDay {
  day: number
  name: string
  focus: Focus | 'Rest'
  /** sets per exercise, by body region worked that day */
  sets: Partial<Record<Region, number>>
  /** a day the user already does something else */
  busy: boolean
  /** a lighter session (lifting on top of a sports day) */
  light?: boolean
  /** fat-loss goal: cardio planned on this rest day */
  cardio?: CardioKind
  /** a plan the person built or imported: the day's own name, and which of their days it is */
  label?: string
  custom?: string
}

/** What to call a day: their own name for it, or the split's focus. */
export const dayTitle = (d: { focus: string; label?: string }): string => d.label ?? d.focus
export interface Split { name: string; focuses: Focus[]; why: string }

/** Days a week overrides the level's usual split when they clash. */
export function chooseSplit(level: Level, days: number): Split {
  const d = Math.min(6, Math.max(2, Math.round(days)))
  if (d <= 3) {
    if (d === 3 && level === 'advanced')
      return { name: 'Push / Pull / Legs', focuses: ['Push', 'Pull', 'Legs'], why: 'Advanced lifters split by movement so each muscle gets heavy work and full recovery.' }
    return {
      name: 'Full body',
      focuses: Array(d).fill('Full body') as Focus[],
      why: `With ${d} days a week, training the whole body each session hits every muscle often enough to grow.`,
    }
  }
  if (d === 4)
    return { name: 'Upper / Lower', focuses: ['Upper', 'Lower', 'Upper', 'Lower'], why: '4 days fits upper/lower: every muscle twice a week with a rest day between similar sessions.' }
  if (d === 5)
    return { name: 'Push / Pull / Legs + Upper / Lower', focuses: ['Push', 'Pull', 'Legs', 'Upper', 'Lower'], why: '5 days: one push, pull and legs session, then an upper and lower to hit everything twice.' }
  return { name: 'Push / Pull / Legs x2', focuses: ['Push', 'Pull', 'Legs', 'Push', 'Pull', 'Legs'], why: '6 days: push, pull and legs twice a week, so each muscle gets two sessions.' }
}

/** 0 = Mon ... 6 = Sun. Spread out so hard days are not stacked. */
export function trainingDays(days: number): number[] {
  switch (Math.min(6, Math.max(2, Math.round(days)))) {
    case 2: return [0, 3]
    case 3: return [0, 2, 4]
    case 4: return [0, 1, 3, 4]
    case 5: return [0, 1, 3, 4, 5]
    default: return [0, 1, 2, 3, 4, 5]
  }
}

export const BASE_SETS = 3
export const FOCUS_SETS = 4

export function regionsOf(f: Focus): Region[] {
  if (f === 'Full body') return ['upper', 'lower']
  return f === 'Lower' || f === 'Legs' ? ['lower'] : ['upper']
}

/** Sets per exercise: 3 normally, 4 for the region the user wants to focus on. */
export function setsByRegion(f: Focus, body: BodyFocus = 'both'): Partial<Record<Region, number>> {
  const out: Partial<Record<Region, number>> = {}
  for (const r of regionsOf(f)) out[r] = body !== 'both' && body === r ? FOCUS_SETS : BASE_SETS
  return out
}

function combos(n: number, k: number, start = 0, cur: number[] = [], out: number[][] = []): number[][] {
  if (cur.length === k) { out.push([...cur]); return out }
  for (let i = start; i < n; i++) { cur.push(i); combos(n, k, i + 1, cur, out); cur.pop() }
  return out
}

/**
 * Pick which weekdays to lift on. With no other activity this is the standard spread.
 * With other activity days, avoid them, then avoid back-to-back hard days, then keep Sunday free.
 */
export function placeTrainingDays(days: number, busy: number[] = [], busyPenalty = 100): number[] {
  const d = Math.min(6, Math.max(2, Math.round(days)))
  const base = trainingDays(d)
  if (busy.length === 0) return base
  const busySet = new Set(busy)
  let best = base
  let bestScore = Infinity
  for (const c of combos(7, d)) {
    let score = 0
    c.forEach((day, i) => {
      if (busySet.has(day)) score += busyPenalty
      if (i > 0 && c[i - 1] === day - 1) score += 10
      if (busySet.has(day - 1) || busySet.has(day + 1)) score += 1
      if (day === 6) score += 0.5
      score += Math.abs(day - base[i]) * 0.01
    })
    if (score < bestScore) { bestScore = score; best = c }
  }
  return best
}

export interface ScheduleOptions {
  focus?: BodyFocus; busyDays?: number[]; liftOnTop?: LiftOnTop
  /** goal is build muscle and lose fat: 3 to 4 lifting days plus cardio on rest days */
  cut?: boolean
  /** joint-friendly start: no hard interval session */
  gentle?: boolean
}

/** Fat loss: lift 3 to 4 days, no more, so there is room to recover and walk. */
export const cutLiftDays = (days: number) => Math.min(4, Math.max(3, Math.round(days)))

export function weeklySchedule(level: Level, days: number, opts: ScheduleOptions = {}): { split: Split; week: PlanDay[] } {
  const busy = opts.busyDays ?? []
  if (opts.liftOnTop === 'no') {
    return {
      split: { name: 'Sports only', focuses: [], why: 'You chose not to add lifting on top of your sport, so your sport is the training. Eating and protein targets still apply.' },
      week: DAY_NAMES.map((name, day) => ({ day, name, focus: 'Rest' as const, sets: {}, busy: busy.includes(day) })),
    }
  }
  const lighter = opts.liftOnTop === 'lighter'
  if (opts.cut) days = cutLiftDays(days)
  const split = chooseSplit(level, days)
  const slots = placeTrainingDays(days, busy, lighter ? 3 : 100)
  const week: PlanDay[] = DAY_NAMES.map((name, day) => {
    const i = slots.indexOf(day)
    const focus: PlanDay['focus'] = i === -1 ? 'Rest' : split.focuses[i]
    const isBusy = busy.includes(day)
    let sets = focus === 'Rest' ? {} : setsByRegion(focus, opts.focus)
    const light = lighter && isBusy && focus !== 'Rest'
    if (light) sets = Object.fromEntries(Object.entries(sets).map(([r, n]) => [r, Math.max(2, (n as number) - 1)]))
    return { day, name, focus, sets, busy: isBusy, ...(light ? { light } : {}) }
  })
  if (opts.cut) {
    const free = week.filter((d) => d.focus === 'Rest' && !d.busy).map((d) => d.day)
    for (const c of placeCardio(free, { intervals: level !== 'new' && !opts.gentle })) week[c.day].cardio = c.kind
  }
  return { split, week }
}

/** Days per week used for the calorie activity factor: lifting plus any other regular activity. */
export function effectiveTrainingDays(p: { daysPerWeek: number; goal?: string; liftOnTop?: LiftOnTop; activeNow?: boolean; activities?: Activity[]; activeDays?: number }): number {
  const lift = p.liftOnTop === 'no' ? 0 : p.goal === 'cut' ? cutLiftDays(p.daysPerWeek) : p.daysPerWeek
  const other = p.activeNow && (p.activities ?? []).some((a) => a !== 'lifting') ? p.activeDays ?? 0 : 0
  return Math.min(6, Math.max(2, lift + other))
}

/** True when the user does sport or other exercise besides lifting. */
export const hasSports = (p: { activeNow?: boolean; activities?: Activity[] }): boolean =>
  !!p.activeNow && (p.activities ?? []).some((a) => a !== 'lifting')

/** Days we should treat as taken: only when the user does something other than just lifting. */
export function busyDaysFrom(p: { activeNow?: boolean; activities?: Activity[]; activeWhich?: number[] }): number[] {
  if (!p.activeNow) return []
  const other = (p.activities ?? []).some((a) => a !== 'lifting')
  return other ? [...(p.activeWhich ?? [])].sort((a, b) => a - b) : []
}

export const ACTIVITY_LABEL: Record<Activity, string> = {
  lifting: 'lifting', running: 'running', sports: 'sports', bodyweight: 'bodyweight training', classes: 'classes', other: 'other activity',
}

export function activityNames(activities: Activity[] = [], other = ''): string {
  const names = activities.map((a) => (a === 'other' && other.trim() ? other.trim() : ACTIVITY_LABEL[a]))
  return names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

export interface FitInput {
  activeNow?: boolean
  activities?: Activity[]
  activityOther?: string
  activeDays?: number
  activeWhich?: number[]
  activeMins?: number
  daysPerWeek: number
  week: PlanDay[]
}

/** Plain-language notes on how the plan fits around what the user already does. */
export function fitNotes(f: FitInput): string[] {
  if (!f.activeNow || !f.activities?.length) return []
  const notes: string[] = []
  const names = activityNames(f.activities, f.activityOther)
  const onlyLifting = f.activities.every((a) => a === 'lifting')
  if (onlyLifting) {
    notes.push('You already lift, so this plan replaces your current routine instead of adding to it.')
    return notes
  }
  const busy = busyDaysFrom(f)
  if (busy.length) {
    const clash = f.week.filter((d) => d.busy && d.focus !== 'Rest')
    const dayList = busy.map((d) => DAY_NAMES[d]).join(', ')
    notes.push(clash.length === 0
      ? `Your ${names} days (${dayList}) are kept free of lifting.`
      : `Your ${names} days (${dayList}) are kept free where we can. ${clash.map((c) => c.name).join(', ')} ${clash.length === 1 ? 'has' : 'have'} both, so keep the ${names} easy on ${clash.length === 1 ? 'that day' : 'those days'}.`)
  } else if (f.activeDays) {
    notes.push(`We don't know which days you do ${names}. Add them in Settings, then Edit quiz answers, to get lifting days that avoid them.`)
  }
  const total = f.daysPerWeek + (f.activeDays ?? 0)
  if (total > 6) notes.push(`That is ${total} active days a week. Keep at least one full rest day, and keep the extra ${names} light on lifting days.`)
  if (f.activeDays && f.activeMins) notes.push(`About ${Math.round((f.activeDays * f.activeMins) / 6) / 10} hours a week of ${names} on top of lifting. Eating enough matters even more.`)
  return notes
}

export const LEVEL_INFO: Record<Level, { label: string; note: string }> = {
  new: { label: 'New', note: 'Machines and simple moves with technique notes. Add weight every session while it moves well.' },
  beginner: { label: 'Beginner', note: 'Add reps first, then weight.' },
  intermediate: { label: 'Intermediate', note: 'More sets per muscle.' },
  advanced: { label: 'Advanced', note: 'One heavy top set plus lighter back-off sets, 4-week blocks ending in a deload.' },
}
