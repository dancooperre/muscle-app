import type { Layout } from './blocks'
import { clockLeftMs, currentStep, gymDone, pendingRating, startClock, type Step } from './gym'
import { crewOn, currentTurn, finishTurn, ME, working, type Turn } from './crew'
import type { SessionLog, SetLog } from './session'
import { testQuestion } from './strength'

/** The start loop: get ready, work, move or rest, next exercise, and back to the top until the rounds are done. */
export const READY_SECONDS = 5
/** The app checks 4 times a second. If a clock ended longer ago than this, nobody was looking at the phone. */
export const LATE_MS = 5000

/** Sets we never log for someone: a strength test or a push set only counts if they say what they did. */
export const waitsForTap = (s: SessionLog, st: Step | undefined): boolean => {
  if (!st || st.kind !== 'set' || st.ex === undefined) return false
  return asksPerson(s, st.ex)
}
function asksPerson(s: SessionLog, i: number): boolean {
  const e = s.exercises[i]
  const kind = e.plan[Math.min(e.sets.length, e.plan.length - 1)]?.kind
  return kind === 'test' || kind === 'push' || (!!e.ask && e.sets.length === 0)
}
type Up = { step?: Step; turn?: Turn; work: number; id: string }
const needsTap = (s: SessionLog, up: Up): boolean =>
  (up.turn ? up.turn.roles.some((r) => r.p.id === ME && working(r) && asksPerson(s, r.ex)) : waitsForTap(s, up.step))
/** What is up now: one step, or a turn when people train together. */
export function upNow(s: SessionLog, steps: Step[], l: Layout, now: number): Up | undefined {
  if (crewOn(s)) {
    const turn = currentTurn(s, l, steps, now)
    if (turn) return { turn, work: turn.work, id: 'turn' }
  }
  const step = currentStep(s, steps)
  return step ? { step, work: step.kind === 'timed' ? step.seconds ?? 30 : step.work, id: step.id } : undefined
}
/** In a group, rate once everyone is done with the exercise. */
export function ratingNow(s: SessionLog, l: Layout, steps: Step[], now: number): number | undefined {
  const i = pendingRating(s, l)
  if (i === undefined || !crewOn(s)) return i
  const turn = currentTurn(s, l, steps, now)
  const b = l.blocks.find((x) => x.items.some((it) => it.type === 'lift' && it.ex === i))
  return turn && b && turn.blockId === b.id ? undefined : i
}
const waiting = (s: SessionLog, l: Layout, steps: Step[], now: number) => !!testQuestion(s) || ratingNow(s, l, steps, now) !== undefined

/** Is there something for the loop to do at this moment? */
export function loopDue(s: SessionLog, steps: Step[], l: Layout, now: number): boolean {
  if (!s.run || s.pausedAt || s.finishedAt || s.away) return false
  if (s.clock) return clockLeftMs(s.clock, now) === 0
  if (waiting(s, l, steps, now)) return false
  const up = upNow(s, steps, l, now)
  return !!up && !needsTap(s, up)
}

export interface Draft { id: string; reps: number; kg: number }
/** One move of the loop. `draft` is what the plus and minus buttons say right now. */
export function loopTick(s: SessionLog, steps: Step[], l: Layout, now: number, draft?: Draft): SessionLog {
  if (!loopDue(s, steps, l, now)) return s
  const c = s.clock
  const up = upNow(s, steps, l, now)
  if (c && now - c.endsAt > LATE_MS) return { ...s, away: true, clock: undefined, pausedAt: c.endsAt }
  if (c?.kind === 'work') {
    if (!up) return { ...s, clock: undefined }
    if (up.turn) return needsTap(s, up) ? { ...s, clock: undefined } : finishTurn({ ...s, clock: undefined }, l, steps, up.turn, now, { auto: true, mine: draft?.id === 'turn' ? draft : undefined })
    const st = up.step!
    if (st.id !== c.forStep || waitsForTap(s, st)) return { ...s, clock: undefined }
    return markAuto(gymDone({ ...s, clock: undefined }, steps, st, plannedSet(s, st, draft), now), s, st)
  }
  if (!up || waiting(s, l, steps, now) || needsTap(s, up)) return { ...s, clock: undefined }
  return { ...s, clock: c ? startClock('work', up.work, now, up.id) : startClock('ready', READY_SECONDS, now, up.id) }
}
function plannedSet(s: SessionLog, st: Step, draft?: { id: string; reps: number; kg: number }): { reps: number; kg: number } {
  if (draft?.id === st.id) return draft
  const e = st.ex !== undefined ? s.exercises[st.ex] : undefined
  const p = e?.plan[Math.min(e.sets.length, e.plan.length - 1)]
  return p ? { reps: p.reps, kg: p.kg } : { reps: 1, kg: 0 }
}
function markAuto(next: SessionLog, before: SessionLog, st: Step): SessionLog {
  if (st.kind !== 'set' || st.ex === undefined || next.exercises[st.ex].sets.length === before.exercises[st.ex].sets.length) return next
  return patchSet(next, st.ex, next.exercises[st.ex].sets.length - 1, { auto: true })
}
const patchSet = (s: SessionLog, i: number, k: number, p: Partial<SetLog>): SessionLog =>
  ({ ...s, exercises: s.exercises.map((e, x) => (x !== i ? e : { ...e, sets: e.sets.map((v, y) => (y === k ? { ...v, ...p } : v)) })) })

/** The newest set the timer logged, while nobody has confirmed it. */
export function lastAuto(s: SessionLog): { i: number; k: number; set: SetLog } | undefined {
  let best: { i: number; k: number; set: SetLog } | undefined
  s.exercises.forEach((e, i) => { const k = e.sets.length - 1; const set = e.sets[k]; if (set && (!best || set.at >= best.set.at)) best = { i, k, set } })
  return best?.set.auto ? best : undefined
}
/** Fix what the timer logged, or say it is right. Either way it is now the person's own number. */
export function confirmSet(s: SessionLog, i: number, k: number, v: { reps?: number; kg?: number } = {}): SessionLog {
  const set = s.exercises[i]?.sets[k]
  if (!set) return s
  const reps = v.reps !== undefined && v.reps >= 1 && v.reps <= 1000 ? Math.round(v.reps) : set.reps
  const kg = v.kg !== undefined && v.kg >= 0 && v.kg <= 1000 ? v.kg : set.kg
  return patchSet(s, i, k, { reps, kg, auto: undefined })
}

export const startLoop = (s: SessionLog, now: number): SessionLog => ({ ...s, run: true, away: undefined, clock: startClock('ready', READY_SECONDS, now) })
const noLongerAway = (s: SessionLog, now: number): SessionLog => (s.away && s.pausedAt ? { ...s, away: undefined, pausedAt: undefined, pausedMs: (s.pausedMs ?? 0) + now - s.pausedAt } : { ...s, away: undefined })
/** Back to tapping "Done" by hand. A rest that is running carries on. */
export const stopLoop = (s: SessionLog, now: number): SessionLog =>
  ({ ...noLongerAway(s, now), run: undefined, ...(s.clock?.kind === 'ready' || s.clock?.kind === 'work' ? { clock: undefined } : {}) })
/** "Still going?" Yes: the time away does not count, and the same exercise starts again after a short get ready. */
export const backAgain = (s: SessionLog, now: number): SessionLog =>
  startLoop(noLongerAway(s, now), now)
