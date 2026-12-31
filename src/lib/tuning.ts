import { bmr, calorieFloor, calorieTarget, maintenanceKcal, proteinTarget } from './nutrition'
import { GOALS } from './goals'
import { effectiveTrainingDays } from './plan'
import type { ShakeStage } from './shakes'
import type { Goal, Profile } from './types'
import { addDays, parseYmd, ymd } from './week'

/** What the weekly check can change. The plan itself stays in the profile. */
export interface Dials { /** kcal a day on top of the plan, + or - */ kcal: number; /** extra daily steps (fat loss) */ steps: number; /** cardio days more or fewer (fat loss) */ cardio: number; /** eat at maintenance up to and including this day */ maintUntil?: string }
/** Everything needed to bring the old plan back. */
export interface Before extends Dials { goal: Goal; daysPerWeek: number; workoutMins?: number; weightKg?: number }
export interface PlanChange { date: string; kind: string; title: string; before: Before; /** which answer they picked, for example "steps" */ pick?: string }
export interface Tuning extends Dials {
  stage?: { id: ShakeStage; since: string }
  /** the day they came to the level they are on, when that was in the app */
  levelAt?: string
  /** kind of offer -> do not ask before this date */
  quiet: Record<string, string>
  /** oldest first */
  changes: PlanChange[]
}
export const NO_TUNING: Tuning = { kcal: 0, steps: 0, cardio: 0, quiet: {}, changes: [] }
export const QUIET_DAYS = 14
/** A break from gaining is a bigger question, so a no lasts 12 weeks. */
export const BREAK_QUIET_DAYS = 84
export const quietWeeks = (kind: string): number => (kind === 'break' ? BREAK_QUIET_DAYS : QUIET_DAYS) / 7
export const MAX_TUNE = 600

type Body = Pick<Profile, 'sex' | 'age' | 'heightCm' | 'weightKg' | 'goal' | 'daysPerWeek' | 'level'> & Partial<Profile>
export interface Targets { kcal: number; protein: number; /** what the plan says before any weekly check */ base: number; maint: number; atMaint: boolean }
/** The least this person's plan may ask for: the safe floors for fat loss and same weight (where what they burn is only a guess), and never a deficit for anyone who is gaining or under 18. */
export function floorFor(p: Body): number {
  const maint = maintenanceKcal(p.sex, p.weightKg, p.heightCm, p.age, effectiveTrainingDays(p as Profile))
  if ((p.goal !== 'cut' && p.goal !== 'same') || p.age < 18) return Math.round(maint / 10) * 10
  return Math.ceil(Math.max(calorieFloor(p.sex), bmr(p.sex, p.weightKg, p.heightCm, p.age)) / 10) * 10
}
/** Daily calories and protein: the plan, plus what the weekly checks changed. Every screen gets its numbers here. */
export function targetsFor(p: Body, t: Dials | undefined, date: string): Targets {
  const days = effectiveTrainingDays(p as Profile)
  const maint = Math.round(maintenanceKcal(p.sex, p.weightKg, p.heightCm, p.age, days) / 10) * 10
  const base = calorieTarget({ sex: p.sex, kg: p.weightKg, cm: p.heightCm, age: p.age, days, goal: p.goal })
  const protein = proteinTarget(p.weightKg, p.goal, p.age).grams
  const atMaint = !!t?.maintUntil && date <= t.maintUntil
  if (atMaint) return { kcal: maint, protein, base, maint, atMaint }
  const want = base + (t?.kcal ?? 0)
  return { kcal: want < base ? Math.min(base, Math.max(want, floorFor(p))) : want, protein, base, maint, atMaint }
}

export type Change = Partial<Dials> & { goal?: Goal; daysPerWeek?: number; workoutMins?: number; weightKg?: number }
const snapshot = (p: Body, t: Tuning, c: Change): Before => ({
  goal: p.goal, daysPerWeek: p.daysPerWeek, workoutMins: p.workoutMins, kcal: t.kcal, steps: t.steps, cardio: t.cardio, ...(t.maintUntil ? { maintUntil: t.maintUntil } : {}),
  ...(c.weightKg !== undefined ? { weightKg: p.weightKg } : {}),
})
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
type Patch = { profile: Partial<Profile>; tuning: Tuning }
/** They said yes. The old plan is kept, so it can come back in one tap. */
export function applyChange(p: Body, t: Tuning, c: Change, o: { date: string; kind: string; title: string; pick?: string; stage?: ShakeStage }): Patch {
  const { goal, daysPerWeek, workoutMins, weightKg, ...dials } = c
  return {
    profile: { ...(goal ? { goal } : {}), ...(daysPerWeek ? { daysPerWeek } : {}), ...(workoutMins ? { workoutMins } : {}), ...(weightKg ? { weightKg } : {}) },
    tuning: {
      ...t, ...dials, kcal: clamp(dials.kcal ?? t.kcal, -MAX_TUNE, MAX_TUNE), ...('maintUntil' in c ? {} : { maintUntil: t.maintUntil }),
      ...(o.stage ? { stage: { id: o.stage, since: o.date } } : {}),
      changes: [...t.changes, { date: o.date, kind: o.kind, title: o.title, before: snapshot(p, t, c), ...(o.pick ? { pick: o.pick } : {}) }].slice(-40),
    },
  }
}
const later = (date: string, kind: string) => ymd(addDays(parseYmd(date), quietWeeks(kind) * 7))
/** "Keep my plan": nothing changes, and the same offer stays away for 2 weeks (a break from gaining for 12). */
export const keepPlan = (t: Tuning, kind: string, date: string): Tuning => ({ ...t, quiet: { ...t.quiet, [kind]: later(date, kind) } })
/** Bring the plan from before the last change back, and do not offer that change again for 2 weeks. */
export function undoChange(t: Tuning, date: string): Patch | undefined {
  const last = t.changes[t.changes.length - 1]
  if (!last) return undefined
  const { goal, daysPerWeek, workoutMins, weightKg, ...dials } = last.before
  return {
    profile: { goal, daysPerWeek, ...(workoutMins ? { workoutMins } : {}), ...(weightKg ? { weightKg } : {}) },
    tuning: { ...keepPlan(t, last.kind, date), ...(last.kind === 'slow' || last.kind === 'fast' ? { stage: undefined } : {}), maintUntil: undefined, ...dials, changes: t.changes.slice(0, -1) },
  }
}
/** Picking another goal by hand starts clean: old corrections belonged to the old goal. */
export const resetForGoal = (p: Body, t: Tuning, date: string): Tuning => ({
  ...NO_TUNING, changes: [...t.changes, { date, kind: 'goal', title: 'You picked another goal', before: snapshot(p, t, {}) }].slice(-40),
})

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const DATE = /^\d{4}-\d{2}-\d{2}$/
const day = (v: unknown): string | undefined => (typeof v === 'string' && DATE.test(v) ? v : undefined)
const num = (v: unknown, lo: number, hi: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : undefined)
const dialsOf = (v: Obj): Dials => ({ kcal: num(v.kcal, -MAX_TUNE, MAX_TUNE) ?? 0, steps: num(v.steps, 0, 5000) ?? 0, cardio: Math.round(num(v.cardio, -3, 3) ?? 0), ...(day(v.maintUntil) ? { maintUntil: v.maintUntil as string } : {}) })
const STAGES = ['start', 'building', 'stalled', 'fast', 'heavier']
export function cleanTuning(v: unknown): Tuning {
  if (!isObj(v)) return NO_TUNING
  const changes = (Array.isArray(v.changes) ? v.changes : []).flatMap((c): PlanChange[] => {
    if (!isObj(c) || !day(c.date) || typeof c.kind !== 'string' || typeof c.title !== 'string' || !isObj(c.before)) return []
    const b = c.before, days = num(b.daysPerWeek, 1, 7)
    if (!GOALS.includes(b.goal as Goal) || days === undefined) return []
    return [{ date: c.date as string, kind: c.kind.slice(0, 40), title: c.title.slice(0, 120), ...(typeof c.pick === 'string' ? { pick: c.pick.slice(0, 40) } : {}), before: { ...dialsOf(b), goal: b.goal as Goal, daysPerWeek: days, ...(num(b.workoutMins, 10, 150) ? { workoutMins: b.workoutMins as number } : {}), ...(num(b.weightKg, 20, 400) ? { weightKg: b.weightKg as number } : {}) } }]
  })
  const st = v.stage
  return {
    ...dialsOf(v), changes: changes.slice(-40), quiet: Object.fromEntries(Object.entries(isObj(v.quiet) ? v.quiet : {}).filter(([, d]) => day(d)).slice(0, 40)) as Record<string, string>,
    ...(day(v.levelAt) ? { levelAt: v.levelAt as string } : {}),
    ...(isObj(st) && STAGES.includes(st.id as string) && day(st.since) ? { stage: { id: st.id as ShakeStage, since: st.since as string } } : {}),
  }
}
export function cleanDaily(v: unknown, lo: number, hi: number): Record<string, number> {
  return Object.fromEntries(Object.entries(isObj(v) ? v : {}).filter(([k, x]) => day(k) && num(x, lo, hi) !== undefined)) as Record<string, number>
}
