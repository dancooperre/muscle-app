import { isMain } from '../data/mainlifts'
import { getExercise, isHold } from '../data/exercises'
import { liftHistory, type Best } from './records'
import { countSize, workoutDates, type Badge, type Size, type Source } from './milestones'
import { addDays, parseYmd, weekdayIndex, ymd } from './week'

/**
 * Badges for getting stronger and for showing up. Each one compares people with their own past, never with others and never with a set weight.
 * Consistency is a total of weeks, not a streak: a week off takes nothing away.
 */
const BESTS = [10, 25, 50, 100, 250, 500, 1000], WEEKS = [4, 12, 26, 52]
export const nextBests = (n: number): number => BESTS.find((x) => x > n) ?? (Math.floor(n / 1000) + 1) * 1000
export const nextWeeks = (n: number): number => WEEKS.find((x) => x > n) ?? (Math.floor(n / 52) + 1) * 52
/** How much stronger, in percent of where they started. */
export const GAINS = [50, 100, 200] as const
/** A first guess is often far too light, so a gain counts from the best of the first 3 times, and only after 4 weeks. */
const FIRST_TIMES = 3, GAIN_DAYS = 28
/** Beating a best on this many exercises in one workout is a big day. New exercises get better every time, so they join after 3 times. */
export const BIG_DAYS = [3, 5] as const
/** Stuck: at least this long and this many times with no new best. */
export const STUCK_DAYS = 42, STUCK_TIMES = 4
export const STEADY_NEEDS = 2

const span = (a: string, b: string) => Math.round((parseYmd(b).getTime() - parseYmd(a).getTime()) / 864e5)
const beatsBest = (b: Best, top: Best) => b.kg > top.kg + 0.01 || (Math.abs(b.kg - top.kg) <= 0.01 && b.reps > top.reps)
/** One number for how strong a day was: the estimated max, or reps or seconds for moves without a weight. */
const power = (exId: string, list: Best[]) => (list.some((b) => b.max > 0) ? { of: (b: Best) => b.max, what: isMain(getExercise(exId)) ? 'Your max' : 'Your strength', low: 0.1 } : { of: (b: Best) => (b.kg > 0 ? 0 : b.reps), what: isHold(getExercise(exId)) ? 'Your longest hold' : 'Your most reps', low: 5 })

interface NewBest { date: string; exId: string; /** how often they had done it before */ times: number; /** days and times since the last best */ stuckDays: number; stuckTimes: number }
export function newBests(h: Record<string, Best[]>): NewBest[] {
  const out: NewBest[] = []
  for (const [exId, list] of Object.entries(h)) {
    let top = list[0], at = 0
    for (let k = 1; k < list.length; k++) if (beatsBest(list[k], top)) {
      out.push({ date: list[k].date, exId, times: k, stuckDays: span(top.date, list[k].date), stuckTimes: k - at - 1 })
      top = list[k]; at = k
    }
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}
export interface Gain { exId: string; /** percent over the start */ pct: number; date: string }
/** Every time an exercise reached a new high over where it started. */
function gains(h: Record<string, Best[]>): Gain[] {
  return Object.entries(h).flatMap(([exId, list]) => {
    const p = power(exId, list), base = Math.max(0, ...list.slice(0, FIRST_TIMES).map(p.of))
    if (list.length <= FIRST_TIMES || base < p.low) return []
    return list.slice(FIRST_TIMES).filter((b) => span(list[0].date, b.date) >= GAIN_DAYS).map((b) => ({ exId, date: b.date, pct: (p.of(b) / base - 1) * 100 }))
  }).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}
/** The day each good week was made: the second workout of that week. */
export function steadyWeeks(dates: string[]): string[] {
  const seen: Record<string, number> = {}, out: string[] = []
  for (const d of dates) { const w = ymd(addDays(parseYmd(d), -weekdayIndex(parseYmd(d)))); seen[w] = (seen[w] ?? 0) + 1; if (seen[w] === STEADY_NEEDS) out.push(d) }
  return out
}

const GAIN_NAME: Record<number, string> = { 50: 'Half as strong again', 100: 'Twice as strong', 200: 'Three times as strong' }
const GAIN_HOW: Record<number, string> = { 50: 'Get 50% stronger than your start on any exercise.', 100: 'Double your starting best on any exercise.', 200: 'Reach three times your starting best on any exercise.' }
const GAIN_WORD: Record<number, string> = { 50: 'is 50% over where you started', 100: 'is double where you started', 200: 'is three times where you started' }
const weekSize = (n: number): Size => (n % 260 === 0 ? 'big' : n >= 26 ? 'medium' : 'small')
const num = (n: number) => n.toLocaleString('en-US')

/** With `ahead` the list goes on to these, so people can see what there is to earn. */
const BESTS_TO = 1000, WEEKS_TO = 52
/** Every gain badge up to the next one of each kind, or with `ahead` the later ones too. A badge without `date` is still ahead, and `how` says how to get it. */
export interface GainBadge extends Omit<Badge, 'date'> { date?: string; how: string; /** where they stand, when that is a simple number */ left?: string }
export function gainBadges(s: Source, today: string, ahead = false): GainBadge[] {
  const h = Object.fromEntries(Object.entries(liftHistory(s.sessions, s.logs, s.typedMax)).map(([k, l]) => [k, l.filter((b) => b.date <= today)] as const).filter(([, l]) => l.length))
  const out: GainBadge[] = [], bests = newBests(h), all = gains(h), top = all.reduce<Gain | undefined>((a, b) => (!a || b.pct > a.pct ? b : a), undefined)
  for (let n = nextBests(0); ; n = nextBests(n)) {
    const got = bests[n - 1]
    out.push({ id: `bests:${n}`, kind: 'gain', name: `${num(n)} new bests`, text: `You beat your own best ${num(n)} times.`, size: n < 100 ? (n === 50 ? 'medium' : 'small') : countSize(n), date: got?.date, how: 'Every time you beat your own best on an exercise, it counts.', left: `${num(bests.length)} of ${num(n)} new bests` })
    if (!got && (!ahead || n >= BESTS_TO)) break
  }
  for (const p of GAINS) {
    const got = all.find((g) => g.pct >= p - 0.001)
    out.push({ id: `gain:${p}`, kind: 'gain', name: GAIN_NAME[p], text: got ? `${power(got.exId, h[got.exId]).what} on ${getExercise(got.exId).name} ${GAIN_WORD[p]}.` : GAIN_HOW[p], size: p === 50 ? 'medium' : 'big', date: got?.date, how: GAIN_HOW[p], left: top && top.pct >= 1 ? `Best so far: ${Math.floor(top.pct)}% stronger on ${getExercise(top.exId).name}` : undefined })
    if (!got && !ahead) break
  }
  const perDay: Record<string, number> = {}
  for (const b of bests) if (b.times >= FIRST_TIMES) perDay[b.date] = (perDay[b.date] ?? 0) + 1
  for (const n of BIG_DAYS) {
    const got = Object.keys(perDay).sort().find((d) => perDay[d] >= n)
    out.push({ id: `bigday:${n}`, kind: 'gain', name: `${n} bests in one day`, text: `You beat your best on ${n} exercises in one day. What a day.`, size: n === 3 ? 'small' : 'medium', date: got, how: `Beat your best on ${n} exercises you already know, all on the same day.` })
    if (!got && !ahead) break
  }
  const free = bests.find((b) => b.stuckDays >= STUCK_DAYS && b.stuckTimes >= STUCK_TIMES)
  out.push({ id: 'break', kind: 'gain', name: 'Breakthrough', text: free ? `${getExercise(free.exId).name} was stuck for ${Math.floor(free.stuckDays / 7)} weeks. You kept going, and you beat it.` : 'Beat a best that was stuck.', size: 'medium', date: free?.date, how: 'Keep going when an exercise is stuck for 6 weeks, and then beat it.' })
  const weeks = steadyWeeks(workoutDates(s).filter((d) => d <= today))
  for (let n = nextWeeks(0); ; n = nextWeeks(n)) {
    const got = weeks[n - 1]
    out.push({ id: `weeks:${n}`, kind: 'steady', name: `${num(n)} steady weeks`, text: `${num(n)} weeks with at least ${STEADY_NEEDS} workouts. That is how muscle is made.`, size: weekSize(n), date: got, how: `Weeks with at least ${STEADY_NEEDS} workouts. They add up, and a week off takes nothing away.`, left: `${num(weeks.length)} of ${num(n)} weeks` })
    if (!got && (!ahead || n >= WEEKS_TO)) break
  }
  return out
}
