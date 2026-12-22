import { addDays, parseYmd, ymd } from './week'

/** One number per day, keyed by date: body weight in kg, or waist in cm. */
export type Daily = Record<string, number>
const back = (date: string, n: number) => ymd(addDays(parseYmd(date), -n))

/** The average of the 7 days that end on this date, and how many times they weighed in. One weigh-in can be off, an average less so. */
export function weekAvg(w: Daily, date: string): { kg: number; n: number } | undefined {
  const list: number[] = []
  for (let k = 0; k < 7; k++) { const v = w[back(date, k)]; if (v !== undefined) list.push(v) }
  return list.length ? { kg: list.reduce((a, b) => a + b, 0) / list.length, n: list.length } : undefined
}

export interface WeekTrend { now?: number; before?: number; /** kg this week, + is up */ change?: number; /** percent of body weight a week */ rate?: number; /** too few weigh-ins to be sure */ rough: boolean }
/**
 * This week's average against last week's. With fewer than 2 weigh-ins in either week it is a rough guess,
 * so then the two weeks before that are used as well when they exist.
 */
export function weekTrend(w: Daily, date: string): WeekTrend {
  const a = weekAvg(w, date), b = weekAvg(w, back(date, 7)), c = weekAvg(w, back(date, 14))
  const rough = !a || !b || a.n < 2 || b.n < 2
  if (!a || !b) return { now: a?.kg, before: b?.kg, rough }
  const change = a.kg - b.kg
  const rate = rough && c ? ((a.kg - c.kg) / c.kg) * 50 : (change / b.kg) * 100
  return { now: a.kg, before: b.kg, change, rate: Math.round(rate * 100) / 100, rough }
}
/** Enough weigh-ins to act on: two good weeks, or three weeks with at least one each. */
export const canJudge = (w: Daily, date: string): boolean => {
  const t = weekTrend(w, date)
  return t.rate !== undefined && (!t.rough || weekAvg(w, back(date, 14)) !== undefined)
}

export interface TrendPoint { date: string; t: number; kg?: number; avg?: number; lo?: number; hi?: number; band?: [number, number] }
/** Points for the weight chart: every weigh-in, the smoothed line, and where the plan aims (percent a week, from the first average). */
export function trendPoints(w: Daily, from: string, to: string, aim?: { min: number; max: number }): TrendPoint[] {
  const out: TrendPoint[] = []
  let first: { avg: number; t: number } | undefined
  for (let d = parseYmd(from), k = 0; ymd(d) <= to && k < 800; d = addDays(d, 1), k++) {
    const date = ymd(d), avg = weekAvg(w, date)?.kg, t = d.getTime()
    if (avg === undefined && w[date] === undefined) continue
    if (avg !== undefined) first ??= { avg, t }
    const weeks = first ? (t - first.t) / (7 * 86_400_000) : 0
    out.push({ date, t, kg: w[date], avg, ...(aim && first ? { band: [first.avg * (1 + (aim.min / 100) * weeks), first.avg * (1 + (aim.max / 100) * weeks)] as [number, number] } : {}) })
  }
  return out
}

/** Has the waist grown over the last month or so? Needs two measurements at least 3 weeks apart. */
export function waistTrend(w: Daily, date: string): 'up' | 'same' | 'down' | undefined {
  const all = Object.keys(w).filter((d) => d <= date).sort()
  const last = all[all.length - 1]
  if (!last || last < back(date, 35)) return undefined
  const old = all.filter((d) => d <= back(last, 21)).pop()
  if (!old) return undefined
  const d = w[last] - w[old]
  return d > 1 ? 'up' : d < -1 ? 'down' : 'same'
}
