import { placeCardio, type CardioKind } from './cardio'
import type { Group } from './restdays'
import type { Activity, BodyFocus, Level } from './types'

export type Focus = 'Full body' | 'Upper' | 'Lower' | 'Push' | 'Pull' | 'Legs'
export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

export type Region = 'upper' | 'lower'
export interface PlanDay {
  day: number
  name: string
  focus: Focus | 'Rest'
  /** sets per exercise, by body region worked that day */
  sets: Partial<Record<Region, number>>
  /** they logged a sport or other activity on this day. It never moves a workout by itself. */
  busy: boolean
  /** a lighter session (lifting on top of a sports day) */
  light?: boolean
  /** fat-loss goal: cardio planned on this rest day */
  cardio?: CardioKind
  /** a plan the person built or imported: the day's own name, and which of their days it is */
  label?: string
  custom?: string
  /** two or more workouts joined on one day, because the week had too few open days */
  merged?: MergedPart[]
  /** muscle groups of the person's own day (the split's days work theirs out from the focus) */
  groups?: Group[]
}
/** One of the workouts inside a joined day. `index` counts earlier workouts of the same kind that week. */
export interface MergedPart { focus: Focus; index: number; custom?: string }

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

export interface ScheduleOptions {
  focus?: BodyFocus
  /** goal is build muscle and lose fat: 3 to 4 lifting days plus cardio on rest days */
  cut?: boolean
  /** joint-friendly start: no hard interval session */
  gentle?: boolean
}

/** Fat loss and same weight: lift 3 to 4 days, no more, because there is little extra food to recover with. */
export const cutLiftDays = (days: number) => Math.min(4, Math.max(3, Math.round(days)))
export const liftDays = (p: { daysPerWeek: number; goal?: string }): number => (p.goal === 'cut' || p.goal === 'same' ? cutLiftDays(p.daysPerWeek) : p.daysPerWeek)

export function weeklySchedule(level: Level, days: number, opts: ScheduleOptions = {}): { split: Split; week: PlanDay[] } {
  if (opts.cut) days = cutLiftDays(days)
  const split = chooseSplit(level, days)
  const slots = trainingDays(days)
  const week: PlanDay[] = DAY_NAMES.map((name, day) => {
    const i = slots.indexOf(day)
    const focus: PlanDay['focus'] = i === -1 ? 'Rest' : split.focuses[i]
    return { day, name, focus, sets: focus === 'Rest' ? {} : setsByRegion(focus, opts.focus), busy: false }
  })
  if (opts.cut) {
    const free = week.filter((d) => d.focus === 'Rest').map((d) => d.day)
    for (const c of placeCardio(free, { intervals: level !== 'new' && !opts.gentle })) week[c.day].cardio = c.kind
  }
  return { split, week }
}

/** Days per week used for the calorie activity factor. Only the plan's own days count: sport adds food when they tap "I'm spent today". */
export const effectiveTrainingDays = (p: { daysPerWeek: number; goal?: string }): number =>
  Math.min(6, Math.max(2, liftDays(p)))

/** True when the user does sport or other exercise besides lifting. */
export const hasSports = (p: { activeNow?: boolean; activities?: Activity[] }): boolean =>
  !!p.activeNow && (p.activities ?? []).some((a) => a !== 'lifting')

export const ACTIVITY_LABEL: Record<Activity, string> = {
  lifting: 'lifting', running: 'running', sports: 'sports', bodyweight: 'bodyweight training', classes: 'classes', other: 'other activity',
}

export function activityNames(activities: Activity[] = [], other = ''): string {
  const names = activities.map((a) => (a === 'other' && other.trim() ? other.trim() : ACTIVITY_LABEL[a]))
  return names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/** Plain-language note on how the plan sits next to what they already do. */
export function fitNotes(f: { activeNow?: boolean; activities?: Activity[]; activityOther?: string }): string[] {
  if (!f.activeNow || !f.activities?.length) return []
  if (f.activities.every((a) => a === 'lifting')) return ['You also lift outside this app. When a lift counts as a planned workout, log it and we mark that workout done.']
  return [`Your ${activityNames(f.activities, f.activityOther)} does not change your workout days. On a day you have nothing left, tap "I'm spent today" and we move the workout.`]
}

export const LEVEL_INFO: Record<Level, { label: string; note: string }> = {
  new: { label: 'New', note: 'Machines and simple moves with technique notes. Add weight every session while it moves well.' },
  beginner: { label: 'Beginner', note: 'Add reps first, then weight.' },
  intermediate: { label: 'Intermediate', note: 'More sets per muscle.' },
  advanced: { label: 'Advanced', note: 'One heavy top set plus lighter back-off sets, 4-week blocks ending in a deload.' },
}
