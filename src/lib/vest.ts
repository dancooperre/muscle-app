import { hasGear, gearOf } from './equipment'
import { gamesAhead, type Game } from './gamedays'
import { tooLight } from './goals'
import { mayStart, type HealthCheck } from './health'
import type { PlannerState } from './planner'
import type { Profile, Units } from './types'
import { kgToLb, lbToKg } from './units'
import { groupsOfDay, parseYmd, type DayPlan } from './week'

/**
 * Running with a weighted vest (Dan, December 25, 2026: "Adults only for now"). Only a vest, never ankle or wrist weights,
 * never on a race day, and only for people who own one and turn it on. At most 10% of body weight. The steps are our own
 * careful settings, from advice of Harvard, Cleveland Clinic and running coaches (Credits). A sports doctor has not read them yet.
 */
export interface VestState { /** the day they started, or started again after a break */ since: string }
export const VEST_MIN_AGE = 18
const CAP_KG = lbToKg(20), OLDER = 51, FIRST = 0.03, STEP_WEEKS = 4, REST_WEEK = 4
/** Is it there at all for this person? Under 18 it is never shown. */
export const vestShown = (p: Partial<Pick<Profile, 'age'>>): boolean => (p.age ?? 0) >= VEST_MIN_AGE
export const ownsVest = (p: Profile): boolean => hasGear(gearOf(p), ['vest'])

/** The most to run with: 10% of body weight and never over 20 lb. From 51 on 5% for running, and more only for walking. */
export const vestMax = (p: Pick<Profile, 'age' | 'weightKg'>, how: 'run' | 'walk' = 'run'): number =>
  Math.min(CAP_KG, p.weightKg * (p.age >= OLDER && how === 'run' ? 0.05 : 0.1))
/** Always rounded down: whole pounds, or half kilos. */
export const roundVest = (kg: number, u: Units): number => (u === 'imperial' ? lbToKg(Math.floor(kgToLb(kg) + 1e-6)) : Math.floor(kg * 2 + 1e-6) / 2)

/** Why it can not be turned on now, or nothing. */
export function vestClosed(p: Profile, health: HealthCheck | undefined, today: string): string | undefined {
  if (!vestShown(p)) return 'This is for adults.'
  if (!ownsVest(p)) return 'You need a weighted vest for this. We only plan it for people who have one.'
  if (health?.see && !mayStart(health, today)) return 'Talk to your doctor first, and ask about the vest too.'
  const sore = (p.injuries ?? []).filter((x) => x === 'knee' || x === 'lower back' || x === 'shoulder')
  if (sore.length) return `You told us about a sore ${sore.join(' and ')}. Wait until it is fine again. A vest puts more weight on it.`
  if (tooLight(p)) return 'You weigh less than what is healthy for your height. Gain some weight first, then come back.'
  return undefined
}

export interface VestWeek { week: number; how: 'walk' | 'run' | 'off'; kg: number; mins: string; times: string; text: string }
const weeksSince = (a: string, b: string) => Math.floor(Math.round((parseYmd(b).getTime() - parseYmd(a).getTime()) / 864e5) / 7) + 1
/** This week in words and numbers. Weight and time never go up in the same week. */
export function vestWeek(p: Pick<Profile, 'age' | 'weightKg'>, v: VestState, today: string, u: Units): VestWeek {
  const week = Math.max(1, weeksSince(v.since, today)), older = p.age >= OLDER, walk = older ? 6 : 2, run = week - walk
  // first longer, then heavier: the load goes up by 1% every 4 weeks, and only after the time stopped going up
  const from = walk + 11, steps = week < from ? 0 : Math.floor((week - from) / STEP_WEEKS) + 1
  const kg = roundVest(Math.min(p.weightKg * (FIRST + steps * 0.01), vestMax(p, run > 0 ? 'run' : 'walk')), u)
  if (week % REST_WEEK === 0) return { week, how: 'off', kg: 0, mins: '', times: 'Not this week', text: 'Leave the vest at home this week. Every fourth week your legs get a break.' }
  if (run <= 0) return { week, how: 'walk', kg, mins: '10 to 15 minutes', times: 'Once or twice this week', text: 'Walk with it first. It should feel easy and never bounce.' }
  if (run <= 3) return { week, how: 'run', kg, mins: '5 minutes', times: 'Once this week', text: 'Wear it for 5 minutes of an easy run, then take it off for the rest.' }
  const mins = run <= 6 ? '10 minutes' : older ? '10 to 15 minutes' : '15 to 20 minutes'
  return { week, how: 'run', kg, mins, times: run > 6 && !older ? 'Once or twice this week' : 'Once this week', text: 'Only on a short, easy, flat run. Never for sprints, long runs or the day after a hard one.' }
}

const RACE = /\b(races?|5k|10k|marathon|triathlon|meet|regatta|invitational|run)\b/i
/** A race or game close by. Before a race the vest stays off for a week, before any other game on the day itself. */
export function vestRace(planner: PlannerState, sport: string | undefined, today: string): Game | undefined {
  const runs = sport === 'track' || sport === 'xc' || sport === 'triathlon'
  return gamesAhead({ planner }, today).find((g) => g.date === today || (runs && g.mine) || RACE.test(g.title))
}

/** The best day this week: no legs that day or the day after, so there are 2 days until heavy legs, and never on a day off for a holiday. */
export function vestDay(days: readonly DayPlan[], next: readonly DayPlan[], today: string): DayPlan | undefined {
  const all = [...days, ...next], legs = (d?: DayPlan) => !!d && d.focus !== 'Rest' && groupsOfDay(d).includes('legs')
  return days.find((d, i) => d.date >= today && !d.holiday && !legs(d) && !legs(all[i + 1]) && !d.spent)
}
export const cleanVest = (v: unknown): VestState | undefined => {
  const since = typeof v === 'object' && v !== null ? (v as { since?: unknown }).since : undefined
  return typeof since === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(since) && !Number.isNaN(parseYmd(since).getTime()) ? { since } : undefined
}
