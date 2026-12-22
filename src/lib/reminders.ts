import type { Phone, RemindCount, RemindMethod } from './types'
import type { PlanDay } from './plan'
import { buildIcs, type CalEvent } from './ics'
import { firstName } from './name'

/** Pick or unpick an option in a list where one option ("off") can never be combined with others. */
export function toggleExclusive<T extends string>(current: T[], value: T, exclusive: T): T[] {
  if (value === exclusive) return current.includes(exclusive) ? [] : [exclusive]
  const without = current.filter((x) => x !== exclusive)
  return without.includes(value) ? without.filter((x) => x !== value) : [...without, value]
}
export const toggleMethod = (cur: RemindMethod[], m: RemindMethod) => toggleExclusive(cur, m, 'off' as RemindMethod)

/** Whatever is stored, Off is never combined with anything. */
export function normalizeMethods(m: RemindMethod[] | undefined): RemindMethod[] {
  const list = [...new Set(m ?? [])]
  return list.includes('off') && list.length > 1 ? ['off'] : list
}

export function migrateRemindStyle(old: string | undefined): RemindMethod[] {
  return old === 'push' || old === 'calendar' || old === 'inapp' || old === 'other' || old === 'off' ? [old] : []
}

export interface Caps { push: boolean; standalone: boolean; phone?: Phone }
export interface Channel { id: RemindMethod; label: string; status: 'ready' | 'needs-setup' | 'unsupported'; note: string }

export const METHOD_LABEL: Record<RemindMethod, string> = {
  push: 'Phone notifications', calendar: 'Calendar alerts', inapp: 'In app', other: 'Other app', off: 'Off',
}

/** One line per chosen option saying how it will be used on this device. */
export function reminderChannels(methods: RemindMethod[], caps: Caps, otherOk: boolean): Channel[] {
  return normalizeMethods(methods).filter((m) => m !== 'off').map((id): Channel => {
    const label = METHOD_LABEL[id]
    if (id === 'push') {
      if (!caps.push) return { id, label, status: 'unsupported', note: "This browser can't show phone notifications, so calendar alerts are used instead." }
      if (caps.phone === 'iphone' && !caps.standalone) return { id, label, status: 'needs-setup', note: 'Add the site to your Home Screen first (Share, then Add to Home Screen).' }
      return { id, label, status: 'needs-setup', note: 'Supported here. Allow notifications with the Test reminder button; delivery with the app closed comes with the reminder service.' }
    }
    if (id === 'calendar') return { id, label, status: 'ready', note: 'Download this week as a calendar file; every workout has alerts built in.' }
    if (id === 'inapp') return { id, label, status: 'ready', note: 'A banner shows when you open the app.' }
    return otherOk
      ? { id, label, status: 'ready', note: 'Alerts come in a calendar file your other app can import.' }
      : { id, label, status: 'needs-setup', note: 'Type its name and tap Connect.' }
  })
}

/** Methods that will really be used: push falls back to calendar alerts when unsupported. */
export function effectiveMethods(methods: RemindMethod[], caps: Caps): RemindMethod[] {
  const list = normalizeMethods(methods)
  if (list.includes('push') && !caps.push && !list.includes('calendar')) return [...list.filter((m) => m !== 'push'), 'calendar']
  return list.filter((m) => m !== 'push' || caps.push)
}

// ---- reminder text -----------------------------------------------------------
export type ReminderKind = 'morning' | 'workout' | 'meal' | 'shake' | 'checkin'

/**
 * Templates keep a {name} placeholder. The phone fills it in, so the name never has to be sent
 * to a notification server (Step 6 sends the template, the service worker adds the name).
 */
export const TEMPLATES: Record<ReminderKind, string> = {
  morning: "Hey {name}, today: {workout}. Aim for {kcal} kcal and {protein} g protein.",
  workout: 'Hey {name}, time for {workout}.',
  meal: 'Hey {name}, time to eat. Tick it off in the app.',
  shake: 'Hey {name}, shake time.',
  checkin: 'Hey {name}, Sunday check-in: tell us your sports days for next week.',
}

export function kindsFor(count: RemindCount): ReminderKind[] {
  return count === 'morning' ? ['morning'] : count === 'workouts' ? ['morning', 'workout'] : ['morning', 'workout', 'meal', 'shake']
}

export function fillTemplate(template: string, name: string | undefined, vars: Record<string, string | number> = {}): string {
  const all: Record<string, string | number> = { ...vars, name: firstName(name) || 'there' }
  return template.replace(/\{(\w+)\}/g, (m, k) => (k in all ? String(all[k]) : m))
}
export const reminderText = (kind: ReminderKind, name: string | undefined, vars: Record<string, string | number> = {}) =>
  fillTemplate(TEMPLATES[kind], name, vars)

export const workoutLabel = (d: Pick<PlanDay, 'focus'> & { label?: string }) => (d.focus === 'Rest' ? 'a rest day' : d.label ? d.label : `${d.focus} workout`)

/** A calendar file for the week's lifting days, with an alert on each. Built and personalised on the phone. */
export function buildWeekIcs(days: { date: string; focus: PlanDay['focus']; label?: string }[], name: string | undefined, mins: number, count: RemindCount, hour = 18): string {
  const events: CalEvent[] = days.filter((d) => d.focus !== 'Rest').map((d) => {
    const [y, m, dd] = d.date.split('-').map(Number)
    const start = new Date(y, m - 1, dd, hour, 0, 0)
    return {
      uid: `${d.date}-workout@muscle-app`,
      title: d.label ?? `${d.focus} workout`,
      description: reminderText('workout', name, { workout: d.label ? `your ${d.label} workout` : `your ${d.focus} workout` }),
      start,
      end: new Date(start.getTime() + mins * 60000),
      alarmMinutes: count === 'morning' ? [0] : [30, 0],
    }
  })
  return buildIcs(events)
}
