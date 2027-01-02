import type { Best } from './records'
import { weekAvg, type Daily } from './trend'
import { addDays, parseYmd, weekStart, ymd } from './week'

/**
 * Gains by real calendar time (Dan, December 31, 2026): a week from Monday to Sunday, the month with as many days as it has,
 * the year, and the total since the start. Used for weight, lifts, waist, measurements and sleep.
 */
export type Span = 'week' | 'month' | 'year' | 'total'
export const SPANS: Span[] = ['week', 'month', 'year', 'total']
export interface Period { span: Span; from: string; to: string; /** short, for a button */ label: string; /** the days, in words */ days: string }

const text = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', o).format(d)
const short = (d: Date) => text(d, { month: 'short', day: 'numeric' })
/** The week, month or year with this day in it, or `shift` of them later (negative is earlier). `first` is the first day they have a number for. */
export function periodAt(span: Span, today: string, first: string, shift = 0): Period {
  const t = parseYmd(today), y = t.getFullYear()
  if (span === 'week') {
    const a = addDays(weekStart(t), 7 * shift), b = addDays(a, 6)
    return { span, from: ymd(a), to: ymd(b), label: shift === 0 ? 'This week' : shift === -1 ? 'Last week' : short(a), days: `${text(a, { weekday: 'short' })}, ${short(a)} to ${text(b, { weekday: 'short' })}, ${short(b)}` }
  }
  if (span === 'month') {
    const a = new Date(y, t.getMonth() + shift, 1), b = new Date(a.getFullYear(), a.getMonth() + 1, 0), name = text(a, { month: 'long' })
    return { span, from: ymd(a), to: ymd(b), label: name, days: `${name}${a.getFullYear() === y ? '' : ` ${a.getFullYear()}`}, ${b.getDate()} days` }
  }
  if (span === 'year') return { span, from: `${y + shift}-01-01`, to: `${y + shift}-12-31`, label: String(y + shift), days: `January to December ${y + shift}` }
  return { span, from: first, to: today, label: 'Total', days: `Since ${text(parseYmd(first), { month: 'short', day: 'numeric', year: 'numeric' })}` }
}

/** Numbers over time. `at` is the value that counts on a day, or nothing when there is none for it. */
export interface Series { days: string[]; at: (date: string) => number | undefined }
/** Body weight: the average of the 7 days up to that day, so one odd weigh-in does not make a gain. On a Sunday that is Monday to Sunday. */
export const weightSeries = (w: Daily): Series => ({ days: Object.keys(w).sort(), at: (d) => weekAvg(w, d)?.kg })
/** Things measured now and then: the newest number up to that day. */
export function lastSeries(w: Daily): Series {
  const days = Object.keys(w).sort()
  return { days, at: (d) => { const x = days.filter((k) => k <= d).pop(); return x === undefined ? undefined : w[x] } }
}
/** A lift: the best so far on that day, so a light day never looks like a loss. */
export function bestSeries(list: readonly Best[], val: (b: Best) => number): Series {
  const best: Daily = {}
  let top = 0
  for (const b of list) { top = Math.max(top, val(b)); if (top > 0) best[b.date] = top }
  return lastSeries(best)
}

/** What changed in this time, + is up: from where they ended the time before, or else from the first number in it. */
export function gainIn({ days, at }: Series, { from, to }: Pick<Period, 'from' | 'to'>, today: string): number | undefined {
  const inside = days.filter((d) => d >= from && d <= to && d <= today)
  if (!inside.length) return undefined
  const before = at(ymd(addDays(parseYmd(from), -1)))
  if (before === undefined && inside.length < 2) return undefined
  const end = at(to < today ? to : today) ?? at(inside[inside.length - 1])!
  return end - (before ?? at(inside[0])!)
}
export interface Piece { key: string; label: string; gain: number }
/** A month week by week, a year month by month, and the total year by year, newest first. */
export const pieces = (s: Series, p: Period, today: string): Piece[] => (s.days.length ? piecesOf(p, today, (x) => gainIn(s, x, today)) : [])
/** The same for any number of a time, such as the average hours of sleep. */
export function piecesOf(p: Period, today: string, value: (x: Period) => number | undefined): Piece[] {
  const inner: Span | undefined = p.span === 'month' ? 'week' : p.span === 'year' ? 'month' : p.span === 'total' ? 'year' : undefined
  if (!inner) return []
  const out: Piece[] = [], end = p.to < today ? p.to : today
  for (let d = p.from; d <= end;) {
    const x = periodAt(inner, d, d), gain = value(x)
    if (gain !== undefined) out.push({ key: x.from, label: inner === 'week' ? `${short(parseYmd(x.from))} to ${short(parseYmd(x.to))}` : x.label, gain })
    d = ymd(addDays(parseYmd(x.to), 1))
  }
  return out.reverse()
}
/** The average of what was filled in, such as hours of sleep. */
export function averageIn(w: Daily, { from, to }: Pick<Period, 'from' | 'to'>): number | undefined {
  const l = Object.keys(w).filter((d) => d >= from && d <= to).map((d) => w[d])
  return l.length ? l.reduce((a, b) => a + b, 0) / l.length : undefined
}
/** Where the marks under a chart go: every day of a week, every 7 days of a month, every second month of a year. */
export function marks(p: Period): string[] | undefined {
  if (p.span === 'total') return undefined
  const a = parseYmd(p.from)
  if (p.span === 'week') return Array.from({ length: 7 }, (_x, k) => ymd(addDays(a, k)))
  if (p.span === 'year') return [0, 2, 4, 6, 8, 10].map((k) => ymd(new Date(a.getFullYear(), k, 1)))
  const last = parseYmd(p.to).getDate()
  return [1, 8, 15, 22, last].map((k) => ymd(new Date(a.getFullYear(), a.getMonth(), k)))
}
export const markText = (span: Span, t: number): string => text(new Date(t), span === 'week' ? { weekday: 'short' } : span === 'year' ? { month: 'short' } : span === 'month' ? { month: 'short', day: 'numeric' } : { month: 'short', year: '2-digit' })
