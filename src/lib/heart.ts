import type { DayCheck } from './daycheck'
import { isBadDay } from './daycheck'
import type { HealthCheck } from './health'
import type { Seen } from './tracker'
import { addDays, parseYmd, ymd } from './week'

/**
 * Their own regular heartbeat and their walking (Dan, January 2, 2027: "track heart rate and walking all the time",
 * "track their regular heartbeat and stuff like that for fitness"). It compares people only with themselves, works the same for
 * typed and measured numbers, and nothing of it is saved: it is worked out from the days each time. Sources: data/heart.ts.
 */
/** Days with a resting heart rate before we call anything regular. */
export const NEED = 5
const back = (date: string, n: number) => ymd(addDays(parseYmd(date), -n))
const median = (l: number[]): number => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
const spread = (l: number[]): number => { const m = l.reduce((a, b) => a + b, 0) / l.length; return Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length) }

export interface Regular {
  /** days in the last 30 with a number */ days: number
  /** beats a minute, when there are enough days */ bpm?: number
  /** where a normal day of theirs lies */ from?: number; to?: number
  /** today is clearly above their normal days */ up?: { bpm: number; over: number; /** days in a row */ days: number }
  /** the last 2 weeks against the month before: below 0 is slower */ change?: number
  /** worth a talk with a doctor */ talk?: 'high' | 'low'
}
/** Most people move about 3 beats in a week, and most never 10 (Quer 2020). So a normal day is at least 5 beats to each side, at most 10. */
export function regularOf(seen: readonly Seen[], today: string): Regular {
  const rest = seen.filter((d) => d.rest !== undefined && d.date <= today).map((d) => ({ date: d.date, v: d.rest! })).sort((a, b) => (a.date < b.date ? 1 : -1))
  const between = (from: number, to: number) => rest.filter((d) => d.date <= back(today, from) && d.date > back(today, to)).map((d) => d.v)
  const month = between(0, 30)
  if (month.length < NEED) return { days: month.length }
  const bpm = Math.round(median(month)), out: Regular = { days: month.length, bpm }
  // today is held against the days before it, never against itself
  const before = between(1, 31)
  if (before.length >= NEED) {
    const mid = Math.round(median(before)), side = Math.min(10, Math.max(5, Math.round(2 * spread(before)))), top = mid + side
    out.from = mid - side; out.to = top
    const now = rest[0]
    if (now.date === today && now.v > top) {
      let days = 0
      for (let d = today; rest.some((x) => x.date === d && x.v > top); d = back(d, 1)) days++
      out.up = { bpm: now.v, over: now.v - mid, days }
    }
  } else { out.from = bpm - 5; out.to = bpm + 5 }
  const late = between(0, 14), early = between(14, 44)
  if (late.length >= NEED && early.length >= NEED) { const c = Math.round(median(late) - median(early)); if (Math.abs(c) >= 3) out.change = c }
  if (bpm > 100) out.talk = 'high'; else if (bpm < 60) out.talk = 'low'
  return out
}

/** Ask once in the morning if today should be shorter. Never when today is easier already, or when they answered. */
export const asksHeart = (r: Regular, c: DayCheck | undefined, age?: number): boolean => !!r.up && !c?.heart && !c?.full && !isBadDay(c, age)

// ---- how fast for cardio -------------------------------------------------------------------------------------------
export interface Pace { easy: [number, number]; hard: [number, number] }
/**
 * From their age and their own resting heart rate: easy is 40 to 59% of the room between resting and highest, hard 60 to 84%.
 * Adults only, and never for someone who should see a doctor first.
 */
export function paceOf(r: Regular, p: { age?: number; health?: HealthCheck }): Pace | undefined {
  if (r.bpm === undefined || r.talk === 'high' || p.age === undefined || p.age < 18 || (p.health?.see && !p.health.ok)) return undefined
  const most = 207 - 0.7 * p.age, at = (x: number) => Math.round(r.bpm! + x * (most - r.bpm!))
  return { easy: [at(0.4), at(0.59)], hard: [at(0.6), at(0.84)] }
}
export const paceLine = (kind: 'zone2' | 'intervals', pace: Pace | undefined): string => !pace ? '' : kind === 'zone2'
  ? ` On a watch that is about ${pace.easy[0]} to ${pace.easy[1]} beats a minute for you.` : ` On a watch the easy parts are about ${pace.easy[0]} to ${pace.easy[1]} beats a minute for you, and the hard parts ${pace.hard[0]} to ${pace.hard[1]}.`

// ---- walking -------------------------------------------------------------------------------------------------------
export interface Walk { today?: number; /** steps a day over the last 7 whole days, from 3 days on */ usual?: number; /** against the 7 days before that */ change?: number }
/** Today is not over yet, so it never counts in the average. */
export function walkOf(seen: readonly Seen[], today: string): Walk {
  const mean = (from: number, to: number) => { const l = seen.filter((d) => d.steps !== undefined && d.date <= back(today, from) && d.date > back(today, to)).map((d) => d.steps!); return l.length >= 3 ? l.reduce((a, b) => a + b, 0) / l.length : undefined }
  const now = mean(1, 8), was = mean(8, 15), ten = (n: number) => Math.round(n / 10) * 10
  return { today: seen.find((d) => d.date === today)?.steps, ...(now === undefined ? {} : { usual: ten(now), ...(was === undefined ? {} : { change: ten(now) - ten(was) }) }) }
}

// ---- taking a pulse by hand ----------------------------------------------------------------------------------------
export const TAPS = 20
/** One tap for each beat. The middle gap counts, so one tap too late does no harm. */
export function pulseOf(taps: readonly number[]): number | undefined {
  if (taps.length < TAPS) return undefined
  const bpm = Math.round(60_000 / median(taps.slice(1).map((t, i) => t - taps[i])))
  return bpm >= 25 && bpm <= 200 ? bpm : undefined
}
/** After a long gap the count starts again. */
export const addTap = (taps: readonly number[], now: number): number[] => (taps.length && now - taps[taps.length - 1] > 3000 ? [now] : [...taps, now])
