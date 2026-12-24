import type { Phone, RemindCount, RemindMethod } from './types'
import type { PlanDay } from './plan'
import { buildIcs, type CalEvent } from './ics'
import { mealId, mealNames } from './food'
import { firstName } from './name'
import { atTime, isTime, mins, slotSpan, timeText, type DaySlot } from './freetime'
import { addDays, parseYmd, weekdayIndex, ymd } from './week'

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

export interface Caps { push: boolean; standalone: boolean; phone?: Phone; /** false = our reminder service is not running yet */ server?: boolean; /** they already said yes on this phone */ on?: boolean; ios?: [number, number] }
/** The version of iOS from the browser's own description, for example [16, 4]. */
export const iosVersion = (ua: string): [number, number] | undefined => { const m = /(?:iPhone|iPad|iPod).*? OS (\d+)_(\d+)/.exec(ua); return m ? [Number(m[1]), Number(m[2])] : undefined }
/** iPhones only offer notifications to an installed app, from iOS 16.4. In Safari itself the feature looks missing. */
export const canInstallForPush = (c: Caps): boolean => c.phone === 'iphone' && !c.standalone && (!c.ios || c.ios[0] > 16 || (c.ios[0] === 16 && c.ios[1] >= 4))
export interface Channel { id: RemindMethod; label: string; status: 'ready' | 'needs-setup' | 'unsupported'; note: string }

export const METHOD_LABEL: Record<RemindMethod, string> = {
  push: 'Phone notifications', calendar: 'Calendar alerts', inapp: 'In app', other: 'Other app', off: 'Off',
}

/** One line per chosen option saying how it will be used on this device. */
export function reminderChannels(methods: RemindMethod[], caps: Caps, otherOk: boolean): Channel[] {
  return normalizeMethods(methods).filter((m) => m !== 'off').map((id): Channel => {
    const label = METHOD_LABEL[id]
    if (id === 'push') {
      if (canInstallForPush(caps)) return { id, label, status: 'needs-setup', note: 'Add the site to your Home Screen first (Share, then Add to Home Screen).' }
      if (!caps.push) return { id, label, status: 'unsupported', note: "This browser can't show phone notifications, so calendar alerts are used instead." }
      if (caps.server === false) return { id, label, status: 'needs-setup', note: 'Our reminder service is not switched on yet, so calendar alerts are used until then.' }
      if (caps.on) return { id, label, status: 'ready', note: 'They arrive on this phone, also when the app is closed.' }
      return { id, label, status: 'needs-setup', note: 'Tap "Allow notifications" below.' }
    }
    if (id === 'calendar') return { id, label, status: 'ready', note: 'Download this week as a calendar file; every workout has alerts built in.' }
    if (id === 'inapp') return { id, label, status: 'ready', note: 'A banner shows when you open the app.' }
    return otherOk
      ? { id, label, status: 'ready', note: 'Alerts come in a calendar file your other app can import.' }
      : { id, label, status: 'needs-setup', note: 'Type its name and tap Connect.' }
  })
}

/** Methods that will really be used: push falls back to calendar alerts when it can not work here. */
export function effectiveMethods(methods: RemindMethod[], caps: Caps): RemindMethod[] {
  const list = normalizeMethods(methods), works = caps.push && caps.server !== false
  if (list.includes('push') && !works && !list.includes('calendar')) return [...list.filter((m) => m !== 'push'), 'calendar']
  return list.filter((m) => m !== 'push' || works)
}

// ---- reminder text -----------------------------------------------------------
export type ReminderKind = 'morning' | 'workout' | 'meal' | 'shake' | 'checkin' | 'bed' | 'streak' | 'event'
export const KINDS: ReminderKind[] = ['morning', 'workout', 'meal', 'shake', 'checkin', 'event', 'streak', 'bed']
export const KIND_LABEL: Record<ReminderKind, string> = { morning: "The day's plan", workout: 'Workout', meal: 'Meals', shake: 'Shake', checkin: 'Sunday check-in', bed: 'Bedtime', streak: 'My streak', event: 'My own events' }

/**
 * Templates keep a {name} placeholder. The phone fills it in, so the name never has to be sent
 * to a notification server (the server gets the template, the service worker adds the rest).
 */
export const TEMPLATES: Record<ReminderKind, string> = {
  morning: "Hey {name}, today: {workout}. Aim for {kcal} kcal and {protein} g protein.",
  workout: 'Hey {name}, time for {workout}.',
  meal: 'Hey {name}, did you have your {meal}? One tap logs it.',
  shake: 'Hey {name}, did you drink your shake yet?',
  checkin: 'Hey {name}, time for your Sunday check-in. Weigh in, see your week and plan the next one.',
  bed: 'Hey {name}, bed in 30 minutes. Put the screens away. Sleep is when your muscles grow.',
  streak: 'Hey {name}, nothing logged yet today. One thing keeps your {streak}-day streak going.',
  event: 'Hey {name}, {event} starts at {time}.',
}

export function kindsFor(count: RemindCount): ReminderKind[] {
  return count === 'morning' ? ['morning'] : count === 'workouts' ? ['morning', 'workout', 'checkin', 'event'] : KINDS.filter((k) => k !== 'bed') // bedtime is only on when they ask for it
}

export function fillTemplate(template: string, name: string | undefined, vars: Record<string, string | number> = {}): string {
  const all: Record<string, string | number> = { ...vars, name: firstName(name) || 'there' }
  return template.replace(/\{(\w+)\}/g, (m, k) => (k in all ? String(all[k]) : m))
}
export const reminderText = (kind: ReminderKind, name: string | undefined, vars: Record<string, string | number> = {}) =>
  fillTemplate(TEMPLATES[kind], name, vars)


// ---- when each reminder goes off ---------------------------------------------------------------------
export interface ReminderTimes {
  morning: string; shake: string; checkin: string
  /** minutes before a workout */
  lead: number
  quietFrom: string; quietTo: string; wake: string; sleep: string
  /** which reminders, once they changed the list */
  on?: ReminderKind[]
}
export const DEFAULT_REMIND: ReminderTimes = { morning: '08:00', shake: '16:00', checkin: '18:00', lead: 30, quietFrom: '22:00', quietTo: '07:00', wake: '07:00', sleep: '23:00' }

/** Quiet hours can run past midnight. */
export function isQuiet(t: string, from: string, to: string): boolean {
  const x = mins(t), a = mins(from), b = mins(to)
  return a === b ? false : a < b ? x >= a && x < b : x >= a || x < b
}
/** Meal times spread over the day: an hour after waking up until 3 hours before bed. */
export function mealTimes(n: number, wake: string, sleep: string): string[] {
  const a = mins(wake) + 60, bed = mins(sleep) <= mins(wake) ? mins(sleep) + 1440 : mins(sleep), b = Math.max(a, bed - 180)
  return Array.from({ length: n }, (_, k) => { const m = Math.round((n < 2 ? (a + b) / 2 : a + ((b - a) * k) / (n - 1)) / 15) * 15; return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` })
}

export interface Reminder {
  /** date and kind, for example "2026-12-22-workout". It says nothing personal. */
  id: string
  kind: ReminderKind
  at: number
  /** what a server may see: words with empty places */
  template: string
  /** the real text, filled in on this phone */
  text: string
}
type Day = Pick<PlanDay, 'focus'> & { date: string; label?: string; kcal: number; protein: number; done?: boolean }
export interface ScheduleInput {
  days: Day[]; slots: Record<string, DaySlot>; times: Partial<ReminderTimes>; count: RemindCount
  /** the usual workout time */
  start: string
  meals: number; name?: string
  /** no numbers for people under 18, or who hid them */
  plain?: boolean
  /** another bedtime on some evenings, in minutes from midnight at the start of that day */
  beds?: Record<string, number>
  /** what they already had, by date: ids of meals, and "shake" */
  had?: Record<string, string[]>
  /** the streak, and the evenings to say something about it when nothing was logged */
  streak?: { n: number; dates: string[] }
  /** their own events that want a reminder. What they are never leaves the phone */
  events?: { title: string; at: number; lead: number }[]
}
/** in the calendar file next to the plan: their typed events and the food plan */
export interface FileExtra { more?: CalEvent[] }
const PLAIN_MORNING = 'Hey {name}, today: {workout}. Eat good meals and drink enough.'
export const startOf = (date: string, slots: Record<string, DaySlot>, start: string): string => (slots[date]?.usual ? undefined : slots[date]?.start) ?? (isTime(start) ? start : '18:00')

const hhmm = (x: Date) => `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`
/** Every reminder for these days, oldest first. Nothing goes off in the quiet hours, except the bedtime they asked for. */
export function buildSchedule(i: ScheduleInput): Reminder[] {
  const t = { ...DEFAULT_REMIND, ...i.times }, on = t.on ?? kindsFor(i.count), out: Reminder[] = []
  for (const d of i.days) {
    const vars = { workout: d.focus === 'Rest' ? 'a rest day' : d.label ? `your ${d.label} workout` : `your ${d.focus} workout`, kcal: d.kcal, protein: d.protein }
    const had = i.had?.[d.date] ?? []
    const add = (kind: ReminderKind, at: number, id = kind as string, more: Record<string, string | number> = {}) => {
      const hm = hhmm(new Date(at))
      if (!on.includes(kind) || (kind !== 'bed' && isQuiet(hm, t.quietFrom, t.quietTo))) return
      const template = kind === 'morning' && i.plain ? PLAIN_MORNING : TEMPLATES[kind]
      out.push({ id: `${d.date}-${id}`, kind, at, template, text: fillTemplate(template, i.name, { ...vars, ...more }) })
    }
    add('morning', atTime(d.date, t.morning))
    if (d.focus !== 'Rest' && !d.done) add('workout', atTime(d.date, startOf(d.date, i.slots, i.start)) - t.lead * 60_000)
    const names = mealNames(i.meals)
    mealTimes(names.length, t.wake, t.sleep).forEach((m, k) => { if (!had.includes(mealId(names[k]))) add('meal', atTime(d.date, m), `meal${k + 1}`, { meal: names[k].toLowerCase() }) })
    if (i.streak?.dates.includes(d.date)) add('streak', atTime(d.date, '19:30'), 'streak', { streak: i.streak.n })
    if (!had.includes('shake')) add('shake', atTime(d.date, t.shake))
    // a bedtime after midnight belongs to the evening before it
    const bed = i.beds?.[d.date]
    add('bed', (bed === undefined ? atTime(d.date, t.sleep) + (mins(t.sleep) < mins(t.wake) ? 86400_000 : 0) : atTime(d.date, '00:00') + bed * 60_000) - 30 * 60_000)
    if (weekdayIndex(parseYmd(d.date)) === 6) add('checkin', atTime(d.date, t.checkin))
  }
  if (on.includes('event')) (i.events ?? []).forEach((e) => {
    const x = new Date(e.at), time = timeText(hhmm(x)), at = e.at - e.lead * 60_000
    if (isQuiet(hhmm(new Date(at)), t.quietFrom, t.quietTo)) return
    const date = ymd(x), n = out.filter((r) => r.id.startsWith(`${date}-event`)).length + 1
    out.push({ id: `${date}-event${n}`, kind: 'event', at, template: TEMPLATES.event, text: fillTemplate(TEMPLATES.event, i.name, { event: e.title, time }) })
  })
  // at the same minute the plan for the day comes last, because only the last one is shown
  return out.sort((a, b) => a.at - b.at || Number(a.kind === 'morning') - Number(b.kind === 'morning'))
}

const TITLE: Record<ReminderKind, string> = { morning: "Today's plan", workout: 'Workout', meal: 'Time to eat', shake: 'Shake', checkin: 'Sunday check-in', bed: 'Bedtime', streak: 'Your streak', event: 'Your event' }
/** Workouts as calendar events. */
export function workoutEvents(i: Pick<ScheduleInput, 'days' | 'slots' | 'start' | 'name'> & { full: number; alarms: number[] }): CalEvent[] {
  return i.days.filter((d) => d.focus !== 'Rest').map((d) => {
    const x = slotSpan(d.date, { ...i.slots[d.date], start: startOf(d.date, i.slots, i.start) }, i.full)
    return { uid: `${d.date}-workout@muscle-app`, title: d.label ?? `${d.focus} workout`, description: reminderText('workout', i.name, { workout: d.label ? `your ${d.label} workout` : `your ${d.focus} workout` }), start: new Date(x.start), end: new Date(x.end), alarmMinutes: i.alarms }
  })
}
/** The calendar file: every workout, and every other reminder as a short event with an alert. Made on the phone. */
export function planIcs(i: ScheduleInput & FileExtra & { full: number }): string {
  const t = { ...DEFAULT_REMIND, ...i.times }, on = t.on ?? kindsFor(i.count)
  const rest = buildSchedule(i).filter((r) => r.kind !== 'workout' && r.kind !== 'streak' && r.kind !== 'event') // a calendar can not know what was logged, and has their own events already
  return buildIcs([
    ...workoutEvents({ ...i, alarms: on.includes('workout') ? [...new Set([t.lead, 0])] : [0] }),
    ...rest.map((r) => ({ uid: `${r.id}@muscle-app`, title: TITLE[r.kind], description: r.text, start: new Date(r.at), end: new Date(r.at + 10 * 60_000), alarmMinutes: [0] })),
    ...(i.more ?? []),
  ])
}
/** The last day of a change, so nobody forgets it. */
export const endDateEvent = (until: string): CalEvent => { const start = new Date(atTime(until, '18:00')); return { uid: `${until}-times@muscle-app`, title: 'Changed workout times end today', description: 'Your normal workout times come back tomorrow, unless you keep these.', start, end: new Date(start.getTime() + 10 * 60_000), alarmMinutes: [0] } }
/** The newest reminder that is due today, for the banner in the app. */
export const dueNow = (list: Reminder[], now: number): Reminder | undefined => list.filter((r) => r.at <= now && now - r.at < 3 * 3600_000).at(-1)
export const nextDays = (today: string, n: number): string[] => Array.from({ length: n }, (_, k) => ymd(addDays(parseYmd(today), k)))
