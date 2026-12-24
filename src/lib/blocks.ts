import { getExercise, repUnit, type Muscle } from '../data/exercises'
import { COOL_CARDIO, EASY_CARDIO, MOBILITY, STRETCHES } from '../data/warmups'
import type { ExerciseLog, SessionLog } from './session'
import { restSeconds } from './session'
import { hasGear } from './equipment'
import { crewOn, crewSeconds } from './crew'
import type { GearId } from '../data/gear'

export type Part = 'warmup' | 'workout' | 'cooldown'
export type BlockKind = 'straight' | 'circuit' | 'timed'

/** Optional details a person can show or hide in the day table. Hiding never deletes them. */
export interface Extra { restSec?: number; moveSec?: number; workSec?: number; speed?: string; incline?: string; tempo?: string; effort?: string; note?: string }

export type Item =
  | { type: 'lift'; ex: number; extra?: Extra }
  | { type: 'light'; ex: number; pct: number; reps: number }
  | { type: 'move'; id: string; name: string; seconds: number; cues?: string[]; extra?: Extra }

export interface Block {
  id: string
  part: Part
  kind: BlockKind
  items: Item[]
  /** circuits only */
  rounds?: number
  restSec: number
  moveSec: number
}
export interface Layout { blocks: Block[] }

export const ASSUMED_SET_SECONDS = 40
export const DEFAULT_REST = 90
export const DEFAULT_MOVE = 20
export const LIGHT_REST = 30
export const MIN_CIRCUIT = 2
export const MAX_CIRCUIT = 6

// ---- time ----------------------------------------------------------------------------
const setsOf = (it: Item, s: SessionLog): number => (it.type === 'lift' ? s.exercises[it.ex]?.plan.length ?? 0 : 1)
export const workOf = (it: Item): number => (it.type === 'move' ? it.seconds : it.type === 'lift' ? it.extra?.workSec ?? ASSUMED_SET_SECONDS : ASSUMED_SET_SECONDS)
/** Work time when the loop runs a set: a hold takes as long as its target, everything else its own work time. */
export const setSeconds = (it: Item, s: SessionLog): number => {
  const e = it.type === 'lift' ? s.exercises[it.ex] : undefined
  return e && it.type === 'lift' && it.extra?.workSec === undefined && repUnit(e.exId) === 'sec' ? e.target.reps : workOf(it)
}
export const restOf = (it: Item, b: Block, s: SessionLog): number => {
  if (it.type === 'light') return LIGHT_REST
  if (it.type === 'lift') return it.extra?.restSec ?? (s.exercises[it.ex] ? restSeconds(s.exercises[it.ex].exId) : b.restSec)
  return 0
}

/** Rest between rounds of a circuit: the longest rest typed on any row, else the circuit's own rest. */
export const circuitRest = (b: Block): number => {
  const typed = b.items.map((it) => (it.type === 'lift' ? it.extra?.restSec : undefined)).filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
  return typed.length ? Math.max(...typed) : b.restSec
}
/** Move time after one station of a circuit: typed on its row, else the circuit's own. */
export const moveAfter = (it: Item, b: Block): number => (it.type === 'lift' && typeof it.extra?.moveSec === 'number' ? it.extra.moveSec : b.moveSec)

/** Seconds a block takes, from sets, work time, rest and move time. */
export function blockSeconds(b: Block, s: SessionLog): number {
  if (b.part === 'workout' && b.kind !== 'timed' && crewOn(s)) return crewSeconds(b, s) // people take turns
  if (b.kind === 'timed') return b.items.reduce((n, it) => n + workOf(it), 0)
  if (b.kind === 'circuit') {
    const rounds = b.rounds ?? 1
    const work = b.items.reduce((t, it) => t + workOf(it), 0)
    const move = b.items.slice(0, -1).reduce((t, it) => t + moveAfter(it, b), 0)
    return rounds * (work + move) + Math.max(0, rounds - 1) * circuitRest(b)
  }
  // straight: every set is work + rest, with no rest after the last set of the block
  let total = 0, count = 0
  b.items.forEach((it, idx) => {
    const sets = setsOf(it, s)
    for (let k = 0; k < sets; k++) {
      total += workOf(it)
      count++
      const last = idx === b.items.length - 1 && k === sets - 1
      if (!last) total += restOf(it, b, s)
    }
  })
  return count ? total : 0
}

export interface BlockTime { id: string; startSec: number; seconds: number }
export function layoutTimes(l: Layout, s: SessionLog): { blocks: BlockTime[]; totalSec: number; partSec: Record<Part, number> } {
  let t = 0
  const partSec: Record<Part, number> = { warmup: 0, workout: 0, cooldown: 0 }
  const blocks = l.blocks.map((b) => {
    const seconds = blockSeconds(b, s)
    const bt = { id: b.id, startSec: t, seconds }
    t += seconds
    partSec[b.part] += seconds
    return bt
  })
  return { blocks, totalSec: t, partSec }
}

/** 18:05 style clock label for a start time plus an offset in seconds. */
export function clockLabel(startHHMM: string, offsetSec: number): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(startHHMM)
  const base = m ? Math.min(23, Number(m[1])) * 60 + Math.min(59, Number(m[2])) : 18 * 60
  const total = (base + Math.floor(offsetSec / 60)) % (24 * 60)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}
export const fmtMinutes = (sec: number): string => `${Math.max(1, Math.round(sec / 60))} min`

// ---- building the default layout ------------------------------------------------------
export interface LayoutCtx {
  /** cardio equipment the person told us they have (see cardioGear) */
  gear: readonly GearId[]
  warmupMins: number
  cooldownMins: number
  focusMuscles?: Muscle[]
}

const musclesOf = (s: SessionLog): Muscle[] => {
  const seen: Muscle[] = []
  for (const e of s.exercises) for (const m of [...getExercise(e.exId).primary, ...getExercise(e.exId).secondary]) if (!seen.includes(m)) seen.push(m)
  return seen
}

export function defaultLayout(s: SessionLog, c: LayoutCtx): Layout {
  const blocks: Block[] = []
  const muscles = musclesOf(s)

  // ---- warm-up: easy cardio, moving stretches, light sets of the first big lift
  if (c.warmupMins > 0) {
    const warmSec = c.warmupMins * 60
    const cardio = EASY_CARDIO.find((m) => hasGear(c.gear, m.needs))!
    const cardioSec = Math.max(60, Math.round(warmSec * 0.35 / 15) * 15)
    blocks.push({ id: 'w-cardio', part: 'warmup', kind: 'timed', restSec: 0, moveSec: 0, items: [{ type: 'move', id: cardio.id, name: cardio.name, seconds: cardioSec, cues: cardio.cues }] })
    const firstBig = s.exercises.findIndex((e) => getExercise(e.exId).big && getExercise(e.exId).equipment !== 'bodyweight')
    const lightSec = firstBig >= 0 ? 2 * (ASSUMED_SET_SECONDS + LIGHT_REST) : 0
    const mobSec = Math.max(0, warmSec - cardioSec - lightSec)
    const mobCount = Math.min(6, Math.max(2, Math.round(mobSec / 30)))
    const mob = MOBILITY.filter((m) => m.muscles?.some((x) => muscles.includes(x)))
    const picks = [...mob, ...MOBILITY.filter((m) => !mob.includes(m))].slice(0, mobCount)
    blocks.push({ id: 'w-mobility', part: 'warmup', kind: 'timed', restSec: 0, moveSec: 0, items: picks.map((m) => ({ type: 'move' as const, id: m.id, name: m.name, seconds: 30, cues: m.cues })) })
    if (firstBig >= 0) {
      blocks.push({ id: 'w-light', part: 'warmup', kind: 'straight', restSec: LIGHT_REST, moveSec: 0, items: [{ type: 'light', ex: firstBig, pct: 0.5, reps: 8 }, { type: 'light', ex: firstBig, pct: 0.7, reps: 5 }] })
    }
  }

  // ---- workout: one straight block per exercise
  s.exercises.forEach((e, i) => {
    blocks.push({ id: `x${i}`, part: 'workout', kind: 'straight', restSec: restSeconds(e.exId), moveSec: 0, items: [{ type: 'lift', ex: i }] })
  })

  // ---- cool-down: slow walk or cycle, then stretches for what was trained
  if (c.cooldownMins > 0) {
    const coolSec = c.cooldownMins * 60
    const walkSec = Math.max(60, Math.round(coolSec * 0.4 / 15) * 15)
    const { id, name, cues } = COOL_CARDIO.find((m) => hasGear(c.gear, m.needs))!
    blocks.push({ id: 'c-walk', part: 'cooldown', kind: 'timed', restSec: 0, moveSec: 0, items: [{ type: 'move', id, name, cues, seconds: walkSec }] })
    const left = Math.max(0, coolSec - walkSec)
    const trained = STRETCHES.filter((st) => st.muscles?.some((m) => muscles.includes(m)))
    const count = Math.max(1, Math.min(trained.length, Math.floor(left / 20)))
    const secEach = Math.min(30, Math.max(10, Math.round(left / count / 5) * 5))
    blocks.push({ id: 'c-stretch', part: 'cooldown', kind: 'timed', restSec: 0, moveSec: 0, items: trained.slice(0, count).map((m) => ({ type: 'move' as const, id: m.id, name: m.name, seconds: secEach, cues: m.cues })) })
  }
  return { blocks: blocks.filter((b) => b.items.length > 0) }
}

/** The saved layout, or the default built from the session. */
export const layoutOf = (s: SessionLog, c: LayoutCtx): Layout => s.layout ?? defaultLayout(s, c)

// ---- circuits -------------------------------------------------------------------------
const loadScore = (e: ExerciseLog): number => (getExercise(e.exId).power ? 2000 : getExercise(e.exId).big ? 1000 : 0) + e.target.kg
/** Heaviest press or lift first in each round. */
export function orderCircuit(items: Item[], s: SessionLog): Item[] {
  const score = (it: Item) => (it.type === 'lift' && s.exercises[it.ex] ? loadScore(s.exercises[it.ex]) : -1)
  return [...items].sort((a, b) => score(b) - score(a))
}

/** Pairs of circuit items that share a main muscle. */
export function sharedMuscles(b: Block, s: SessionLog): { a: string; b: string; muscle: Muscle }[] {
  const out: { a: string; b: string; muscle: Muscle }[] = []
  const lifts = b.items.filter((i): i is Extract<Item, { type: 'lift' }> => i.type === 'lift')
  for (let i = 0; i < lifts.length; i++) for (let j = i + 1; j < lifts.length; j++) {
    const A = getExercise(s.exercises[lifts[i].ex].exId), B = getExercise(s.exercises[lifts[j].ex].exId)
    const m = A.primary.find((x) => B.primary.includes(x))
    if (m) out.push({ a: A.name, b: B.name, muscle: m })
  }
  return out
}
export const circuitHint = 'These share muscles, so expect fewer reps in later rounds.'

/** Exercises in the session that do not compete with this one (different main muscles). */
export function nonCompeting(exIndex: number, s: SessionLog): number[] {
  const me = getExercise(s.exercises[exIndex].exId)
  return s.exercises.map((_, i) => i).filter((i) => i !== exIndex && !getExercise(s.exercises[i].exId).primary.some((m) => me.primary.includes(m)))
}

// ---- editing --------------------------------------------------------------------------
const mapBlock = (l: Layout, id: string, f: (b: Block) => Block): Layout => ({ blocks: l.blocks.map((b) => (b.id === id ? f(b) : b)) })

export const resizePlan = (e: ExerciseLog, n: number): ExerciseLog => {
  const keep = Math.max(n, e.sets.length, 1)
  if (keep === e.plan.length) return e
  const plan = e.plan.slice(0, keep)
  while (plan.length < keep) plan.push({ ...plan[plan.length - 1] })
  return { ...e, plan }
}

/** Add or remove one set (straight) or round (circuit). Never goes below what is already logged, or below 1. */
export function changeSets(s: SessionLog, l: Layout, blockId: string, delta: 1 | -1, itemIdx = 0): { session: SessionLog; layout: Layout } {
  const b = l.blocks.find((x) => x.id === blockId)
  if (!b || b.part !== 'workout') return { session: s, layout: l }
  if (b.kind === 'circuit') {
    const logged = Math.max(0, ...b.items.map((it) => (it.type === 'lift' ? s.exercises[it.ex]?.sets.length ?? 0 : 0)))
    const rounds = Math.min(20, Math.max(logged, 1, (b.rounds ?? 1) + delta))
    const exercises = s.exercises.map((e, i) => (b.items.some((it) => it.type === 'lift' && it.ex === i) ? resizePlan(e, rounds) : e))
    return { session: { ...s, exercises }, layout: mapBlock(l, blockId, (x) => ({ ...x, rounds })) }
  }
  const it = b.items[itemIdx]
  if (!it || it.type !== 'lift') return { session: s, layout: l }
  const n = Math.min(20, s.exercises[it.ex].plan.length + delta)
  return { session: { ...s, exercises: s.exercises.map((e, i) => (i === it.ex ? resizePlan(e, n) : e)) }, layout: l }
}

/** Can this block join the one below it (a straight exercise or a whole circuit)? Used by the link buttons. */
export function canLinkNext(s: SessionLog, l: Layout, blockId: string): boolean {
  const i = l.blocks.findIndex((b) => b.id === blockId)
  const a = l.blocks[i], n = l.blocks[i + 1]
  if (!a || !n || a.part !== 'workout' || n.part !== 'workout' || a.kind === 'timed' || n.kind === 'timed') return false
  if (a.items.length + n.items.length > MAX_CIRCUIT) return false
  const started = [...a.items, ...n.items].some((it) => it.type === 'lift' && (s.exercises[it.ex]?.sets.length ?? 0) > 0)
  return !started
}

/** Join a straight block with the next straight workout block into a circuit (a superset is a circuit of 2). */
export function linkWithNext(s: SessionLog, l: Layout, blockId: string): { session: SessionLog; layout: Layout } {
  const i = l.blocks.findIndex((b) => b.id === blockId)
  const a = l.blocks[i], n = l.blocks[i + 1]
  if (!canLinkNext(s, l, blockId)) return { session: s, layout: l }
  const items = [...a.items, ...n.items]
  if (items.length > MAX_CIRCUIT) return { session: s, layout: l }
  const host = a.kind === 'circuit' ? a : n.kind === 'circuit' ? n : undefined // an existing circuit keeps its rounds and timing
  const rounds = host ? host.rounds ?? 3 : Math.max(1, s.exercises[(a.items[0] as { ex: number }).ex].plan.length)
  const ordered = orderCircuit(items, s)
  const exercises = s.exercises.map((e, k) => (ordered.some((it) => it.type === 'lift' && it.ex === k) ? resizePlan(e, rounds) : e))
  const merged: Block = host
    ? { ...host, id: a.id, items: ordered, rounds }
    : { id: a.id, part: 'workout', kind: 'circuit', items: ordered, rounds, restSec: Math.max(a.restSec, n.restSec), moveSec: DEFAULT_MOVE }
  return { session: { ...s, exercises }, layout: { blocks: [...l.blocks.slice(0, i), merged, ...l.blocks.slice(i + 2)] } }
}

/** Break a circuit back into one straight block per exercise. */
export function unlink(l: Layout, blockId: string, s: SessionLog): Layout {
  const i = l.blocks.findIndex((b) => b.id === blockId)
  const b = l.blocks[i]
  if (!b || b.kind !== 'circuit') return l
  const parts: Block[] = b.items.map((it, k) => ({ id: `${b.id}-${k}`, part: 'workout', kind: 'straight', restSec: it.type === 'lift' && s.exercises[it.ex] ? restSeconds(s.exercises[it.ex].exId) : DEFAULT_REST, moveSec: 0, items: [it] }))
  return { blocks: [...l.blocks.slice(0, i), ...parts, ...l.blocks.slice(i + 1)] }
}

/** Move a workout block up or down (button version of drag). */
export function moveBlock(l: Layout, blockId: string, dir: -1 | 1): Layout {
  const i = l.blocks.findIndex((b) => b.id === blockId)
  const j = i + dir
  const a = l.blocks[i], b = l.blocks[j]
  if (!a || !b || a.part !== 'workout' || b.part !== 'workout') return l
  const blocks = [...l.blocks]
  blocks[i] = b
  blocks[j] = a
  return { blocks }
}

export function setExtra(l: Layout, blockId: string, itemIdx: number, patch: Extra): Layout {
  return mapBlock(l, blockId, (b) => ({ ...b, items: b.items.map((it, k) => (k === itemIdx && it.type !== 'light' ? { ...it, extra: { ...it.extra, ...patch } } : it)) }))
}

/** Remove a warm-up or cool-down part (skip it for this day). Workout blocks are never dropped here. */
export function dropPart(l: Layout, part: 'warmup' | 'cooldown'): Layout {
  return { blocks: l.blocks.filter((b) => b.part !== part) }
}

// ---- fitting the workout to the time you have ----------------------------------------------
import type { PlannedExercise } from './program'
export const plannedSeconds = (p: PlannedExercise): number => {
  const n = p.sets.length
  return n * ASSUMED_SET_SECONDS + Math.max(0, n - 1) * restSeconds(p.exId) + restSeconds(p.exId)
}
/**
 * Drop smaller exercises first, then trim sets on small ones, then big ones (never below 2 sets),
 * so the big lifts survive. Keeps the original order.
 */
export function fitToMinutes(planned: PlannedExercise[], mins: number): PlannedExercise[] {
  const budget = mins * 60
  let list = planned.map((p) => ({ ...p, sets: [...p.sets] }))
  const total = () => list.reduce((n, p) => n + plannedSeconds(p), 0)
  const big = (p: PlannedExercise) => getExercise(p.exId).big
  while (total() > budget && list.length > 1) {
    const idx = [...list].map((p, i) => ({ p, i })).filter((x) => !big(x.p)).map((x) => x.i).pop()
    if (idx === undefined) break
    list = list.filter((_, i) => i !== idx)
  }
  for (const wantBig of [false, true]) {
    while (total() > budget) {
      const cand = list.filter((p) => big(p) === wantBig && p.sets.length > 2).sort((a, b) => b.sets.length - a.sets.length)[0]
      if (!cand) break
      cand.sets.pop()
    }
  }
  return list
}

// ---- day table helpers -----------------------------------------------------------------------
import { showWeight } from './units'
import type { Units } from './types'

/** Text inside a filled box of the day table, in the user's units. */
export const boxText = (reps: number, kg: number, units: Units): string => (kg ? `${reps}×${showWeight(kg, units)}` : `${reps}`)

/** How the day table behaves: edit before the workout, fill boxes during it, read-only after it. */
export const tableMode = (s: Pick<SessionLog, 'started' | 'finishedAt'> | undefined): 'draft' | 'live' | 'done' => (!s || s.started === false ? 'draft' : s.finishedAt ? 'done' : 'live')
