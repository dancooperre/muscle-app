import { partOf } from '../data/parts'
import { getExercise } from '../data/exercises'
import { blockSeconds, type Block, type Item, type Layout } from './blocks'
import { MAX_SETS } from './coach'
import { crewOn } from './crew'
import { addToRow } from './grid'
import { buildSteps, currentStep, pending, type Step } from './gym'
import type { Loadout } from './loading'
import { MUSCLE_TABS, ranked, tabOf } from './picker'
import { hasLoad, plan, usable, type GenProfile } from './program'
import type { Target } from './progress'
import { groupsOfExercises, groupsOfMuscles } from './restdays'
import { tickOn, toRounds, type Day } from './rotation'
import { toLog, type ExerciseLog, type SessionLog } from './session'

/**
 * Changing a workout while it is going (Dan, December 23, 2026): end it early, or make it longer. What was logged and
 * what was planned both stay. What they leave out is dropped for today and never counts as missed.
 */
type Lift = Extract<Item, { type: 'lift' }>
const liftsOf = (b: Block): Lift[] => b.items.filter((it): it is Lift => it.type === 'lift')
const workRows = (l: Layout): Block[] => l.blocks.filter((b) => b.part === 'workout')

/** Seconds still to go: work, moving and rest of every step that is left. */
export function leftSeconds(s: SessionLog, l: Layout, steps: Step[] = buildSteps(l, s), rows?: (blockId: string) => boolean): number {
  const left = pending(s, steps).filter((x) => !rows || rows(x.blockId))
  const own = (list: Step[]) => list.reduce((n, x) => n + x.work + x.after.sec, 0)
  if (!crewOn(s)) return own(left)
  // people take turns, so a rotation takes longer: the same share of its time as there are steps left in it
  return own(left.filter((x) => x.part !== 'workout')) + workRows(l).reduce((n, b) => {
    const all = steps.filter((x) => x.blockId === b.id).length
    return all ? n + blockSeconds(b, s) * (left.filter((x) => x.blockId === b.id).length / all) : n
  }, 0)
}

// ---- ending early -------------------------------------------------------------------------------------
export interface EndPlan {
  /** sets logged, and sets planned in all */
  sets: number; planned: number
  /** finish the rotation or exercise they are in, and drop the ones after it */
  row?: { sec: number; rotation: boolean }
  /** go to the cool-down now */
  cool?: { sec: number }
}
/** The ways to stop that make sense right now. */
export function endPlan(s: SessionLog, l: Layout): EndPlan {
  const steps = buildSteps(l, s), left = pending(s, steps), main = left.filter((x) => x.part === 'workout')
  const sets = s.exercises.reduce((n, e) => n + e.sets.length, 0), planned = s.exercises.reduce((n, e) => n + e.plan.length, 0)
  if (!sets || !main.length) return { sets, planned }
  const cool = left.some((x) => x.part === 'cooldown') ? { sec: leftSeconds(s, l, steps, (id) => l.blocks.find((b) => b.id === id)?.part === 'cooldown') } : undefined
  const here = main[0].blockId
  const row = main.some((x) => x.blockId !== here) ? { rotation: main[0].circuit, sec: leftSeconds(s, l, steps, (id) => id === here) + (cool?.sec ?? 0) } : undefined
  return { sets, planned, row, cool }
}
/** Drop what is left of the main workout. 'row' first finishes the rotation they are in. */
export function endEarly(s: SessionLog, l: Layout, how: 'row' | 'all'): SessionLog {
  const main = pending(s, buildSteps(l, s)).filter((x) => x.part === 'workout')
  if (!main.length) return s
  const rows = [...new Set([...(s.ended?.rows ?? []), ...main.map((x) => x.blockId)])].filter((id) => how === 'all' || id !== main[0].blockId)
  return { ...s, ended: { rows, at: s.hist?.length ?? 0 }, ...(how === 'all' ? { clock: undefined, restEndsAt: undefined } : {}) }
}
/** Changed their mind: everything they left out is back. */
export const keepGoing = (s: SessionLog): SessionLog => ({ ...s, ended: undefined, clock: undefined })
/** What "keep going" would bring back, in seconds. */
export const droppedSeconds = (s: SessionLog, l: Layout): number => (s.ended ? leftSeconds({ ...s, ended: undefined }, l) - leftSeconds(s, l) : 0)

// ---- making it longer ----------------------------------------------------------------------------------
export const MORE_MINUTES = [5, 10, 15, 20]
export interface MoreCtx { gp: GenProfile; loadout: Loadout; progress: Record<string, Target>; deload: boolean; /** a deload, a bad night or a spent day: fewer sets */ easy: boolean; rotate: boolean }
export interface More { id: 'rounds' | 'moves'; day: Day; sec: number; /** one line for each thing that is added */ lines: string[] }

const nameOf = (id: string) => getExercise(id).name
/** One more set of the same kind. It is marked, so a tired extra set never holds back the next weight. */
const oneMore = (e: ExerciseLog): ExerciseLog => {
  const like = e.plan.findLast((p) => p.kind === 'back' || p.kind === 'work') ?? { reps: e.target.reps, kg: e.target.kg, kind: 'work' as const }
  return { ...e, plan: [...e.plan, { ...like }], more: (e.more ?? 0) + 1 }
}
const addRound = (d: Day, id: string): Day => {
  const b = d.layout.blocks.find((x) => x.id === id)!, mine = liftsOf(b).map((it) => it.ex)
  return {
    session: { ...d.session, exercises: d.session.exercises.map((e, i) => (mine.includes(i) ? oneMore(e) : e)) },
    layout: b.kind === 'circuit' ? { blocks: d.layout.blocks.map((x) => (x === b ? { ...x, rounds: (x.rounds ?? 1) + 1 } : x)) } : d.layout,
  }
}
/** Rows that can take another round: not a test at a max, not over 5 sets, and not one they left out. */
function openRows(s: SessionLog, l: Layout): Block[] {
  const ok = workRows(l).filter((b) => b.kind !== 'timed' && liftsOf(b).length > 0 && !s.ended?.rows.includes(b.id) && liftsOf(b).every((it) => !s.exercises[it.ex].test && s.exercises[it.ex].plan.length < MAX_SETS))
  const todo = new Set(pending(s, buildSteps(l, s)).map((x) => x.blockId)), open = ok.filter((b) => todo.has(b.id))
  return open.length ? open : ok // everything done: go back to one of them
}
/** More rounds of what they are already doing, spread over the rotations that are left. */
function moreRounds(s: SessionLog, l: Layout, sec: number): More | undefined {
  const was = leftSeconds(s, l), added = new Map<string, number>()
  let day: Day = { session: s, layout: l }, got = 0
  const rows = openRows(s, l).map((b) => b.id)
  for (let guard = 0; guard < 20; guard++) {
    const can = new Set(workRows(day.layout).filter((b) => liftsOf(b).every((it) => day.session.exercises[it.ex]?.plan.length < MAX_SETS)).map((b) => b.id))
    const next = rows.filter((id) => can.has(id)).sort((a, b) => (added.get(a) ?? 0) - (added.get(b) ?? 0))[0]
    if (!next) break
    const d = addRound(day, next), n = leftSeconds(d.session, d.layout) - was
    if (got && Math.abs(n - sec) >= Math.abs(got - sec)) break
    day = d; got = n
    added.set(next, (added.get(next) ?? 0) + 1)
  }
  if (!got) return undefined
  const lines = [...added].map(([id, n]) => {
    const b = l.blocks.find((x) => x.id === id)!, names = liftsOf(b).map((it) => nameOf(s.exercises[it.ex].exId)).join(', ')
    return `${n} more ${b.kind === 'circuit' ? (n === 1 ? 'round' : 'rounds') : n === 1 ? 'set' : 'sets'}: ${names}`
  })
  return { id: 'rounds', day, sec: got, lines }
}

/** Smaller exercises for the muscles of today, those with the fewest sets first, and parts that did not work yet. */
export function extraMoves(s: SessionLog, c: MoreCtx, want = 4): string[] {
  const used = s.exercises.map((e) => e.exId), groups = groupsOfExercises(used)
  const sets = (tab: string) => s.exercises.reduce((n, e) => n + (tabOf(e.exId) === tab ? e.plan.length : 0), 0)
  const tabs = MUSCLE_TABS.filter((t) => t.id === 'core' || groupsOfMuscles(t.muscles).some((g) => groups.includes(g))).map((t) => t.id).sort((a, b) => sets(a) - sets(b))
  const out: string[] = []
  // first small moves for a new part of a muscle, then any small move, then anything that is not heavy
  for (const pass of [0, 1, 2]) for (const t of tabs) {
    if (out.length >= want) return out
    if (out.some((id) => tabOf(id) === t) && (pass < 2 || t === 'core')) continue
    const seen = [...used, ...out].filter((id) => tabOf(id) === t).map((id) => partOf(getExercise(id)))
    const e = ranked(t, c.gp, c.loadout).find((x) => !x.extra && usable(x, c.gp) && hasLoad(x, c) && !used.includes(x.id) && !out.includes(x.id) && (pass < 2 ? !x.big : x.equipment !== 'barbell') && (pass > 0 || !seen.includes(partOf(x))))
    if (e) out.push(e.id)
  }
  return out
}
const logOf = (id: string, c: MoreCtx) => toLog(plan(getExercise(id), c.gp, { focus: 'Full body', deload: c.deload, progress: c.progress, loadout: c.loadout }))
/** Put exercises in before the cool-down: one new rotation, or one after another. */
export function addMoves(s: SessionLog, l: Layout, ids: string[], c: MoreCtx, sets?: number): Day {
  const logs = ids.map((id) => { const e = logOf(id, c); return sets ? toRounds(e, sets) : e })
  return c.rotate ? addToRow(s, l, undefined, logs, false) : logs.reduce<Day>((d, e) => tickOn(d.session, d.layout, e, { rotate: false }), { session: s, layout: l })
}
function moreMoves(s: SessionLog, l: Layout, sec: number, c: MoreCtx): More | undefined {
  const ids = extraMoves(s, c), was = leftSeconds(s, l)
  let best: (More & { off: number }) | undefined
  for (let k = 1; k <= ids.length; k++) for (const n of c.easy ? [2] : [3, 2, 4]) {
    const day = addMoves(s, l, ids.slice(0, k), c, n), got = leftSeconds(day.session, day.layout) - was
    const off = Math.abs(got - sec) + (n === 3 ? 0 : 30) // 3 sets is the normal amount
    if (!best || off < best.off) best = { id: 'moves', day, sec: got, off, lines: [`${n} ${k > 1 && c.rotate ? 'rounds' : 'sets'}: ${ids.slice(0, k).map(nameOf).join(', ')}`] }
  }
  return best && { id: best.id, day: best.day, sec: best.sec, lines: best.lines }
}
/** What fits in this many extra minutes, the closest one first. */
export function moreFor(s: SessionLog, l: Layout, mins: number, c: MoreCtx): More[] {
  const sec = mins * 60
  return [moreRounds(s, l, sec), moreMoves(s, l, sec, c)].filter((x): x is More => !!x && x.sec > 0).sort((a, b) => Math.abs(a.sec - sec) - Math.abs(b.sec - sec))
}
/** Save it. A clock that belongs to another step now is stopped, so nothing is ticked off by accident. */
export function extend(s: SessionLog, l: Layout, day: Day): SessionLog {
  const next: SessionLog = { ...s, exercises: day.session.exercises, off: day.session.off, layout: day.layout }
  return currentStep(s, buildSteps(l, s))?.id === currentStep(next, buildSteps(day.layout, next))?.id ? next : { ...next, clock: undefined }
}
