import { getExercise } from '../data/exercises'
import { partOf } from '../data/parts'
import {
  DEFAULT_MOVE, DEFAULT_REST, LIGHT_REST, blockSeconds, defaultLayout, moveAfter, circuitRest, orderCircuit, resizePlan, unlink, type Block, type Item, type Layout, type LayoutCtx,
} from './blocks'
import type { GenProfile, PlannedExercise } from './program'
import { logSet, restAfter, restSeconds, startSession, swapExercise, type ExerciseLog, type SessionLog } from './session'
import type { Level } from './types'

/**
 * Rotations: one set of a big lift, then a set for another muscle, then another, and back to the top until every set
 * is done. While one muscle rests the next one works. In the saved layout a rotation is a circuit block.
 */
export const MAX_ROTATION = 4
type Lift = Extract<Item, { type: 'lift' }>
export type Day = { session: SessionLog; layout: Layout }

/** How many exercises to plan when they rotate. Shared rest leaves room for a little more than straight sets. */
export function rotationCount(mins: number, level: Level): number {
  if (mins <= 30) return 4
  if (level === 'new') return 6
  if (level === 'beginner') return mins <= 45 ? 6 : 7
  return 8
}
/** 3 or 4 in each. 5 becomes 3 and 2, because everything has to go somewhere. */
export function groupSizes(n: number): number[] {
  const g = Math.max(1, Math.ceil(n / MAX_ROTATION))
  return Array.from({ length: g }, (_, i) => Math.floor(n / g) + (i < n % g ? 1 : 0))
}

const HEAVY_LEGS = ['squat', 'hinge', 'lunge']
/** How much two exercises get in each other's way inside one rotation. 0 is a good match. */
export function clash(a: string, b: string): number {
  const A = getExercise(a), B = getExercise(b)
  let n = 0
  if (A.primary.length && A.primary[0] === B.primary[0]) n += partOf(A) === partOf(B) ? 12 : 5
  if (A.big && B.big) n += A.primary.some((m) => B.primary.includes(m)) ? 8 : 4 // two presses or two pulls tire the same helpers
  if (HEAVY_LEGS.includes(A.pattern) && HEAVY_LEGS.includes(B.pattern)) n += 6
  if (A.equipment === 'barbell' && B.equipment === 'barbell') n += 3 // one bar: the plates would have to change every round
  return n
}
const cost = (ids: string[]): number => ids.reduce((n, a, i) => n + ids.slice(i + 1).reduce((m, b) => m + clash(a, b), 0), 0)

/** Split exercises into rotations that do not compete. Positions in the list come back, biggest lifts leading. */
export function groupUp(ids: string[]): number[][] {
  const sizes = groupSizes(ids.length)
  const big = (i: number) => { const e = getExercise(ids[i]); return e.power ? -1 : e.big ? 0 : 1 } // explosive lifts while they are fresh
  const order = ids.map((_, i) => i).sort((a, b) => big(a) - big(b) || a - b)
  const groups = sizes.map((_, g) => [order[g]])
  for (const i of order.slice(sizes.length)) {
    const add = (g: number) => groups[g].reduce((n, k) => n + clash(ids[k], ids[i]), 0)
    const open = groups.map((_, g) => g).filter((g) => groups[g].length < sizes[g])
    groups[open.sort((a, b) => add(a) - add(b) || a - b)[0]].push(i)
  }
  // trade places while that makes a better mix. The lift that leads each rotation stays.
  const names = (g: number[]) => g.map((i) => ids[i])
  for (let better = true, n = 0; better && n < 20; n++) {
    better = false
    for (let a = 0; a < groups.length; a++) for (let b = a + 1; b < groups.length; b++)
      for (let x = 1; x < groups[a].length; x++) for (let y = 1; y < groups[b].length; y++) {
        const A = groups[a].map((v, k) => (k === x ? groups[b][y] : v)), B = groups[b].map((v, k) => (k === y ? groups[a][x] : v))
        if (cost(names(A)) + cost(names(B)) < cost(names(groups[a])) + cost(names(groups[b]))) { groups[a] = A; groups[b] = B; better = true }
      }
  }
  return groups
}

const liftsOf = (b: Block): Lift[] => b.items.filter((it): it is Lift => it.type === 'lift')
const untouched = (b: Block, s: SessionLog) => liftsOf(b).every((it) => !s.exercises[it.ex]?.sets.length)
const isSingle = (b: Block, s: SessionLog) => b.part === 'workout' && b.kind === 'straight' && b.items.length === 1 && b.items[0].type === 'lift' && untouched(b, s)

/** The same number of rounds for everyone. A suggestion about sets only still fits the lift that sets the rounds. */
export const toRounds = (e: ExerciseLog, n: number): ExerciseLog => {
  if (e.plan.length === n) return e
  const r = resizePlan(e, n)
  return e.sugg ? { ...r, sugg: { n: r.plan.length, from: r.plan.length, why: '' } } : r
}
function rotationBlock(items: Item[], s: SessionLog): { block: Block; rounds: number } {
  const ordered = orderCircuit(items, s), lead = ordered[0] as Lift
  const rounds = s.exercises[lead.ex].plan.length
  return { rounds, block: { id: `r${lead.ex}`, part: 'workout', kind: 'circuit', items: ordered, rounds, restSec: DEFAULT_REST, moveSec: DEFAULT_MOVE } }
}

/** Turn straight-set exercises that follow each other into rotations. Circuits, timed work and logged sets stay as they are. */
export function makeRotations(s: SessionLog, l: Layout): Day {
  const blocks: Block[] = []
  let exercises = s.exercises, run: Block[] = []
  const flush = () => {
    if (run.length < 2) blocks.push(...run)
    else for (const g of groupUp(run.map((b) => s.exercises[(b.items[0] as Lift).ex].exId))) {
      if (g.length < 2) { blocks.push(run[g[0]]); continue }
      const { block, rounds } = rotationBlock(g.map((k) => run[k].items[0]), s)
      blocks.push(block)
      exercises = exercises.map((e, i) => (block.items.some((it) => it.type === 'lift' && it.ex === i) ? toRounds(e, rounds) : e))
    }
    run = []
  }
  for (const b of l.blocks) { if (isSingle(b, s)) run.push(b); else { flush(); blocks.push(b) } }
  flush()
  return { session: { ...s, exercises }, layout: { blocks } }
}
export const isRotation = (b: Block): boolean => b.part === 'workout' && b.kind === 'circuit'
export const hasRotations = (l: Layout): boolean => l.blocks.some(isRotation)
/** Could "Rotate" change anything? */
export const canRotate = (s: SessionLog, l: Layout): boolean => l.blocks.filter((b) => isSingle(b, s)).length > 1
/** Back to one exercise at a time. */
export const splitRotations = (s: SessionLog, l: Layout): Layout => l.blocks.filter((b) => isRotation(b) && untouched(b, s)).reduce((n, b) => unlink(n, b.id, s), l)

/** A strength test needs fresh muscles and full rest, so it comes first, on its own. Then the rest rotates. */
export function testsFirst(s: SessionLog, l: Layout): Layout {
  return { blocks: l.blocks.flatMap((b) => {
    const tested = b.kind === 'circuit' ? liftsOf(b).filter((it) => s.exercises[it.ex]?.test) : []
    if (!tested.length) return [b]
    const single = (it: Item, k: number): Block => ({ id: `${b.id}-t${k}`, part: b.part, kind: 'straight', restSec: it.type === 'lift' ? restSeconds(s.exercises[it.ex].exId) : DEFAULT_REST, moveSec: 0, items: [it] })
    const rest = b.items.filter((it) => !tested.includes(it as Lift))
    return [...tested.map(single), ...(rest.length > 1 ? [{ ...b, items: rest }] : rest.map((it) => single(it, tested.length)))]
  }) }
}

/** The most important lift, then what gets in its way the least. For a short day in one rotation. */
export function bestFew(list: PlannedExercise[], n: number): PlannedExercise[] {
  const out = list.slice(0, 1), rest = list.slice(1)
  while (out.length < n && rest.length) {
    const cost = (p: PlannedExercise) => out.reduce((m, o) => m + clash(o.exId, p.exId), 0) + list.indexOf(p) * 1.5
    const best = rest.reduce((a, b) => (cost(b) < cost(a) ? b : a))
    out.push(best)
    rest.splice(rest.indexOf(best), 1)
  }
  return out
}

// ---- time ---------------------------------------------------------------------------------------------
/** Seconds the main workout takes when these exercises rotate. */
export function rotatedSeconds(list: PlannedExercise[]): number {
  const s = startSession('2000-01-03', '', list, false, 0)
  const { session, layout } = makeRotations(s, { blocks: list.map((_, i) => ({ id: `x${i}`, part: 'workout', kind: 'straight', restSec: DEFAULT_REST, moveSec: 0, items: [{ type: 'lift', ex: i }] })) })
  // changing over from one rotation to the next takes a normal rest
  return layout.blocks.reduce((n, b) => n + blockSeconds(b, session), 0) + (layout.blocks.length - 1) * DEFAULT_REST
}
/** Drop the smallest exercises first, then a round, never below 2. The big lifts stay. */
export function fitRotations(planned: PlannedExercise[], mins: number): PlannedExercise[] {
  let list = planned
  const over = () => rotatedSeconds(list) > mins * 60
  while (over() && list.length > 1) {
    const at = list.findLastIndex((p) => !getExercise(p.exId).big)
    if (at < 0) break
    list = list.filter((_, i) => i !== at)
  }
  for (;;) {
    const most = Math.max(...list.map((p) => p.sets.length))
    if (!over() || most <= 2) return list
    list = list.map((p) => (p.sets.length === most ? { ...p, sets: p.sets.slice(0, -1) } : p))
  }
}

/** The extra sets of an off season only stay when they do not push an exercise out of the workout. */
export function bestVolume(gp: GenProfile, make: (gp: GenProfile) => PlannedExercise[]): PlannedExercise[] {
  const a = make(gp)
  if (gp.volume !== 'more') return a
  const b = make({ ...gp, volume: undefined })
  return a.length < b.length ? b : a
}

// ---- ticking exercises on and off ------------------------------------------------------------------
const insert = (list: Block[], at: number, b: Block): Block[] => [...list.slice(0, at), b, ...list.slice(at)]
/** Light warm-up sets belong to the first big lift. When that lift goes, they move to the next one. */
export function mendLight(s: SessionLog, l: Layout, add: boolean): Layout {
  const order = l.blocks.filter((b) => b.part === 'workout').flatMap(liftsOf).map((it) => it.ex)
  const first = order.find((i) => getExercise(s.exercises[i].exId).big && getExercise(s.exercises[i].exId).equipment !== 'bodyweight')
  const isLight = (b: Block) => b.items.some((it) => it.type === 'light')
  if (l.blocks.some(isLight)) return { blocks: l.blocks.flatMap((b) => (!isLight(b) ? [b] : first === undefined ? [] : [{ ...b, items: b.items.map((it) => (it.type === 'light' ? { ...it, ex: first } : it)) }])) }
  const warm = l.blocks.findLastIndex((b) => b.part === 'warmup')
  if (!add || first === undefined || warm < 0) return l
  const light: Block = { id: 'w-light', part: 'warmup', kind: 'straight', restSec: LIGHT_REST, moveSec: 0, items: [{ type: 'light', ex: first, pct: 0.5, reps: 8 }, { type: 'light', ex: first, pct: 0.7, reps: 5 }] }
  return { blocks: insert(l.blocks, warm + 1, light) }
}

/** Take an exercise out of a workout that has not started. It stays in the list, so one tap brings it back. `empty`: the last one may go too. */
export function tickOff(s: SessionLog, l: Layout, i: number, empty = false): Day {
  const gone = s.exercises[i]
  if (!gone || (!empty && s.exercises.length < 2) || gone.sets.length) return { session: s, layout: l }
  const session: SessionLog = { ...s, exercises: s.exercises.filter((_, k) => k !== i), off: [...(s.off ?? []).filter((e) => e.exId !== gone.exId), gone].slice(-20) }
  const blocks = l.blocks.flatMap((b): Block[] => {
    const kept = b.items.filter((it) => it.type !== 'lift' || it.ex !== i)
    if (!kept.length) return []
    // light sets of the exercise that went are pointed at the next big lift below
    const items = kept.map((it) => (it.type === 'move' || it.ex < i ? it : { ...it, ex: Math.max(0, it.ex - 1) }))
    if (b.kind !== 'circuit' || items.length > 1) return [{ ...b, items }]
    const it = items[0]
    return [{ id: b.id, part: b.part, kind: 'straight', items, moveSec: 0, restSec: it.type === 'lift' ? restSeconds(session.exercises[it.ex].exId) : DEFAULT_REST }]
  })
  return { session, layout: mendLight(session, { blocks }, false) }
}

/** Put an exercise in. It joins the rotation where it competes least; when all are full, the day is grouped again. */
export function tickOn(s: SessionLog, l: Layout, log: ExerciseLog, o: { rotate: boolean; light?: boolean }): Day {
  if (s.exercises.some((e) => e.exId === log.exId)) return { session: s, layout: l }
  const ex = s.exercises.length
  let session: SessionLog = { ...s, exercises: [...s.exercises, log], off: s.off?.filter((e) => e.exId !== log.exId) }
  const item: Lift = { type: 'lift', ex }
  const ids = (b: Block) => liftsOf(b).map((it) => s.exercises[it.ex].exId)
  const open = !o.rotate ? [] : l.blocks.filter((b) => (isRotation(b) || isSingle(b, s)) && b.items.length < MAX_ROTATION && untouched(b, s))
  const score = (b: Block) => cost([...ids(b), log.exId]) - cost(ids(b)) + b.items.length
  const host = open.sort((a, b) => score(a) - score(b))[0]
  let layout: Layout
  if (host) {
    const items = orderCircuit([...host.items, item], session)
    const rounds = host.rounds ?? session.exercises[(host.items[0] as Lift).ex].plan.length
    session = { ...session, exercises: session.exercises.map((e, i) => (items.some((it) => it.type === 'lift' && it.ex === i) ? toRounds(e, rounds) : e)) }
    layout = { blocks: l.blocks.map((b) => (b.id !== host.id ? b : b.kind === 'circuit' ? { ...b, items } : { ...b, kind: 'circuit', items, rounds, restSec: DEFAULT_REST, moveSec: DEFAULT_MOVE })) }
  } else {
    const used = new Set(l.blocks.map((b) => b.id))
    let id = `x${ex}`
    while (used.has(id)) id += 'a'
    const at = l.blocks.findLastIndex((b) => b.part !== 'cooldown') + 1
    layout = { blocks: insert(l.blocks, at, { id, part: 'workout', kind: 'straight', restSec: restSeconds(log.exId), moveSec: 0, items: [item] }) }
    if (o.rotate) ({ session, layout } = makeRotations(session, splitRotations(session, layout)))
  }
  return { session, layout: mendLight(session, layout, !!o.light) }
}

/** For a workout that started empty: a warm-up and cool-down for the muscles that are in it now. */
export function freshEnds({ session, layout }: Day, c: LayoutCtx): Day {
  const ends = defaultLayout(session, c).blocks, part = (p: Block['part']) => ends.filter((b) => b.part === p && b.id !== 'w-light')
  return { session, layout: mendLight(session, { blocks: [...part('warmup'), ...layout.blocks.filter((b) => b.part === 'workout'), ...part('cooldown')] }, true) }
}

/** Trade one exercise for another before any of its sets is logged. It keeps its place and its number of sets. */
export function trade(s: SessionLog, l: Layout, i: number, planned: PlannedExercise): Day {
  const cur = s.exercises[i]
  if (!cur || cur.sets.length || s.exercises.some((e) => e.exId === planned.exId)) return { session: s, layout: l }
  const swapped = swapExercise(s, i, planned)
  const session = { ...swapped, exercises: swapped.exercises.map((e, k) => (k === i ? toRounds(e, cur.plan.length) : e)), off: s.off?.filter((e) => e.exId !== planned.exId) }
  return { session, layout: s.started === false ? mendLight(session, l, false) : l }
}

// ---- list view -----------------------------------------------------------------------------------------
/** Which exercise is next, and in what order to show them: the way the rotations run. */
export function runningOrder(s: SessionLog, l: Layout): { order: number[]; next: number } {
  const blocks = l.blocks.filter((b) => b.part === 'workout')
  const order = [...new Set(blocks.flatMap(liftsOf).map((it) => it.ex).filter((i) => !!s.exercises[i]))]
  s.exercises.forEach((_, i) => { if (!order.includes(i)) order.push(i) })
  const left = (i: number) => s.exercises[i].plan.length - s.exercises[i].sets.length
  for (const b of blocks) {
    const mine = liftsOf(b).map((it) => it.ex).filter((i) => s.exercises[i] && left(i) > 0)
    if (!mine.length) continue
    if (b.kind !== 'circuit') return { order, next: mine[0] }
    const round = Math.min(...mine.map((i) => s.exercises[i].sets.length))
    return { order, next: mine.find((i) => s.exercises[i].sets.length === round)! }
  }
  return { order, next: s.exercises.findIndex((e) => e.sets.length < e.plan.length) }
}
/** Seconds of rest after the newest set of an exercise. In a rotation: time to move on, or the rest at the end of a round. */
export function restNow(s: SessionLog, l: Layout, i: number): number {
  const e = s.exercises[i], b = l.blocks.find((x) => isRotation(x) && liftsOf(x).some((it) => it.ex === i))
  if (!b) return restAfter(e, e.sets.length - 1, restSeconds(e.exId))
  const mine = liftsOf(b), waiting = mine.some((it) => s.exercises[it.ex].sets.length < Math.min(e.sets.length, s.exercises[it.ex].plan.length))
  return waiting ? moveAfter(mine.find((it) => it.ex === i)!, b) : circuitRest(b)
}
/** Log a set in the list view. In a rotation the clock is the time to move on, or the rest at the end of a round. */
export function logInList(s: SessionLog, l: Layout, i: number, set: { reps: number; kg: number }, now: number): SessionLog {
  const next = logSet(s, i, set, now)
  const b = l.blocks.find((x) => isRotation(x) && liftsOf(x).some((it) => it.ex === i))
  if (next === s || !b) return next
  const done = liftsOf(b).every((it) => next.exercises[it.ex].sets.length >= next.exercises[it.ex].plan.length)
  return { ...next, restEndsAt: done ? undefined : now + restNow(next, l, i) * 1000 }
}
/** The exercise with the newest set. */
export function lastLogged(s: SessionLog): number | undefined {
  let best: { i: number; at: number } | undefined
  s.exercises.forEach((e, i) => { const at = e.sets.at(-1)?.at; if (at !== undefined && (!best || at >= best.at)) best = { i, at } })
  return best?.i
}
