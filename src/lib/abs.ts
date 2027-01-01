import { ABS, ABS_MOVES, type AbsHard, type AbsKind, type AbsWorkout } from '../data/abs'
import { getExercise } from '../data/exercises'
import { usable, type GenProfile } from './program'
import type { Profile } from './types'
import { ymd, type ActivityLog } from './week'

/**
 * "Quick ab workout": one tap, no equipment, any time and at every age. It leads through work and rest by itself.
 * It is a small extra: it never changes the week, never counts as missed and never replaces a planned workout.
 */

// ---- in the log --------------------------------------------------------------------------------------------
export const ABS_NAME = 'Quick abs'
export const isAbs = (l: Pick<ActivityLog, 'activity' | 'lift'>): boolean => !l.lift && l.activity === ABS_NAME
export const absDone = (logs: readonly ActivityLog[]): ActivityLog[] => logs.filter(isAbs)

// ---- which moves -------------------------------------------------------------------------------------------
/** A workout is this many rounds of all its moves, with a longer rest after each round. */
export const ROUNDS = 3
export const ROUND_REST = 60
/** How many moves in a round, for people who are short on time. Not picked means all of them. */
export const ABS_COUNTS = [3, 4] as const
export type AbsCount = (typeof ABS_COUNTS)[number]
/** Seconds of work, then rest. Holds of 10 to 30 seconds beat one long one (NASM). */
export const PACE: Record<AbsHard, { label: string; work: number; rest: number }> = {
  1: { label: 'Easy', work: 20, rest: 20 }, 2: { label: 'Normal', work: 30, rest: 15 }, 3: { label: 'Hard', work: 40, rest: 15 },
}
export interface AbsPrefs { count?: AbsCount; pace?: AbsHard }
/** How hard it may get: the moves and the pace. Under 14 never more than Normal. */
export const paces = (p: Pick<Profile, 'age'>): AbsHard[] => (p.age < 14 ? [1, 2] : [1, 2, 3])
/** What they picked, or what fits them: children and new lifters start with moves that are easy to learn. */
export function absLevel(p: Pick<Profile, 'age' | 'level'>, picked?: AbsHard): AbsHard {
  const own: AbsHard = p.age < 14 || p.level === 'new' ? 1 : p.level === 'beginner' ? 2 : 3
  return picked && paces(p).includes(picked) ? picked : own
}

type Body = Pick<GenProfile, 'equipment' | 'gear' | 'injuries'>
const fine = (id: string, hard: AbsHard, body: Body) => ABS_MOVES[id].hard <= hard && usable(getExercise(id), body)
/** Every move this person can do. */
export const absPool = (hard: AbsHard, body: Body): string[] => Object.keys(ABS_MOVES).filter((id) => fine(id, hard, body))
/** The move itself, or the closest easier one that is not too hard and leaves their sore spots alone. */
export function fitMove(id: string, hard: AbsHard, body: Body): string | undefined {
  for (let x: string | undefined = id, n = 0; x && n < 9; x = ABS_MOVES[x].easy, n++) if (fine(x, hard, body)) return x
  return undefined
}
/** The most any move may ask for at this age, whatever pace they picked. */
export const topHard = (p: Pick<Profile, 'age'>): AbsHard => { const l = paces(p); return l[l.length - 1] }
const LEAST = 3
/** The moves of a workout for this person: easier ones where needed, no doubles, and at least three. */
export function movesOf(w: Pick<AbsWorkout, 'moves'>, hard: AbsHard, body: Body): string[] {
  const out: string[] = []
  for (const id of w.moves) { const x = fitMove(id, hard, body); if (x && !out.includes(x)) out.push(x) }
  for (const id of absPool(hard, body)) { if (out.length >= LEAST) break; if (!out.includes(id)) out.push(id) }
  return out
}
/** Always the same list for the same number, so it does not change while they look at it. */
function dice(seed: number) { let x = (seed + 1) * 2654435761 % 2 ** 32; return (n: number) => { x = (x * 1103515245 + 12345) % 2 ** 31; return Math.floor((x / 2 ** 31) * n) } }
const KINDS: AbsKind[] = ['brace', 'curl', 'side', 'legs', 'back', 'brace']
/** One or two of every kind, never the same twice. */
export function surprise(seed: number, hard: AbsHard, body: Body): AbsWorkout {
  const roll = dice(seed), pool = absPool(hard, body), moves: string[] = []
  for (const k of KINDS) { const from = pool.filter((id) => ABS_MOVES[id].kind === k && !moves.includes(id)); if (from.length) moves.push(from[roll(from.length)]) }
  return { id: 'surprise', name: 'Surprise me', why: 'A new mix every time, with holds, curls, legs, sides and back.', hard, level: ({ 1: 1, 2: 3, 3: 4 } as const)[hard], tag: 'mix', moves, from: [] }
}
/** All of them for this person, the best fit first. Harder ones stay in the list, with easier moves in them. */
export function absList(seed: number, hard: AbsHard, body: Body): AbsWorkout[] {
  const easy = (w: AbsWorkout) => hard > 1 && w.hard === 1, fits = ABS.filter((w) => w.hard <= hard)
  return [...fits.filter((w) => !easy(w)), surprise(seed, hard, body), ...fits.filter(easy), ...ABS.filter((w) => w.hard > hard)]
}
/** What the button starts: another one each time, and a surprise once they had them all. */
export function absToday(done: number, hard: AbsHard, body: Body): AbsWorkout {
  const mine = absList(done, hard, body).filter((w) => w.hard <= hard)
  return mine[done % mine.length]
}

// ---- the clock ---------------------------------------------------------------------------------------------
export interface AbsStep { id: string; /** 0 = left, 1 = right */ side?: 0 | 1; /** from 1 */ round?: number; work: number; /** seconds before it: get ready, rest or switch */ rest: number }
export const READY = 10
const SWITCH = 5
/** One side takes a bit more than half the time of a whole move. */
const oneSide = (work: number) => Math.ceil(work / 10) * 5 + 5
export const stepsTime = (s: readonly AbsStep[]): number => s.reduce((n, x) => n + x.work + x.rest, 0)
/** Every move once, a longer rest, and back to the top, for all rounds (Dan, December 25, 2026). */
export function absSteps(moves: readonly string[], pace: AbsHard): AbsStep[] {
  const { work, rest } = PACE[pace], out: AbsStep[] = []
  for (let round = 1; round <= ROUNDS; round++) moves.forEach((id, k) => {
    const first = k ? rest : round > 1 ? ROUND_REST : READY
    if (ABS_MOVES[id]?.sides) out.push({ id, side: 0, round, work: oneSide(work), rest: first }, { id, side: 1, round, work: oneSide(work), rest: SWITCH })
    else out.push({ id, round, work, rest: first })
  })
  return out
}
/** Which round and which move of it, both sides as one move. Nothing for a workout started before there were rounds. */
export function absPlace(steps: readonly AbsStep[], i: number): { round: number; rounds: number; move: number; moves: number } | undefined {
  const round = steps[i]?.round
  if (!round) return undefined
  const count = (s: readonly AbsStep[]) => s.filter((x) => x.round === round && x.side !== 1).length
  return { round, rounds: steps[steps.length - 1].round ?? round, move: count(steps.slice(0, i + 1)), moves: count(steps) }
}

/** Everything comes from the time it started, so a slow phone never loses a second. */
export interface AbsRun { name: string; steps: AbsStep[]; from: number; /** they stopped the clock, or the app was away */ pausedAt?: number; /** the last moment we know they were here */ seen: number; /** seconds of work and of rest they skipped */ cut?: [number, number] }
export interface AbsAt { i: number; phase: 'ready' | 'rest' | 'switch' | 'work'; left: number; of: number }
export const startAbs = (name: string, steps: AbsStep[], now: number): AbsRun => ({ name, steps, from: now, seen: now })
const clockOf = (r: AbsRun, now: number) => (r.pausedAt ?? now) - r.from
/** Where they are, or nothing when it is over. */
export function absAt(r: AbsRun, now: number): AbsAt | undefined {
  let t = Math.max(0, clockOf(r, now)) / 1000
  for (let i = 0; i < r.steps.length; i++) {
    const s = r.steps[i]
    if (t < s.rest) return { i, phase: !i ? 'ready' : s.side === 1 ? 'switch' : 'rest', left: Math.ceil(s.rest - t), of: s.rest }
    t -= s.rest
    if (t < s.work) return { i, phase: 'work', left: Math.ceil(s.work - t), of: s.work }
    t -= s.work
  }
  return undefined
}
const before = (r: AbsRun, i: number) => stepsTime(r.steps.slice(0, i))
/** Put the clock at the start of a step. */
const jump = (r: AbsRun, i: number, now: number, atWork = false): AbsRun => { const at = r.pausedAt ?? now; return { ...r, seen: now, from: at - (before(r, i) + (atWork ? r.steps[i]?.rest ?? 0 : 0)) * 1000 } }
/** In a rest: start the move now. In a move: on to the next one. */
export function skipAbs(r: AbsRun, now: number): AbsRun {
  const a = absAt(r, now), [w, q] = r.cut ?? [0, 0]
  if (!a) return r
  return a.phase === 'work' ? { ...jump(r, a.i + 1, now), cut: [w + a.left, q] } : { ...jump(r, a.i, now, true), cut: [w, q + a.left] }
}
/** Back to the start of this move, or to the one before when it only just began. */
export function backAbs(r: AbsRun, now: number): AbsRun { const a = absAt(r, now); return !a ? r : jump(r, a.phase === 'work' ? a.i : Math.max(0, a.i - 1), now, a.phase === 'work') }
export const pauseAbs = (r: AbsRun, now: number): AbsRun => (r.pausedAt ? r : { ...r, pausedAt: now, seen: now })
export const resumeAbs = (r: AbsRun, now: number): AbsRun => { const { pausedAt, ...x } = r; return pausedAt ? { ...x, from: r.from + (now - pausedAt), seen: now } : r }
/** The app was closed or asleep: stop the clock where they left, so nothing counts that they did not do. */
export const AWAY = 5_000
export const awayAbs = (r: AbsRun, now: number): AbsRun => (!r.pausedAt && now - r.seen > AWAY ? { ...r, pausedAt: r.seen } : r)
/** Seconds of real work so far, without rest or anything they skipped. */
export function workDone(r: AbsRun, now: number): number {
  const a = absAt(r, now)
  return Math.max(0, r.steps.slice(0, a?.i ?? r.steps.length).reduce((n, s) => n + s.work, 0) + (a?.phase === 'work' ? a.of - a.left : 0) - (r.cut?.[0] ?? 0))
}
export const LEAST_WORK = 60
/** What goes in the log. Less than a minute of work is not worth a line. */
export function absLog(r: AbsRun, now: number, activity = ABS_NAME): Omit<ActivityLog, 'id'> | undefined {
  if (workDone(r, now) < LEAST_WORK) return undefined
  const [w, q] = r.cut ?? [0, 0], mins = Math.max(1, Math.round((Math.min(clockOf(r, now) / 1000, stepsTime(r.steps)) - w - q) / 60))
  return { date: ymd(new Date(now)), activity, mins, feel: 'okay', adjust: false }
}

export const sideName = (s: AbsStep): string | undefined => (s.side === undefined ? undefined : `${s.side ? 'Right' : 'Left'} ${ABS_MOVES[s.id]?.sides ?? 'side'}`)
export const HOW: Record<'hold' | 'slow' | 'move', string> = { hold: 'Hold still and breathe', slow: 'Slow, clean reps', move: 'Keep moving' }

// ---- saved -------------------------------------------------------------------------------------------------
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const good = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi
/** `known` has the moves a saved run may name. Recovery uses the same clock with its own moves. */
export function cleanAbs(v: unknown, known: object = ABS_MOVES): AbsRun | undefined {
  if (!isObj(v) || typeof v.name !== 'string' || !good(v.from, 0, 1e14) || !good(v.seen, 0, 1e14) || !Array.isArray(v.steps)) return undefined
  const steps = v.steps.filter((s): s is AbsStep & Record<string, unknown> => isObj(s) && typeof s.id === 'string' && Object.hasOwn(known, s.id) && good(s.work, 1, 600) && good(s.rest, 0, 600) && (s.side === undefined || s.side === 0 || s.side === 1) && (s.round === undefined || good(s.round, 1, 99)))
  return steps.length && steps.length === v.steps.length ? { name: v.name.slice(0, 40), steps, from: v.from, seen: v.seen, ...(good(v.pausedAt, 1, 1e14) ? { pausedAt: v.pausedAt } : {}), ...(Array.isArray(v.cut) && v.cut.length === 2 && v.cut.every((x) => good(x, 0, 1e5)) ? { cut: [v.cut[0], v.cut[1]] as [number, number] } : {}) } : undefined
}
export const cleanAbsPrefs = (v: unknown): AbsPrefs | undefined => {
  if (!isObj(v)) return undefined
  const count = ABS_COUNTS.find((n) => n === v.count), pace = ([1, 2, 3] as const).find((x) => x === v.pace)
  return count || pace ? { ...(count ? { count } : {}), ...(pace ? { pace } : {}) } : undefined
}
