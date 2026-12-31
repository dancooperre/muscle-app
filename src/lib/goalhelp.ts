import { EXERCISES, getExercise, hasExercise, type Pattern } from '../data/exercises'
import { dayCap, extrasOn, isDouble } from './another'
import { isBadDay, type DayCheck } from './daycheck'
import { weekDays, type PlanSource } from './daytarget'
import { gamesAhead } from './gamedays'
import { mayStart, type HealthCheck } from './health'
import { loadableFor, nextBelow, type Loadout } from './loading'
import { aboutWeight, standing, type GoalSource, type MyGoal } from './mygoals'
import type { CatchSource, PlannerState } from './planner'
import { hasLoad, isDeloadWeek, plan, score, shrinkSets, usable, type GenProfile, type PlannedExercise } from './program'
import type { Target } from './progress'
import { groupsOfMuscles, overlap, type Group } from './restdays'
import { isStarted } from './session'
import type { Profile } from './types'
import { addDays, groupsOfDay, parseYmd, weekKey, ymd, type DayPlan } from './week'

/**
 * An extra workout now and then for a goal that is not on track (Dan, December 31, 2026: "help them achieve those goals with certain
 * workouts they can implement into their schedule once in a while ... if that goal isn't on track with what you have already planned").
 * Always an offer. It never moves or replaces a workout, is never missed, and there is at most one a week.
 * Saved in `planner.boosts` as the day and the id of the goal. Everything else is worked out again each time.
 */

// ---- what helps a goal ----------------------------------------------------------------------------------
export type Outside = 'run' | 'walk' | 'bike' | 'swim'
export type Help = { kind: 'lift'; exId: string } | { kind: 'out'; act: Outside } | { kind: 'extra' }
const OUTSIDE: [RegExp, Outside][] = [[/\b(run(ning|s)?|jog(ging)?|miles?|marathon|\d+ ?k|race)\b/i, 'run'], [/\b(walk(ing|s)?|hik(e|ing)|steps)\b/i, 'walk'], [/\b(bik(e|ing)|cycl(e|ing))\b/i, 'bike'], [/\b(swim(ming)?)\b/i, 'swim']]
const LIFTS: [RegExp, string][] = [[/\bpush.?ups?\b/i, 'push-up'], [/\bpull.?ups?\b/i, 'pull-up'], [/\bchin.?ups?\b/i, 'chin-up'], [/\bdips?\b/i, 'dip'], [/\bsquat/i, 'goblet-squat']]
/** What an extra workout can do for this goal, or nothing: food decides a body weight, and sleep or breakfast needs no workout. */
export function helpFor(g: MyGoal, injuries: readonly string[] = []): Help | undefined {
  if (g.kind === 'workouts' || g.kind === 'weeks') return { kind: 'extra' }
  if (g.exId) return hasExercise(g.exId) ? { kind: 'lift', exId: g.exId } : undefined
  const text = g.kind === 'own' ? g.text ?? '' : ''
  if (!text || aboutWeight(text)) return undefined
  // the last two are more exact than "miles", which people also walk, ride and swim
  const act = (OUTSIDE.slice(1).find(([r]) => r.test(text)) ?? OUTSIDE.find(([r]) => r.test(text)))?.[1]
  if (act) return { kind: 'out', act: act === 'run' && injuries.some((x) => x === 'knee' || x === 'lower back') ? 'walk' : act }
  const exId = LIFTS.find(([r]) => r.test(text))?.[1]
  return exId && hasExercise(exId) ? { kind: 'lift', exId } : undefined
}
export const OUT: Record<Outside, { title: string; mins: number; log: string; how: string }> = {
  run: { title: 'Easy run', mins: 20, log: 'Running', how: 'Walk 5 minutes first. Then run 1 minute and walk 2, over and over. Run slowly enough to talk. When that feels easy, make the runs longer and the walks shorter.' },
  walk: { title: 'Brisk walk', mins: 30, log: 'Walking', how: 'Walk fast enough to breathe a little deeper, but so that you can still talk. Add 5 minutes when it feels easy.' },
  bike: { title: 'Easy bike ride', mins: 30, log: 'Cycling', how: 'Ride at a pace where you can still talk. Add 5 minutes when it feels easy.' },
  swim: { title: 'Easy swim', mins: 20, log: 'Swimming', how: 'Swim one length, rest until you breathe calmly, and go again. Only where there is a lifeguard or someone with you.' },
}

// ---- is it on track? ------------------------------------------------------------------------------------
const between = (a: string, b: string) => Math.round((parseYmd(b).getTime() - parseYmd(a).getTime()) / 864e5)
const back = (d: string, n: number) => ymd(addDays(parseYmd(d), -n))
export const LOOK_BACK = 14
/** Progress is never a straight line, so only clearly under it counts as behind. */
const SLACK = 0.75
/** `new`: too early to say. `why` is one plain line for someone who is behind. */
export interface Pace { state: 'new' | 'good' | 'behind'; why?: string }
const trainedOn = (s: GoalSource): { date: string; ids: string[] }[] => [
  ...Object.values(s.sessions).filter(isStarted).map((x) => ({ date: x.date, ids: x.exercises.filter((e) => e.sets.length).map((e) => e.exId) })).filter((x) => x.ids.length),
  ...s.logs.filter((l) => l.lift).map((l) => ({ date: l.date, ids: (l.lift!.exercises ?? []).map((e) => e.exId) })),
]
export function paceOf(g: MyGoal, s: GoalSource, today: string): Pace {
  const st = standing(g, s, today), days = between(g.made, today)
  if (st.done || g.gone) return { state: 'good' }
  if (days < LOOK_BACK) return { state: 'new' }
  const recent = trainedOn(s).filter((x) => x.date > back(today, LOOK_BACK) && x.date <= today)
  if (g.exId && recent.length >= 2 && !recent.some((x) => x.ids.includes(g.exId!))) return { state: 'behind', why: `Your workouts of the last 2 weeks had no ${getExercise(g.exId).name.toLowerCase()} in them, so they help this goal only a little.` }
  // strength and habits need a month before they say anything, counting workouts does not
  if (days < 28 && g.kind !== 'workouts') return { state: 'new' }
  const share = Math.min(1, days / Math.max(1, between(g.made, g.due)))
  if (st.at >= share * SLACK) return { state: 'good' }
  return { state: 'behind', why: g.kind === 'own' ? 'This one is not moving much yet, and your lifting alone will not get you there.' : g.kind === 'workouts' || g.kind === 'weeks' ? 'At this pace it gets tight before the end of the year.' : 'It goes a little slower than you hoped with your normal workouts alone.' }
}

// ---- which day ------------------------------------------------------------------------------------------
export interface HelpSource extends CatchSource, GoalSource { health?: HealthCheck; checks: Record<string, DayCheck>; planner: PlannerState }
export interface HelpDay { date: string; name: string; /** next to a workout for the same muscles: fewer sets, less weight */ light: boolean; /** a day off now */ rest: boolean }
/** The goal of the extra workout on a day, if that goal is still there. */
export const boostOn = (planner: Pick<PlannerState, 'boosts'>, goals: MyGoal[], date: string): MyGoal | undefined => goals.find((g) => g.id === planner.boosts?.[date] && !g.gone)
/** The next day with an extra workout for this goal, today included. */
export const boostDay = (planner: Pick<PlannerState, 'boosts'>, id: string, today: string): string | undefined => Object.entries(planner.boosts ?? {}).filter(([d, x]) => x === id && d >= today).map(([d]) => d).sort()[0]
export const groupsOfHelp = (h: Help): Group[] => (h.kind === 'lift' ? groupsOfMuscles(getExercise(h.exId).primary) : [])
/** Does it land next to, or on, a workout for the same muscles? */
export const isTight = (h: Help, around: Group[]): boolean => h.kind === 'lift' && overlap(groupsOfHelp(h), around)

/** The day in their own plan, also across the end of a week. */
const dayAt = (s: PlanSource, p: Profile, date: string, today: string): DayPlan => weekDays(s, p, weekKey(parseYmd(date)), today).days.find((x) => x.date === date)!
export const restOn = (s: PlanSource, p: Profile, date: string): boolean => dayAt(s, p, date, date).focus === 'Rest'
export const lightOn = (s: PlanSource, p: Profile, h: Help, date: string): boolean => isTight(h, [-1, 0, 1].flatMap((n) => groupsOfDay(dayAt(s, p, ymd(addDays(parseYmd(date), n)), date))))

/** Days in the coming week that can take it, best first. Real rest stays: at least 1 day off a week, 2 under 18. */
export function helpDays(s: HelpSource, p: Profile, h: Help, today: string): HelpDay[] {
  if (h.kind !== 'out' && dayCap(p) < 2) return [] // under 14 the plan is one workout a day, and that is plenty
  const dates = Array.from({ length: 9 }, (_, k) => ymd(addDays(parseYmd(today), k - 1))), weeks = new Map<string, { days: DayPlan[]; week: number }>()
  const weekOf = (d: string) => { const key = weekKey(parseYmd(d)); if (!weeks.has(key)) weeks.set(key, weekDays(s, p, key, today)); return weeks.get(key)! }
  const at = (d: string) => weekOf(d).days.find((x) => x.date === d)!
  const games = gamesAhead(s, today).filter((g) => g.mine).flatMap((g) => [g.date, back(g.date, 1)]), boosts = s.planner.boosts ?? {}
  return dates.slice(1, 8).flatMap((date): (HelpDay & { cost: number })[] => {
    const { days, week } = weekOf(date), d = at(date), rest = d.focus === 'Rest', same = groupsOfDay(d)
    if (isDeloadWeek(week) || days.some((x) => boosts[x.date])) return [] // once a week at most, and never in the easy week
    if (d.off || d.holiday || d.spent || d.busy || games.includes(date) || isDouble(s.planner, p, date) || extrasOn(s.sessions, date).some(isStarted)) return []
    if (date === today && (s.planner.asked[`rest:${date}`] || isBadDay(s.checks[date], p.age) || (rest && (d.doneBy || isStarted(s.sessions[date]))))) return []
    if (rest ? !!d.cardio || days.filter((x) => x.focus === 'Rest' && !x.cardio && !x.busy).length <= (p.age < 18 ? 2 : 1) : p.age < 14 || isTight(h, same)) return []
    const light = isTight(h, [...groupsOfDay(at(ymd(addDays(parseYmd(date), -1)))), ...groupsOfDay(at(ymd(addDays(parseYmd(date), 1))))])
    return [{ date, name: d.name, light, rest, cost: (light ? 2 : 0) + (rest ? 0 : 1) }]
  }).sort((a, b) => a.cost - b.cost || (a.date < b.date ? -1 : 1)).map(({ cost: _, ...x }) => x)
}

// ---- the offer ------------------------------------------------------------------------------------------
/** "Not now" is kept this long, and so is a week with an extra workout in it: once in a while. */
export const QUIET = 14
export interface HelpOffer { goal: MyGoal; help: Help; why: string; days: HelpDay[] }
export const quietKey = (id: string): string => `boost:${id}`
/** For one goal: only when it is behind, they still train, and there is a day for it. */
export function offerFor(g: MyGoal, s: HelpSource, p: Profile, gp: GenProfile, loadout: Loadout, today: string): HelpOffer | undefined {
  const help = helpFor(g, p.injuries), pace = paceOf(g, s, today)
  // in season the plan is smaller on purpose, so no extra lifting on top of the games
  if (help && help.kind !== 'out' && gp.volume === 'less') return undefined
  if (!help || pace.state !== 'behind' || (s.health?.see && !mayStart(s.health, today))) return undefined
  // someone who stopped training needs their normal workouts back, not one more
  if (!trainedOn(s).some((x) => x.date > back(today, LOOK_BACK) && x.date <= today)) return undefined
  if (help.kind === 'lift' && !leadOf(help.exId, gp, loadout, bestReps(g, s, today))) return undefined
  const days = helpDays(s, p, help, today)
  return days.length ? { goal: g, help, why: pace.why!, days } : undefined
}
/** The one offer for the Plan tab: quiet for 2 weeks after a no, and after an extra workout. */
export function nextOffer(goals: MyGoal[], s: HelpSource, p: Profile, gp: GenProfile, loadout: Loadout, today: string): HelpOffer | undefined {
  const from = back(today, QUIET)
  if (Object.keys(s.planner.boosts ?? {}).some((d) => d > from)) return undefined
  if (Object.entries(s.planner.asked).some(([k, d]) => k.startsWith('boost:') && d > from)) return undefined
  // the one that waited longest first, so every goal gets a turn
  const last = (g: MyGoal) => Object.entries(s.planner.boosts ?? {}).filter(([, id]) => id === g.id).map(([d]) => d).sort().pop() ?? ''
  for (const g of goals.filter((x) => !x.gone).sort((a, b) => (last(a) < last(b) ? -1 : last(a) > last(b) ? 1 : 0))) { const o = offerFor(g, s, p, gp, loadout, today); if (o) return o }
  return undefined
}

// ---- the workout ----------------------------------------------------------------------------------------
/** Easier moves on the way to one they can not do 3 times yet. */
const EASIER: Record<string, string[]> = { 'push-up': ['incline-push-up'], 'pull-up': ['lat-pulldown', 'band-pulldown', 'inverted-row'], 'chin-up': ['lat-pulldown', 'band-pulldown', 'inverted-row'], dip: ['push-up', 'incline-push-up'] }
const HELPERS: Partial<Record<Pattern, Pattern[]>> = {
  hPush: ['triceps', 'incPush', 'sideDelt'], incPush: ['triceps', 'sideDelt'], fly: ['triceps', 'incPush'], vPush: ['sideDelt', 'triceps'], triceps: ['sideDelt', 'core'], sideDelt: ['triceps', 'core'],
  hPull: ['rearDelt', 'biceps'], vPull: ['biceps', 'rearDelt'], biceps: ['rearDelt', 'core'], rearDelt: ['biceps', 'core'],
  squat: ['legExt', 'lunge', 'core'], lunge: ['glute', 'core'], hinge: ['legCurl', 'glute', 'core'], glute: ['legCurl', 'core'], legExt: ['core', 'calf'], legCurl: ['glute', 'core'],
}
export const bestReps = (g: MyGoal, s: GoalSource, today: string): number | undefined => (g.kind === 'reps' ? standing(g, s, today).now ?? 0 : undefined)
/** The exercise it starts with: the one of the goal, or an easier one when they can do fewer than 3. */
function leadOf(exId: string, gp: GenProfile, loadout: Loadout, best?: number): string | undefined {
  const can = (id: string) => hasExercise(id) && usable(getExercise(id), gp) && hasLoad(getExercise(id), { loadout })
  return best !== undefined && best < 3 ? (EASIER[exId] ?? []).find(can) ?? (can(exId) ? exId : undefined) : can(exId) ? exId : undefined
}
export interface HelpCtx { gp: GenProfile; loadout: Loadout; progress: Record<string, Target>; /** next to a workout for the same muscles */ light: boolean; best?: number }
/** The exercise of the goal first, easier than on its own day, then 2 small ones that help it. Under half an hour. */
export function helpWorkout(exId: string, c: HelpCtx): { planned: PlannedExercise[]; why: string } | undefined {
  const lead = leadOf(exId, c.gp, c.loadout, c.best)
  if (!lead) return undefined
  const o = { focus: 'Full body' as const, deload: false, progress: c.progress, loadout: c.loadout }, e = getExercise(lead), first = plan(e, c.gp, o), n = c.light ? 2 : 3
  const list = loadableFor(e.equipment, c.loadout), aim = first.target.kg * (c.light ? 0.8 : 0.9)
  const kg = first.target.kg > 0 ? list.filter((x) => x > 0 && x <= aim + 0.01).pop() ?? nextBelow(list.filter((x) => x > 0), first.target.kg) ?? first.target.kg : 0
  const free = lead === exId && c.best !== undefined, reps = free ? Math.max(1, Math.round(c.best! * 0.6)) : first.target.reps
  // `lighter`: it never changes the weight of their normal workouts
  const lift: PlannedExercise = { ...first, range: free ? [reps, reps] : first.range, target: { kg, reps }, sets: Array.from({ length: n }, () => ({ reps, kg, kind: 'work' as const, rir: 3 })), lighter: true }
  const small: string[] = []
  for (const pattern of HELPERS[getExercise(exId).pattern] ?? ['core']) {
    if (small.length >= 2) break
    if (c.gp.gentle && pattern === 'lunge') continue
    const pool = EXERCISES.filter((x) => x.pattern === pattern && !x.extra && !x.big && x.id !== lead && x.id !== exId && usable(x, c.gp) && hasLoad(x, c)), best = Math.max(...pool.map((x) => score(x, {}, c.gp)))
    const pick = pool.find((x) => score(x, {}, c.gp) === best)
    if (pick) small.push(pick.id)
  }
  const planned = [lift, ...small.map((id) => shrinkSets([plan(getExercise(id), c.gp, o)], 'shrunk')[0])]
  const why = `${lead === exId ? `${e.name} first` : `${e.name} first, on the way to your first ${getExercise(exId).name.toLowerCase()}s`}, ${free ? 'with fewer reps than your best' : kg > 0 && kg < first.target.kg ? 'with less weight than normal' : 'with reps to spare'}, because practice helps most when you are not worn out.${small.length ? ' Then small exercises for the muscles that help.' : ''}${c.light ? ' It is short, because the same muscles work the day before or after.' : ''}`
  return { planned, why }
}
