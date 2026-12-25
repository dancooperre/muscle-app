import { getExercise } from '../data/exercises'
import { listed } from './allergens'
import { dayCap } from './another'
import { exerciseCount } from './program'
import { LEVEL_INFO, chooseSplit } from './plan'
import { liftHistory, bigLiftTrend, type Best } from './records'
import { rotationCount } from './rotation'
import type { SessionLog } from './session'
import type { Level, Profile } from './types'
import { addDays, parseYmd, ymd, type ActivityLog } from './week'
import { workoutDates } from './milestones'

/**
 * Moving up a level (Dan, December 21, 2026). There are two good moments, and one offer for both: they are ready (time on
 * this level, workouts done and stronger lifts), or the big lifts stood still for 3 weeks. Always a question.
 */
export const LEVEL_UP: Partial<Record<Level, Level>> = { new: 'beginner', beginner: 'intermediate', intermediate: 'advanced' }
/**
 * What shows that someone is ready. The times follow our own levels and the American College of Sports Medicine (2009):
 * intermediate is about 6 months of steady training, advanced is years. 2 workouts a week is the least that counts as steady.
 */
export const READY: Partial<Record<Level, { weeks: number; workouts: number; /** percent stronger on 2 big lifts */ gain: number }>> = {
  new: { weeks: 12, workouts: 24, gain: 10 }, beginner: { weeks: 26, workouts: 52, gain: 15 }, intermediate: { weeks: 104, workouts: 208, gain: 10 },
}
const LIFTS = 2, STUCK_DAYS = 21, STUCK_WORKOUTS = 6, FIRST_TIMES = 3
/** Not asked again before this many days. */
export const STAY_DAYS = { ready: 42, stuck: 21 } as const
/** After any change of level the new one gets this long before the next question. */
export const SETTLE_DAYS = 42

export interface LevelSource { sessions: Record<string, SessionLog>; logs: ActivityLog[]; typedMax?: Parameters<typeof liftHistory>[2]; programStart?: string; tuning: { quiet: Record<string, string>; levelAt?: string } }
export interface LevelOffer { to: Level; why: 'ready' | 'stuck'; text: string }
const span = (a: string, b: string) => Math.round((parseYmd(b).getTime() - parseYmd(a).getTime()) / 864e5)

/** Big lifts and how much stronger they got on this level, in percent, the best one first. The first 3 times are the start, because a first guess is often too light. */
export function liftGains(h: Record<string, Best[]>, since: string): { name: string; pct: number }[] {
  return Object.entries(h).flatMap(([exId, all]) => {
    const e = getExercise(exId), list = all.filter((x) => x.date >= since && (x.max > 0 || x.kg === 0))
    if (!e.big || list.length <= FIRST_TIMES) return []
    // someone who trains with body weight gets stronger in reps
    const of = (b: Best) => (list.some((x) => x.max > 0) ? b.max : b.reps), was = Math.max(...list.slice(0, FIRST_TIMES).map(of)), now = Math.max(...list.slice(FIRST_TIMES).map(of))
    return was > 0 ? [{ name: e.name, pct: Math.floor((now / was - 1) * 100) }] : []
  }).sort((a, b) => b.pct - a.pct)
}
export function levelOffer(p: Pick<Profile, 'level' | 'age'>, s: LevelSource, today: string): LevelOffer | undefined {
  const to = LEVEL_UP[p.level], need = READY[p.level]
  // heavy top sets close to the limit are for grown-ups, whoever picks them
  if (!to || !need || (to === 'advanced' && p.age < 18) || (s.tuning.quiet.level && today < s.tuning.quiet.level)) return undefined
  const dates = workoutDates(s), since = s.tuning.levelAt ?? [s.programStart, dates[0]].filter((x): x is string => !!x).sort()[0]
  if (!since) return undefined
  const mine = dates.filter((d) => d >= since && d <= today), recent = mine.filter((d) => d > ymd(addDays(parseYmd(today), -STUCK_DAYS))).length, name = LEVEL_INFO[to].label
  if (recent < 1) return undefined
  const weeks = Math.floor(span(since, today) / 7)
  if (weeks >= need.weeks && mine.length >= need.workouts && recent >= 3) {
    const up = liftGains(liftHistory(s.sessions, s.logs, s.typedMax), since).filter((x) => x.pct >= need.gain).slice(0, LIFTS)
    if (up.length >= LIFTS) return { to, why: 'ready', text: `You did ${mine.length} workouts in ${weeks >= 52 ? `${weeks} weeks, over ${Math.floor(weeks / 52)} ${weeks < 104 ? 'year' : 'years'}` : `${weeks} weeks`}, and you got stronger: ${listed(up.map((x) => `${x.name} is up ${x.pct}%`))}. That is what ${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name} lifter looks like.` }
  }
  if (recent >= STUCK_WORKOUTS && bigLiftTrend(s.sessions, today, STUCK_DAYS) === 'same') return { to, why: 'stuck', text: `Your big lifts have been level for 3 weeks. ${name} plans can get you moving again.` }
  return undefined
}
export const stayUntil = (o: LevelOffer, today: string): string => ymd(addDays(parseYmd(today), STAY_DAYS[o.why]))

// each line says what our own code does on that level: score and plan in program.ts, nextTarget, pushOffers and pushSetFor
const LIFTS_OF: Record<Level, string> = { new: 'Machines and simple moves first', beginner: 'Dumbbells and basics', intermediate: 'More barbell lifts', advanced: 'More barbell lifts' }
const SETS: Record<Level, string> = { new: 'Same weight on every set', beginner: 'Same weight on every set', intermediate: 'Same weight on every set', advanced: 'One heavy set, then lighter ones' }
const HEAVIER: Record<Level, string> = { new: 'Offered after every good workout', beginner: 'Offered when you hit the most reps on every set', intermediate: 'Offered when you hit the most reps on every set', advanced: 'Offered when the heavy set hits the most reps' }
const PUSH: Record<Level, string> = { new: 'None', beginner: 'A few extra reps', intermediate: 'A little heavier', advanced: 'Up to 5% heavier' }
/** What changes in training, now next to new, from the same code that builds the workouts. */
export function levelRows(p: Profile, to: Level, mins: number, days: number, o: { rotate: boolean; own: boolean }): [what: string, now: string, next: string][] {
  const q = { ...p, level: to }, count = (l: Level) => `${o.rotate ? rotationCount(mins, l) : exerciseCount(mins, l)} a workout`
  const rows: [string, string, string][] = [
    ...(o.own ? [] : [['Split', chooseSplit(p.level, days).name, chooseSplit(to, days).name], ['Exercises', count(p.level), count(to)], ['Lifts', LIFTS_OF[p.level], LIFTS_OF[to]], ['Sets', SETS[p.level], SETS[to]]] as [string, string, string][]),
    ['More weight', HEAVIER[p.level], HEAVIER[to]],
    ...(p.age >= 18 ? [['Push set, with a spotter', PUSH[p.level], PUSH[to]] as [string, string, string]] : []),
    ['Most in a day', `${dayCap(p)} ${dayCap(p) === 1 ? 'workout' : 'workouts'}`, `${dayCap(q)} ${dayCap(q) === 1 ? 'workout' : 'workouts'}`],
  ]
  return rows.filter(([, a, b]) => a !== b)
}
