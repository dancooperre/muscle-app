import { optionsFor, type QuizScreen, type Step } from '../data/quiz'
import type { Profile, Units } from './types'
import { ALL_TASTES } from '../data/tastes'
import { DAY_NAMES, ACTIVITY_LABEL } from './plan'
import { sportText } from './sportplan'
import { shortDate } from './timeset'
import { GEAR_NAME } from '../data/gear'
import { GEAR_LABEL, ownedGear } from './equipment'
import { fmtHeight, fmtWeight, showPlate, weightUnit } from './units'

/** Which section of the quiz a question belongs to (shown as a label above it). */
export const SECTION: Record<string, string> = {
  name: 'About you', units: 'About you', sex: 'About you', age: 'About you', height: 'About you', weight: 'About you',
  goal: 'Training', level: 'Training', focus: 'Training', days: 'Training', available: 'Training', trainTimes: 'Training', warmMins: 'Training', workMins: 'Training', coolMins: 'Training', checkTimes: 'Training',
  active: 'Your sport', activities: 'Your sport', activityOther: 'Your sport', sport: 'Your sport',
  equipment: 'Equipment', plates: 'Equipment', dumbbells: 'Equipment', kettlebells: 'Equipment', injuries: 'Equipment',
  appetite: 'Food', meals: 'Food', budget: 'Food', eats: 'Food', diet: 'Food', allergies: 'Food', allergyOther: 'Food', dislikes: 'Food', tastes: 'Food', foodsLiked: 'Food',
  phone: 'Reminders', phoneOther: 'Reminders', calendar: 'Reminders', calendarOther: 'Reminders', remindMethods: 'Reminders', remindOther: 'Reminders', remindCount: 'Reminders',
}
export const sectionOf = (id: string) => SECTION[id] ?? 'Setup'

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)

/** Is this question already answered? Optional text/weekday questions count as answered once seen. */
export function isAnswered(step: Step, p: Partial<Profile>, unitsSet: boolean): boolean {
  if (step.kind === 'units') return unitsSet
  if (step.kind === 'birth') return p.birth !== undefined || p.age !== undefined
  if (step.kind === 'connect') return !!p[step.key]
  if (step.kind === 'sport') return p.sport !== undefined
  if (step.kind === 'tastes') return !!p.foodsLiked?.length
  if (step.kind === 'gear') return p.gear !== undefined || !!p.equipment?.length
  if (step.kind === 'text') return step.required ? !!p[step.key]?.toString().trim() : p[step.key] !== undefined
  if (step.kind === 'weekdays' || step.id === 'trainTimes') return true // not answered means any day, and any time
  if (step.kind === 'multi' || step.kind === 'chips') return Array.isArray(p[step.key]) && (!('required' in step && step.required) || (p[step.key] as unknown[]).length > 0)
  return p[step.key] !== undefined
}

/** A short human readable answer for the review screen. */
export function describe(step: Step, p: Partial<Profile>, units: Units, unitsSet = true): string {
  if (!isAnswered(step, p, unitsSet)) return 'Not answered'
  if (step.kind === 'gear') {
    const names = p.gear ? p.gear.map((g) => GEAR_NAME[g]) : ownedGear(p.equipment).map((g) => GEAR_LABEL[g])
    if (!names.length) return GEAR_LABEL.bodyweight
    return names.length > 6 ? `${names.slice(0, 5).join(', ')} and ${names.length - 5} more` : names.join(', ')
  }
  if (step.kind === 'tastes') { const l = ALL_TASTES.filter((t) => p.foodsLiked?.includes(t.id)).map((t) => t.label); return l.length > 6 ? `${l.slice(0, 5).join(', ')} and ${l.length - 5} more` : l.join(', ') }
  if (step.kind === 'sport') return sportText(p.sport) ?? 'Skipped'
  if (step.kind === 'units') return units === 'imperial' ? 'US (lb, ft, in)' : 'Metric (kg, cm)'
  if (step.kind === 'birth') return p.birth ? `${shortDate(p.birth)}, ${p.birth.slice(0, 4)} (${p.age} years)` : `${p.age} years`
  if (step.kind === 'number') {
    const v = p[step.key] as number
    return step.key === 'weightKg' ? fmtWeight(v, units) : step.key === 'heightCm' ? fmtHeight(v, units) : String(v)
  }
  if (step.kind === 'choice') {
    const v = p[step.key]
    const val = step.bool ? (v ? 'yes' : 'no') : String(v)
    const label = optionsFor(step.options, p).find((o) => o.value === val)?.label ?? cap(val)
    return step.key === 'phone' && v === 'other' && p.phoneOther ? p.phoneOther
      : step.key === 'calendar' && v === 'other' && p.calendarOther ? p.calendarOther : label
  }
  if (step.kind === 'multi') {
    const list = (p[step.key] as string[]) ?? (step.id === 'trainTimes' ? ['any'] : [])
    if (!list.length) return step.none ?? 'None'
    return list.map((v) => {
      if (v === 'other' && step.key === 'remindMethods' && p.remindOther) return p.remindOther
      if (v === 'other' && step.key === 'activities' && p.activityOther) return p.activityOther
      return step.options.find((o) => o.value === v)?.label ?? ACTIVITY_LABEL[v as keyof typeof ACTIVITY_LABEL] ?? cap(v)
    }).join(', ')
  }
  if (step.kind === 'chips') {
    const list = (p[step.key] as number[]) ?? []
    return list.length ? `${list.map((n) => showPlate(n, units)).join(', ')} ${weightUnit(units)}` : 'None'
  }
  if (step.kind === 'weekdays') {
    const d = (p[step.key] as number[]) ?? []
    return d.length && d.length < 7 ? d.map((i) => DAY_NAMES[i]).join(', ') : 'Any day'
  }
  if (step.kind === 'connect') return String(p[step.key] || 'Not set')
  return String(p[step.key] || 'None') // text
}

/** Index of the first visible, unanswered step after `from` (or -1). Used when an edit opens new questions. */
export function nextUnanswered(visible: Step[], from: number, p: Partial<Profile>, unitsSet: boolean): number {
  for (let i = from + 1; i < visible.length; i++) if (!isAnswered(visible[i], p, unitsSet)) return i
  return -1
}

/** A screen is answered when all of its (visible) questions are. */
export const isScreenAnswered = (sc: QuizScreen, p: Partial<Profile>, unitsSet: boolean) => sc.members.every((m) => isAnswered(m, p, unitsSet))

/** Index of the first unanswered screen after `from`, or -1. */
export function nextUnansweredScreen(list: QuizScreen[], from: number, p: Partial<Profile>, unitsSet: boolean): number {
  for (let i = from + 1; i < list.length; i++) if (!isScreenAnswered(list[i], p, unitsSet)) return i
  return -1
}
