import { PEP, SLEEP_TIPS, type Mood } from '../data/pep'
import type { DayCheck } from './daycheck'
import { addDays, parseYmd, ymd } from './week'

/** Hours a night by age (CDC, from the sleep medicine societies). No `max` means there is no upper number for that age. */
const NEEDS: { to: number; min: number; max?: number }[] = [{ to: 12, min: 9, max: 12 }, { to: 17, min: 8, max: 10 }, { to: 60, min: 7 }, { to: 64, min: 7, max: 9 }, { to: Infinity, min: 7, max: 8 }]
export const needFor = (age = 30): { min: number; max?: number } => { const { min, max } = NEEDS.find((n) => age <= n.to)!; return { min, ...(max ? { max } : {}) } }
export const needText = (age?: number): string => { const n = needFor(age); return n.max ? `${n.min} to ${n.max} hours` : `at least ${n.min} hours` }

export const MAX_HOURS = 16
/** Halves when people fill it in, to the minute when a watch does. */
export const okHours = (h: unknown): h is number => typeof h === 'number' && h >= 0 && h <= MAX_HOURS && Math.abs(h * 60 - Math.round(h * 60)) < 1e-6
const isHalf = (h: number) => h * 2 === Math.round(h * 2)
/** To the minute: "8 h 32 min". */
export const exactText = (h: number): string => { const m = Math.round(h * 60); return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` }
/** Under a bar, where there is little room: "8:32" or "7.5". */
export const shortHours = (h: number): string => (isHalf(h) ? String(h) : `${Math.floor(Math.round(h * 60) / 60)}:${String(Math.round(h * 60) % 60).padStart(2, '0')}`)
export const hoursText = (h: number): string => !isHalf(h) ? exactText(h) : `${h % 1 ? `${h >= 1 ? Math.floor(h) : ''}½` : h} ${h === 1 || h === 0.5 ? 'hour' : 'hours'}`

/** Up to an hour under is a normal night. More than that is short, and 3 hours or more under is very short. */
export type Night = 'tiny' | 'short' | 'okay' | 'good'
export function nightOf(h: number, age?: number): Night {
  const under = needFor(age).min - h
  return under <= 0 ? 'good' : under <= 1 ? 'okay' : under < 3 ? 'short' : 'tiny'
}

/** The words for today. The same all day, another one tomorrow. */
const pick = (list: { text: string; minor?: false }[], age: number | undefined, day: number): string => { const l = list.filter((x) => x.minor !== false || (age ?? 30) >= 18); return l[((day % l.length) + l.length) % l.length].text }
const dayNo = (date: string): number => Math.round(parseYmd(date).getTime() / 86400000)
export function moodOf(c: DayCheck | undefined, age?: number): Mood | undefined {
  const n = c?.hours === undefined ? undefined : nightOf(c.hours, age)
  if (n === 'tiny' || n === 'short') return n
  if (c?.sleep === 'bad') return 'short'
  if (c?.sore === 'very') return 'sore'
  return n === 'okay' || c?.sleep === 'okay' ? 'okay' : n || c?.sleep ? 'good' : undefined
}
export const pepFor = (c: DayCheck | undefined, age: number | undefined, date: string): string | undefined => { const m = moodOf(c, age); return m && pick(PEP[m], age, dayNo(date)) }
export const tipFor = (age: number | undefined, date: string): string => pick(SLEEP_TIPS, age, dayNo(date))

/** What to do with the day after a short night. */
export function dayAdvice(c: DayCheck | undefined, age: number | undefined, workout: boolean): string | undefined {
  const m = moodOf(c, age)
  if (m === 'tiny') return workout ? 'You can move this workout to another day, or take an easy walk instead. If you do train, keep the weights light.' : 'Take it easy today, and go to bed early if you can.'
  if (m === 'short') return workout ? 'If you can, train earlier today instead of late in the evening. A 20 minute nap can help too.' : 'A 20 minute nap can help, and so does going to bed a little earlier tonight.'
  return undefined
}

export const hhmm = (min: number): string => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

// ---- the week and bedtime ------------------------------------------------------------------------------
export interface NightLog { date: string; hours?: number }
export const lastNights = (checks: Record<string, DayCheck>, today: string, n = 7): NightLog[] =>
  Array.from({ length: n }, (_, k) => { const date = ymd(addDays(parseYmd(today), k - n + 1)); return { date, hours: checks[date]?.hours } })
export function sleepWeek(checks: Record<string, DayCheck>, today: string, age?: number): { nights: NightLog[]; count: number; average?: number; enough: number; text: string; often: boolean } {
  const nights = lastNights(checks, today), known = nights.flatMap((x) => (x.hours === undefined ? [] : [x.hours])), min = needFor(age).min
  const average = known.length ? known.reduce((a, b) => a + b, 0) / known.length : undefined, enough = known.filter((h) => h >= min).length
  const two = lastNights(checks, today, 14).filter((x) => x.hours !== undefined && ['short', 'tiny'].includes(nightOf(x.hours, age))).length
  const text = average === undefined ? 'Tell us your hours in the daily check, and your week shows up here.'
    : known.length < 3 ? 'A few more nights and we can see how your week looks.'
      : average >= min ? 'You are getting the sleep your muscles need. Keep it up.'
        : average >= min - 1 ? 'You are close. Going to bed 30 minutes earlier would get you there.'
          : 'Your body could use more sleep. Try going to bed a little earlier each night this week.'
  return { nights, count: known.length, average, enough, text, often: two >= 8 }
}
/** Is their average enough for their age? Judged on the number they see, so 7 hours is never "close" to 7. Needs 3 nights. */
export interface SleepWord { word: 'Good' | 'Almost enough' | 'Too little' | 'A lot'; good: boolean; text: string }
export function sleepWord(average: number | undefined, nights: number, age?: number): SleepWord | undefined {
  if (average === undefined || nights < 3) return undefined
  const a = Math.round(average * 10) / 10, { min, max } = needFor(age), need = `People your age need ${needText(age)} a night.`
  if (max && a > max) return { word: 'A lot', good: true, text: `${need} You sleep more than that. If you still feel tired, tell ${(age ?? 30) < 18 ? 'a parent or a doctor' : 'a doctor'}.` }
  if (a >= min) return { word: 'Good', good: true, text: `${need} You are getting it, so your muscles get their time to repair.` }
  const short = Math.max(5, Math.round(((min - a) * 60) / 5) * 5), by = short < 60 ? `${short} minutes` : `${Math.round(short / 6) / 10} ${short === 60 ? 'hour' : 'hours'}`
  return a >= min - 1 ? { word: 'Almost enough', good: false, text: `${need} You are about ${by} short. Going to bed a little earlier gets you there.` }
    : { word: 'Too little', good: false, text: `${need} You are about ${by} short. Start small: 15 to 30 minutes earlier tonight.` }
}
/** When to be in bed, in minutes of the day: the hours they need plus 15 minutes to fall asleep. Adults aim for 8 hours, so a normal night is still enough. */
export const aimFor = (age?: number): number => { const n = needFor(age); return n.max ? (n.min + n.max) / 2 : n.min + 1 }
export const bedtimeFor = (wake: string, age?: number): number => bedFor(wake, aimFor(age))
const bedFor = (wake: string, hours: number): number => {
  const m = Number(wake.slice(0, 2)) * 60 + Number(wake.slice(3)) - hours * 60 - 15
  return ((Math.round(m / 15) * 15) % 1440 + 1440) % 1440
}
/** Every bedtime that gives enough sleep, from the longest night to the shortest, with ours marked. Ages without an upper number get up to 10 hours. */
export function bedtimesFor(wake: string, age?: number): { hours: number; bed: number; best: boolean }[] {
  const { min, max = 10 } = needFor(age)
  return halves(min, max).reverse().map((hours) => ({ hours, bed: bedFor(wake, hours), best: hours === aimFor(age) }))
}
const halves = (from: number, to: number): number[] => Array.from({ length: (to - from) * 2 + 1 }, (_, k) => from + k / 2)
/** What people can tap for one night. Less or more than this goes with the half hour buttons. */
export const HOUR_CHOICES = halves(3, 12)
/** Times to get up, every half hour from 4 AM to noon. Any other time can be typed. */
export const WAKE_CHOICES = halves(4, 12).map((h) => hhmm(h * 60))

// ---- the times they really kept --------------------------------------------------------------------------
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
const wrap = (m: number) => ((m % 1440) + 1440) % 1440
export const FALL_ASLEEP = 15
/** Hours asleep between two times: time in bed less 15 minutes to fall asleep, in halves. Undefined when it can not be right. */
export function hoursBetween(bed: string, up: string): number | undefined {
  const h = (wrap(mins(up) - mins(bed)) - FALL_ASLEEP) / 60
  return h > 0 && okHours(h) ? h : undefined
}
/** A new time in the check. Once both are known the hours follow from them. */
export function withTimes(c: DayCheck | undefined, t: { bed?: string; up?: string }): DayCheck {
  const next = { ...c, ...t, full: undefined }, h = next.bed && next.up ? hoursBetween(next.bed, next.up) : undefined
  return h === undefined ? next : { ...next, hours: h }
}
/** The last night with both times, so a normal night is one tap. */
export function lastTimes(checks: Record<string, DayCheck>, before: string): { bed: string; up: string } | undefined {
  const d = Object.keys(checks).filter((k) => k < before && checks[k].bed && checks[k].up).sort().pop()
  return d ? { bed: checks[d].bed!, up: checks[d].up! } : undefined
}
/** An average that understands midnight: 23:30 and 00:30 make 00:00. `from` is an hour nobody goes to bed or gets up around. */
const averageTime = (list: string[], from: number) => wrap(Math.round(list.reduce((a, t) => a + wrap(mins(t) - from), 0) / list.length / 5) * 5 + from)
export interface RealTimes { nights: number; bed: number; up: number; /** the bedtime that fits when they really get up */ goal: number; /** minutes later than that, below zero is earlier */ late: number; /** a small step for tonight, when it helps */ tonight?: number; /** they really get up at another time than the app thinks */ wake?: number; text: string }
/** When they really went to bed and got up in the last 14 nights, next to what they need. Needs 3 nights. */
export function realTimes(checks: Record<string, DayCheck>, today: string, wake: string, age?: number): RealTimes | undefined {
  const l = lastNights(checks, today, 14).map((x) => checks[x.date]).filter((c): c is DayCheck & { bed: string; up: string } => !!c?.bed && !!c.up)
  if (l.length < 3) return undefined
  const bed = averageTime(l.map((c) => c.bed), 720), up = averageTime(l.map((c) => c.up), 1080), goal = bedtimeFor(hhmm(up), age)
  const late = wrap(bed - goal + 720) - 720, known = l.flatMap((c) => (c.hours === undefined ? [] : [c.hours])), slept = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 0
  const enough = slept >= needFor(age).min, off = Math.abs(wrap(up - mins(wake) + 720) - 720) >= 30
  const tonight = !enough && late > 10 ? wrap(bed - Math.min(30, Math.round(late / 5) * 5)) : undefined
  const text = enough ? 'You get enough sleep with these times. Keep them, also on weekends.'
    : tonight !== undefined ? `You go to bed about ${late >= 60 ? hoursText(Math.round(late / 30) / 2) : `${Math.round(late / 5) * 5} minutes`} later than your body needs. A small step is enough: a bit earlier every few nights.`
      : 'You go to bed on time but sleep less than you need. A dark, cool room and no screen in bed can help.'
  return { nights: l.length, bed, up, goal, late, ...(tonight === undefined ? {} : { tonight }), ...(off ? { wake: up } : {}), text }
}
