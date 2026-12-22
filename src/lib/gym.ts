import { getExercise } from '../data/exercises'
import { nearest as nearestKg } from './loading'
import { circuitRest, moveAfter, restOf, setSeconds, type Block, type Layout, type Part } from './blocks'
import { logSet, restAfter, undoSet, type SessionLog } from './session'
import { cancelTest } from './strength'

export interface Clock {
  kind: 'rest' | 'move' | 'work' | 'ready'
  /** when it ends (ms since 1970). Time left is worked out from this, never by counting ticks. */
  endsAt: number
  total: number
  /** the step this clock belongs to */
  forStep?: string
  /** set while paused: how many ms were left */
  pausedLeft?: number
}

export interface Step {
  id: string
  blockId: string
  part: Part
  kind: 'set' | 'light' | 'timed'
  /** index in session.exercises (sets and light sets) */
  ex?: number
  item: number
  /** which set or round, from 1 */
  round: number
  of: number
  circuit: boolean
  name: string
  seconds?: number
  /** how long the set takes when the loop runs it */
  work: number
  pct?: number
  reps?: number
  cues: string[]
  after: { kind: 'rest' | 'move' | 'none'; sec: number }
}

const nameOf = (s: SessionLog, ex: number) => getExercise(s.exercises[ex].exId).name

export function buildSteps(l: Layout, s: SessionLog): Step[] {
  const out: Step[] = []
  const push = (st: Omit<Step, 'id'>) => out.push({ ...st, id: `${st.blockId}.${st.round}.${st.item}` })
  for (const [bi, b] of l.blocks.entries()) {
    if (b.kind === 'timed') {
      b.items.forEach((it, k) => {
        if (it.type !== 'move') return
        push({ blockId: b.id, part: b.part, kind: 'timed', item: k, round: 1, of: 1, circuit: false, name: it.name, seconds: it.seconds, work: it.seconds, cues: it.cues ?? [], after: { kind: 'none', sec: 0 } })
      })
    } else if (b.kind === 'circuit') {
      const rounds = b.rounds ?? 1
      for (let r = 1; r <= rounds; r++) b.items.forEach((it, k) => {
        if (it.type !== 'lift' || !s.exercises[it.ex]) return
        const lastInRound = k === b.items.length - 1
        // the last round is followed by a rest too when more lifting comes next
        const lastRound = r === rounds && l.blocks[bi + 1]?.part !== 'workout'
        const after: Step['after'] = lastInRound ? (lastRound ? { kind: 'none', sec: 0 } : { kind: 'rest', sec: circuitRest(b) }) : { kind: 'move', sec: moveAfter(it, b) }
        const ex = getExercise(s.exercises[it.ex].exId)
        push({ blockId: b.id, part: b.part, kind: 'set', ex: it.ex, item: k, round: r, of: rounds, circuit: true, name: ex.name, work: setSeconds(it, s), cues: ex.tips.slice(0, 2), after })
      })
    } else {
      b.items.forEach((it, k) => {
        if (it.type === 'lift' && s.exercises[it.ex]) {
          const n = s.exercises[it.ex].plan.length
          const ex = getExercise(s.exercises[it.ex].exId)
          for (let r = 1; r <= n; r++) push({ blockId: b.id, part: b.part, kind: 'set', ex: it.ex, item: k, round: r, of: n, circuit: false, name: ex.name, work: setSeconds(it, s), cues: ex.tips.slice(0, 2), after: { kind: 'rest', sec: restAfter(s.exercises[it.ex], r - 1, restOf(it, b, s)) } })
        } else if (it.type === 'light' && s.exercises[it.ex]) {
          push({ blockId: b.id, part: b.part, kind: 'light', ex: it.ex, item: k, round: 1, of: 1, circuit: false, name: `${nameOf(s, it.ex)}, light set`, work: setSeconds(it, s), pct: it.pct, reps: it.reps, cues: ['Easy and smooth', 'This set does not count'], after: { kind: 'rest', sec: restOf(it, b, s) } })
        }
      })
    }
  }
  // no clock after the very last step of a block that is not followed by anything
  if (out.length) out[out.length - 1] = { ...out[out.length - 1], after: { kind: 'none', sec: 0 } }
  return out
}

/** Which steps count as finished. Working sets come from what was logged, so logging in the list view stays in sync. */
export function doneIds(s: SessionLog, steps: Step[]): Set<string> {
  const done = new Set<string>()
  const byEx = new Map<number, Step[]>()
  for (const st of steps) {
    if (st.kind === 'set' && st.ex !== undefined) byEx.set(st.ex, [...(byEx.get(st.ex) ?? []), st])
    else if (s.steps?.[st.id] === 'done') done.add(st.id)
  }
  for (const [ex, list] of byEx) {
    const open = list.filter((st) => s.steps?.[st.id] !== 'skipped')
    open.slice(0, s.exercises[ex]?.sets.length ?? 0).forEach((st) => done.add(st.id))
  }
  return done
}

const PART_ORDER: Record<Part, number> = { warmup: 0, workout: 1, cooldown: 2 }
export const isSkipped = (s: SessionLog, id: string) => s.steps?.[id] === 'skipped'

/** Steps still to do, in order: "Do later" ones go to the end. */
export function pending(s: SessionLog, steps: Step[]): Step[] {
  const done = doneIds(s, steps)
  const left = steps.filter((st) => !done.has(st.id) && !isSkipped(s, st.id))
  const later = s.later ?? []
  const out = left.filter((st) => !later.includes(st.id))
  // "Do later" goes to the end of its own part, so a lift comes back before the cool-down, never after it
  for (const id of later) {
    const st = left.find((x) => x.id === id)
    if (!st) continue
    const at = out.findIndex((x) => PART_ORDER[x.part] > PART_ORDER[st.part])
    out.splice(at === -1 ? out.length : at, 0, st)
  }
  return out
}

export const currentStep = (s: SessionLog, steps: Step[]): Step | undefined => pending(s, steps)[0]

// ---- the clock -------------------------------------------------------------------------
export const clockLeftMs = (c: Clock | undefined, now: number): number => (c ? c.pausedLeft ?? Math.max(0, c.endsAt - now) : 0)
export const clockLeftSec = (c: Clock | undefined, now: number): number => Math.ceil(clockLeftMs(c, now) / 1000)
export const startClock = (kind: Clock['kind'], sec: number, now: number, forStep?: string): Clock => ({ kind, endsAt: now + sec * 1000, total: sec, forStep })
export const pauseClock = (c: Clock, now: number): Clock => (c.pausedLeft !== undefined ? c : { ...c, pausedLeft: Math.max(0, c.endsAt - now) })
export const resumeClock = (c: Clock, now: number): Clock => (c.pausedLeft === undefined ? c : { kind: c.kind, endsAt: now + c.pausedLeft, total: c.total, forStep: c.forStep })
export function adjustClock(c: Clock, deltaSec: number, now: number): Clock {
  const left = clockLeftMs(c, now) + deltaSec * 1000
  const next = Math.max(0, left)
  const total = Math.max(1, c.total + deltaSec)
  return c.pausedLeft !== undefined ? { ...c, pausedLeft: next, total } : { ...c, endsAt: now + next, total }
}

const withHist = (s: SessionLog, id: string, act: 'done' | 'skipped' | 'later'): SessionLog => ({ ...s, hist: [...(s.hist ?? []), { id, act }].slice(-200) })

// ---- actions (each returns the new session, ready to save) ----------------------------------
/** Done: logs a working set (or ticks a light or timed step), then starts the move or rest clock. */
export function gymDone(s: SessionLog, steps: Step[], step: Step, set: { reps: number; kg: number }, now: number): SessionLog {
  s = resumeSession(s, now) // tapping Done while paused carries on with the workout
  let next = s
  if (step.kind === 'set' && step.ex !== undefined) {
    const before = next.exercises[step.ex].sets.length
    next = logSet(next, step.ex, set, now)
    if (next.exercises[step.ex].sets.length === before) return s // not a real number: nothing was logged
  } else {
    next = { ...next, steps: { ...next.steps, [step.id]: 'done' } }
  }
  next = withHist({ ...next, restEndsAt: undefined, later: (next.later ?? []).filter((id) => id !== step.id) }, step.id, 'done')
  const upcoming = currentStep(next, steps)
  if (!upcoming || step.after.kind === 'none') return { ...next, clock: undefined }
  return { ...next, clock: startClock(step.after.kind, step.after.sec, now, upcoming.id) }
}

export function gymSkip(s: SessionLog, step: Step): SessionLog {
  if (step.kind === 'set' && step.ex !== undefined && s.exercises[step.ex]?.test?.left === undefined) s = cancelTest(s, step.ex)
  return withHist({ ...s, steps: { ...s.steps, [step.id]: 'skipped' }, clock: undefined, restEndsAt: undefined }, step.id, 'skipped')
}

/** Short of time: skip what is left of the warm-up and go to the first lift. */
export function skipWarmup(s: SessionLog, steps: Step[]): SessionLog {
  const ids = pending(s, steps).filter((x) => x.part === 'warmup').map((x) => x.id)
  if (!ids.length) return s
  return { ...s, steps: { ...s.steps, ...Object.fromEntries(ids.map((id) => [id, 'skipped' as const])) }, later: (s.later ?? []).filter((id) => !ids.includes(id)), clock: undefined, restEndsAt: undefined, hist: [...(s.hist ?? []), ...ids.map((id) => ({ id, act: 'skipped' as const }))].slice(-200) }
}
/** The main workout is over and only the cool-down is left. */
export const mainDone = (s: SessionLog, steps: Step[]): boolean => { const left = pending(s, steps); return left.length > 0 && left.every((x) => x.part === 'cooldown') && s.exercises.some((e) => e.sets.length > 0) }

/** The steps "Do later" moves together: every set still to do of a straight-set exercise, or the one circuit step. */
const laterGroup = (steps: Step[], step: Step): Step[] =>
  step.kind === 'set' && !step.circuit ? steps.filter((x) => x.blockId === step.blockId && x.item === step.item && x.kind === 'set' && !x.circuit) : [step]

export function gymLater(s: SessionLog, steps: Step[], step: Step): SessionLog {
  const left = pending(s, steps)
  const ids = laterGroup(left, step).map((x) => x.id)
  if (!ids.includes(step.id)) ids.push(step.id)
  if (!left.some((x) => !ids.includes(x.id) && x.part === step.part)) return s // nothing else in this part to do first
  return withHist({ ...s, later: [...(s.later ?? []).filter((id) => !ids.includes(id)), ...ids], clock: undefined }, step.id, 'later')
}

/** Back: undo the last thing. Never touches ratings. */
export function gymBack(s: SessionLog, steps: Step[]): SessionLog {
  const hist = [...(s.hist ?? [])]
  const last = hist.pop()
  if (!last) return s
  const step = steps.find((st) => st.id === last.id)
  let next: SessionLog = { ...s, hist, clock: undefined, restEndsAt: undefined }
  if (last.act === 'later') {
    const drop = step ? laterGroup(steps, step).map((x) => x.id) : [last.id]
    return { ...next, later: (next.later ?? []).filter((id) => !drop.includes(id) && id !== last.id) }
  }
  if (last.act === 'skipped') { const m = { ...next.steps }; delete m[last.id]; return { ...next, steps: m } }
  if (step?.kind === 'set' && step.ex !== undefined) return undoSet(next, step.ex)
  const m = { ...next.steps }
  delete m[last.id]
  next = { ...next, steps: m }
  return next
}

export function startTimed(s: SessionLog, step: Step, now: number): SessionLog {
  if (step.kind !== 'timed' || !step.seconds) return s
  s = resumeSession(s, now)
  return { ...s, clock: startClock('work', step.seconds, now, step.id) }
}
export function finishTimedIfDone(s: SessionLog, steps: Step[], now: number): SessionLog {
  const c = s.clock
  if (!c || c.kind !== 'work' || clockLeftMs(c, now) > 0) return s
  const st = steps.find((x) => x.id === c.forStep)
  if (!st) return { ...s, clock: undefined }
  return gymDone({ ...s, clock: undefined }, steps, st, { reps: 1, kg: 0 }, now)
}
export function clearFinishedClock(s: SessionLog, now: number): SessionLog {
  return s.clock && s.clock.kind !== 'work' && clockLeftMs(s.clock, now) === 0 ? { ...s, clock: undefined } : s
}

export const pauseSession = (s: SessionLog, now: number): SessionLog =>
  s.pausedAt ? s : { ...s, pausedAt: now, clock: s.clock ? pauseClock(s.clock, now) : undefined }
export const resumeSession = (s: SessionLog, now: number): SessionLog =>
  !s.pausedAt ? s : { ...s, pausedAt: undefined, pausedMs: (s.pausedMs ?? 0) + (now - s.pausedAt), clock: s.clock ? resumeClock(s.clock, now) : undefined }

// ---- ratings and records ----------------------------------------------------------------
/** The first exercise that is finished but not yet rated. In a circuit, ask once the whole circuit is done. */
export function pendingRating(s: SessionLog, l: Layout): number | undefined {
  const finished = (i: number) => s.exercises[i] && s.exercises[i].sets.length >= s.exercises[i].plan.length
  for (const b of l.blocks) {
    if (b.part !== 'workout') continue
    const idx = b.items.filter((it) => it.type === 'lift').map((it) => (it as { ex: number }).ex)
    const ready = b.kind === 'circuit' ? idx.every(finished) : true
    if (!ready) continue
    for (const i of idx) if (finished(i) && !s.exercises[i].rating && !s.exercises[i].test && !(s.ratingSkipped ?? []).includes(i)) return i
  }
  return undefined
}

/** Exercises where today's heaviest set beats everything in earlier sessions. First-time lifts are not records. */
export function newRecords(s: SessionLog, all: Record<string, SessionLog>): string[] {
  const out: string[] = []
  for (const e of s.exercises) {
    if (!e.sets.length) continue
    const today = Math.max(0, ...e.sets.filter((x, k) => e.plan[k]?.kind !== 'ramp' && !(x.auto && !e.rating)).map((x) => x.kg))
    let prior = -1
    for (const other of Object.values(all)) {
      if ((other.date === s.date && (other.no ?? 1) === (s.no ?? 1)) || other.started === false) continue
      for (const oe of other.exercises) if (oe.exId === e.exId) for (const x of oe.sets) prior = Math.max(prior, x.kg)
    }
    if (prior >= 0 && today > prior + 1e-6) out.push(e.exId)
  }
  return out
}

export type BlockOf = (id: string) => Block | undefined

// ---- what the screen starts with ------------------------------------------------------------
/** The reps and weight a step starts with: the exercise's own plan, or a light fraction for warm-up sets. */
export function stepStart(s: SessionLog, step: Step, loadable: number[]): { kg: number; reps: number } {
  const log = step.ex !== undefined ? s.exercises[step.ex] : undefined
  if (!log) return { kg: 0, reps: step.reps ?? 8 }
  if (step.kind === 'light') return { kg: nearestKg(loadable, log.target.kg * (step.pct ?? 0.5)), reps: step.reps ?? 8 }
  const plan = log.plan[Math.min(log.sets.length, log.plan.length - 1)]
  return { kg: plan?.kg ?? 0, reps: plan?.reps ?? 8 }
}
/** Changes when the exercise behind a step is swapped, so the screen starts again from the new plan. */
export const stepKey = (s: SessionLog, step: Step): string => `${step.id}:${step.ex !== undefined ? s.exercises[step.ex]?.exId ?? '' : ''}:${step.ex !== undefined ? s.exercises[step.ex]?.test?.felt ?? '' : ''}`

/** End the clock that is running now, so the loop goes straight on. */
export const endClock = (s: SessionLog, now: number): SessionLog => {
  const r = resumeSession(s, now)
  return r.clock ? { ...r, clock: { ...r.clock, endsAt: now } } : r
}
