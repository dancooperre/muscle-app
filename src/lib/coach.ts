import { needsHelp } from '../data/mainlifts'
import { getExercise } from '../data/exercises'
import { SAME_KG, nextAbove } from './loading'
import type { Target } from './progress'
import type { PlannedExercise, SetSuggestion } from './program'
import { askedSets, type ExerciseLog, type SessionLog } from './session'
import { floorLoad, spotOf, type SpotAnswer } from './spot'
import { editTarget } from './start'
import type { Level } from './types'
import { addDays, parseYmd, ymd } from './week'

// ---- push weeks: a heavier weight is offered, never forced ---------------------------------------
/** When an exercise last went up, and until when "Stay" keeps it quiet. */
export interface PushMemory { last?: string; quiet?: string }
export const QUIET_DAYS = 14
export const MAX_PUSHES = 2
export const inTwoWeeks = (date: string) => ymd(addDays(parseYmd(date), QUIET_DAYS))

export interface PushCtx { progress: Record<string, Target>; pushes: Record<string, PushMemory>; level: Level; date: string; easyDay: boolean }
/** Exercises that get "Push week: try 140 lb?" today. */
export function pushOffers(s: SessionLog, c: PushCtx): number[] {
  if (c.easyDay) return []
  const isNew = c.level === 'new'
  const ok = s.exercises.map((_, i) => i).filter((i) => {
    const e = s.exercises[i], p = c.progress[e.exId], m = c.pushes[e.exId]
    if (!p?.offer || e.lighter || e.base || e.test || e.push) return false
    if (Math.abs(e.target.kg - p.kg) > SAME_KG) return false // they already picked another weight today
    if (m?.quiet && c.date < m.quiet) return false
    return isNew || !m?.last || c.date >= inTwoWeeks(m.last)
  })
  if (isNew) return ok
  const big = (i: number) => (getExercise(s.exercises[i].exId).big ? 0 : 1)
  return [...ok].sort((a, b) => big(a) - big(b) || a - b).slice(0, MAX_PUSHES).sort((a, b) => a - b)
}
export function acceptPush(e: ExerciseLog, offer: { kg: number; reps: number }, loadable: number[]): ExerciseLog {
  const from: Target = { kg: e.target.kg, reps: e.target.reps }
  const next = editTarget(e, offer, loadable)
  // every set starts at the bottom of the range again
  return { ...next, plan: next.plan.map((p) => ({ ...p, reps: offer.reps })), edited: e.edited, push: { from } }
}
/** Changed their mind before starting: back to the set weight. */
export function undoPush(e: ExerciseLog, loadable: number[]): ExerciseLog {
  if (!e.push) return e
  const { push, ...rest } = e
  const next = editTarget(rest, push.from, loadable)
  return { ...next, plan: next.plan.map((p) => ({ ...p, reps: push.from.reps })), edited: e.edited }
}

// ---- how many sets ---------------------------------------------------------------------------------
export const MIN_SETS = 2
export const MAX_SETS = 5
/** Ending early is not missing sets, and sets added on the way are not the plan. */
function asPlanned(s: SessionLog, e: ExerciseLog, i: number): PastLog {
  const cut = !!s.ended && !!s.layout?.blocks.some((b) => s.ended!.rows.includes(b.id) && b.items.some((it) => it.type === 'lift' && it.ex === i))
  return cut || e.more ? { ...e, sets: askedSets(e), plan: e.more ? e.plan.slice(0, Math.max(1, e.plan.length - e.more)) : e.plan, ...(cut ? { cut } : {}) } : e
}
type PastLog = ExerciseLog & { cut?: boolean }
/** Past workouts with this exercise, newest first. Deload weeks and test days do not count. */
export function pastWith(exId: string, all: Record<string, SessionLog>, before: string): PastLog[] {
  return Object.values(all).filter((s) => s.date < before && s.started !== false && !s.deload)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .flatMap((s) => s.exercises.flatMap((e, i) => (e.exId === exId && e.sets.length > 0 && !e.test && e.plan.length > 0 ? [asPlanned(s, e, i)] : [])))
}
const judged = (e: ExerciseLog) => e.sets.filter((_, k) => !['ramp', 'push'].includes(e.plan[k]?.kind ?? 'work'))
const missed = (e: PastLog) => judged(e).some((x) => x.reps < e.target.reps) || (!e.cut && e.sets.length < e.plan.length)
const good = (e: ExerciseLog) => !missed(e) && (e.rating === 'easy' || e.rating === 'ideal')
const bad = (e: ExerciseLog) => e.rating === 'hard' || missed(e)

/** One more or one fewer set, from the last 3 workouts. Progression comes first: reps, then weight, then sets. */
export function suggestSets(exId: string, n: number, past: ExerciseLog[], c: { loadable: number[]; easyDay: boolean; fits: boolean }): SetSuggestion {
  const same: SetSuggestion = { n, from: n, why: '' }
  const [a, b, d] = past
  if (!a || !b || a.plan.length !== n || b.plan.length !== n) return same
  if (bad(a) && bad(b)) {
    if (n <= MIN_SETS) return same
    const hard = a.rating === 'hard' && b.rating === 'hard'
    return { n: n - 1, from: n, why: hard ? 'You rated it Hard in your last 2 workouts, so we suggest 1 set fewer.' : 'The last 2 workouts were tough on this one, so we suggest 1 set fewer.' }
  }
  if (c.easyDay || !c.fits || n >= MAX_SETS || !good(a) || !good(b)) return same
  const heaviest = !getExercise(exId).custom && nextAbove(c.loadable, a.target.kg) === undefined && a.target.reps >= a.range[1]
  const stuck = !!d && [b, d].every((x) => Math.abs(x.target.kg - a.target.kg) < SAME_KG && x.target.reps === a.target.reps)
  if (!heaviest && !stuck) return same
  const felt = a.rating === b.rating ? `${a.rating === 'easy' ? 'Easy' : 'Ideal'} twice` : 'Easy or Ideal twice'
  return { n: n + 1, from: n, why: `You hit every rep and rated it ${felt}${heaviest ? ', and you have no heavier weight to load' : ', and the target has not moved for 3 workouts'}. So we suggest 1 more set.` }
}
/** Put the suggestion into a generated workout. An imported plan keeps its own sets, and only shows the idea. */
export function withSuggestion(p: PlannedExercise, sugg: SetSuggestion): PlannedExercise {
  const sets = p.sets.slice(0, sugg.n)
  while (sets.length < sugg.n) sets.push({ ...sets[sets.length - 1] })
  return p.source === 'plan' ? { ...p, sugg } : { ...p, sets, sugg }
}
/** Which number of sets to start from next time. The same change by hand twice in a row becomes the new normal. */
export function rememberSets(e: ExerciseLog, last: ExerciseLog | undefined): number | undefined {
  if (!e.sugg || e.test || e.source === 'plan') return undefined
  const used = e.plan.length
  if (used === e.sugg.n) return e.sugg.n !== e.sugg.from ? used : undefined
  const way = Math.sign(used - e.sugg.n)
  return last?.sugg && Math.sign(last.plan.length - last.sugg.n) === way ? used : undefined
}

// ---- the optional push set ----------------------------------------------------------------------------
export interface PushSet { kg: number; reps: number; heavier: boolean }
export interface PushSetCtx { spot?: SpotAnswer; level: Level; age: number; injuries: string[]; easyDay: boolean; past: ExerciseLog[]; loadable: number[] }
/** Only with a spotter, only after a workout that felt fine, and never for new lifters, under-18s or sore spots. */
export function pushSetFor(e: ExerciseLog, c: PushSetCtx): PushSet | undefined {
  if (c.spot !== 'spotter' || spotOf(e.exId) !== 'spotter' || c.level === 'new' || c.age < 18 || c.injuries.length > 0 || c.easyDay) return undefined
  if (e.test || e.push || e.lighter || e.plan.length < 2 || e.target.kg <= 0) return undefined
  const r = c.past[0]?.rating
  if (r !== 'easy' && r !== 'ideal') return undefined
  const { kg, reps } = e.target
  const cap = kg * 1.05
  if (c.level === 'advanced') {
    const top = floorLoad(c.loadable, cap)
    if (top > kg + SAME_KG) return { kg: top, reps, heavier: true }
  } else if (c.level === 'intermediate') {
    const up = nextAbove(c.loadable, kg)
    if (up !== undefined && up <= cap + SAME_KG) return { kg: up, reps, heavier: true }
  }
  return { kg, reps: reps + 2, heavier: false }
}
export const applyPushSet = (e: ExerciseLog, p: PushSet): ExerciseLog =>
  ({ ...e, plan: e.plan.map((x, k) => (k === e.plan.length - 1 ? { reps: p.reps, kg: p.kg, kind: 'push' as const } : x)) })

/** What a set is for, when it is not a normal one. */
export function setNote(e: ExerciseLog, k: number): { label: string; text: string } | undefined {
  const p = e.plan[k]
  if (!p) return undefined
  const one = e.test?.reps === 1
  if (p.kind === 'ramp' && one) return { label: `Warm-up ${k + 1} of ${e.plan.filter((x) => x.kind === 'ramp').length}`, text: p.reps === 1 ? 'One smooth rep. Then rest 3 minutes.' : 'Easy on purpose. It gets you ready for your max.' }
  if (p.kind === 'test' && one) return { label: 'Max: one rep', text: `One clean rep. Stop if your form breaks or something hurts.${needsHelp(e.exId) ? ' Spotter or safety bars ready?' : getExercise(e.exId).power ? ' Missed it? Let the bar fall in front of you and step back. Never try to save it.' : ''}` }
  if (p.kind === 'ramp') return k === 0 ? { label: 'Light step', text: 'Easy. This gets you ready for the test.' } : { label: 'Medium step', text: 'Smooth and strong. Then rest 2 to 3 minutes.' }
  if (p.kind === 'test') return {
    label: 'Test set',
    text: p.reps <= 5 ? `Do up to ${p.reps} clean reps. Stop when the next rep would not be clean.` : `Do 8 to 10 clean reps. Stop with ${p.rir === 2 ? '2 to 3 reps' : 'about 1 rep'} left.`,
  }
  if (p.kind === 'push') return { label: 'Push set', text: 'As many clean reps as you can, with your spotter ready. Stop when the next rep would not be clean. It never lowers your next target.' }
  if (p.kind === 'top') return { label: 'Top set', text: 'Your heavy set. Leave about 1 rep.' }
  if (p.kind === 'back' && !e.test) return { label: 'Back-off set', text: 'Lighter on purpose. Leave about 2 reps.' }
  return undefined
}
