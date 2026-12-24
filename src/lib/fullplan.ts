import { getExercise, isHold } from '../data/exercises'
import { fitToMinutes } from './blocks'
import { weekDays, type PlanSource } from './daytarget'
import type { Loadout } from './loading'
import { isHeavyBeginner } from './nutrition'
import { dayTitle, type Focus } from './plan'
import { healthyRange } from './plans'
import type { Target } from './progress'
import { generateSession, joinSessions, type GenProfile, type PlannedExercise } from './program'
import { bestVolume, fitRotations, rotationCount } from './rotation'
import { PRE_DAYS, daysTo, phaseOf, plusDays, volumeFor, type Phase } from './season'
import { sizeUp, sportFocus, sportWork, type SportPick } from './sportplan'
import type { Profile, Units } from './types'
import { AIM } from './weekcheck'
import { addDays, parseYmd, weekKey, ymd } from './week'

/**
 * The full plan (Dan, December 23, 2026): the weeks ahead in blocks, with the real workouts, the running, the food and the size that fits.
 * It is worked out from the answers every time, so it can never say something else than the Plan and Workout tabs.
 */
export interface FullPlan { since: string; kg: number }
export const cleanFull = (v: unknown): FullPlan | undefined => {
  const r = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>
  return typeof r.since === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.since) && typeof r.kg === 'number' && r.kg >= 20 && r.kg <= 400 ? { since: r.since, kg: r.kg } : undefined
}

export const LONG_DAYS = 84
export interface Block { phase?: Phase; from: string; /** the day after the last one */ to: string; /** the end is our guess, because they gave no date */ open?: boolean }
/** The weeks ahead. Without a sport or a season it is simply the next 12 weeks. */
export function blocksFor(sport: SportPick | null | undefined, today: string): Block[] {
  const phase = phaseOf(sport, today), turn = sport?.turn && sport.turn > today ? sport.turn : undefined
  const long = (ph: Phase | undefined, from: string): Block => ({ ...(ph ? { phase: ph } : {}), from, to: plusDays(from, LONG_DAYS), open: true })
  if (!phase || !turn) return [long(phase, today)]
  if (phase === 'in') return [{ phase, from: today, to: turn }, long('off', turn)]
  const pre = plusDays(turn, -PRE_DAYS)
  return [...(phase === 'off' ? [{ phase, from: today, to: pre }] : []), { phase: 'pre' as const, from: phase === 'off' ? pre : today, to: turn }, long('in', turn)]
}
export const weeksOf = (b: Pick<Block, 'from' | 'to'>): number => Math.max(1, Math.round(daysTo(b.from, b.to) / 7))

/** Body weight on a day, at the slow and the fast end of the safe pace of the goal. Adults only: under 18 weight is never a goal. */
export function weightOn(p: Pick<Profile, 'age' | 'goal' | 'weightKg' | 'heightCm'>, today: string, date: string): [number, number] | undefined {
  if (p.age < 18) return undefined
  const w = Math.max(0, daysTo(today, date) / 7), at = (pct: number) => p.weightKg * (1 + pct / 100) ** w
  if (p.goal === 'same') return [p.weightKg, p.weightKg]
  if (p.goal !== 'cut') return [at(AIM[p.goal].min), at(AIM[p.goal].max)]
  const low = Math.min(p.weightKg, healthyRange(p.heightCm)[0]), l = [AIM.cut.min, AIM.cut.max].map((x) => Math.max(low, at(-Math.abs(x)))).sort((a, b) => a - b)
  return [l[0], l[1]]
}

export interface SizeGoal { /** kg */ range: [number, number]; from: 'position' | 'height'; who?: string; /** kg to the low end */ short: number; months?: number }
/** The size that fits: what players of the position usually weigh, or else the healthy range for the height. Adults only. */
export function sizeGoal(p: Profile): SizeGoal | undefined {
  if (p.age < 18) return undefined
  const s = sizeUp(p), h = healthyRange(p.heightCm)
  if (s) return { range: s.common.kg, from: 'position', who: s.common.who, short: s.short, ...(s.months ? { months: s.months } : {}) }
  const short = Math.max(0, h[0] - p.weightKg)
  return { range: h, from: 'height', short, ...(short > 0 ? { months: Math.max(1, Math.round(Math.log(h[0] / p.weightKg) / Math.log(1 + (AIM.lean.min + AIM.lean.max) / 200) / 4.35)) } : {}) }
}

export interface DayWork { name: string; title: string; list: PlannedExercise[] }
export interface WorkSource extends PlanSource { swaps: Record<string, string>; progress: Record<string, Target>; units: Units; rotate: boolean }
/** One normal week of workouts in this part of the year, made the way the Workout tab makes them. */
export function workWeek(p: Profile, s: WorkSource, phase: Phase | undefined, today: string): DayWork[] {
  const key = weekKey(addDays(parseYmd(today), 7)), mins = p.workoutMins ?? p.sessionMins
  // the date they gave belongs to the calendar, not to this preview
  const sport = p.sport && phase ? { ...p.sport, season: phase === 'in' ? 'in' as const : 'off' as const, turn: undefined } : p.sport
  const volume = phase === 'pre' ? undefined : volumeFor({ ...p, sport }, today)
  const loadout: Loadout = { units: s.units, platesKg: p.platesKg ?? [], dumbbellsKg: p.dumbbellsKg ?? [], kettlebellsKg: p.kettlebellsKg ?? [] }
  const gp: GenProfile = { sex: p.sex, weightKg: p.weightKg, level: p.level, focus: sportFocus(p), equipment: p.equipment ?? [], gear: p.gear, injuries: p.injuries ?? [], sessionMins: mins, gentle: p.goal === 'cut' && isHeavyBeginner(p), work: sportWork(p), volume }
  const lifts = weekDays({ ...s, moves: {}, logs: [] }, p, key, ymd(parseYmd(today))).days.filter((d) => d.focus !== 'Rest')
  return lifts.map((d) => {
    const make = (g: GenProfile, focus: Focus, sessionIndex: number) => generateSession(g, { focus, sessionIndex, loadout, swaps: s.swaps, progress: s.progress, ...(s.rotate ? { count: rotationCount(mins, p.level) } : {}) })
    const list = bestVolume(gp, (g) => {
      const l = d.merged ? joinSessions(d.merged.map((m) => make(g, m.focus, m.index))).slice(0, s.rotate ? 8 : undefined) : make(g, d.focus as Focus, lifts.filter((x) => x.focus === d.focus && x.date < d.date).length)
      return s.rotate ? fitRotations(l, mins) : fitToMinutes(l, mins)
    })
    return { name: d.name, title: dayTitle(d), list }
  })
}
/** "Bench press, 3 sets of 6 to 10" */
export function liftText(x: PlannedExercise): string {
  const [a, b] = x.range, e = getExercise(x.exId)
  return `${e.name}, ${x.sets.length} sets of ${a} to ${b}${isHold(e) ? ' seconds' : ''}`
}
