import { getExercise, isHold, type Exercise } from '../data/exercises'
import { groupsOfExercises, type Group } from './restdays'
import type { GearId } from '../data/gear'
import { makeOwnExercise, matchExercise, ownId, type Match } from './exmatch'
import { DEFAULT_MOVE, DEFAULT_REST, MAX_CIRCUIT, defaultLayout, type Block, type Extra, type Item, type Layout } from './blocks'
import { loadableFor, nearest, type Loadout } from './loading'
import type { ParsedItem, ParsedPlan, Part, WeightSpec } from './planparse'
import { rangeFor, type PlannedExercise, type PlannedSet } from './program'
import { restSeconds, startSession, type SessionLog } from './session'
import type { Target } from './progress'
import type { Equipment } from './types'

/**
 * A plan the person built or imported. It is saved as a list of days, each a list of
 * blocks (warm-up, workout, cool-down; straight sets, circuit or timed), the same shape
 * gym mode already runs. Every edit here is a plain function, so every drag has a button.
 */

export interface DLift {
  type: 'lift'
  id: string
  exId: string
  sets: number
  repsMin: number
  repsMax: number
  weight: WeightSpec
  /** other exercises this one can be swapped for in one tap ("A or B") */
  alts?: string[]
  note?: string
  roundReps?: (number | undefined)[]
  restSec?: number
  /** seconds of work per set, for holds and carries */
  workSec?: number
  /** as many clean reps as they can */
  amrap?: boolean
  /** "Up to 85 lbs": never start above this (kg) */
  maxKg?: number
  /** the other columns of the table */
  more?: Pick<Extra, 'moveSec' | 'speed' | 'incline' | 'tempo' | 'effort'>
}
export interface DMove { type: 'move'; id: string; name: string; seconds: number; speed?: string; incline?: string; note?: string; cues?: string[] }
export type DItem = DLift | DMove
export interface DBlock { id: string; part: Part; kind: 'straight' | 'circuit' | 'timed'; rounds?: number; /** kettlebell complex: one bell, no pause between moves */ complex?: boolean; items: DItem[] }
export interface DDay { id: string; name: string; /** 0 = Monday */ weekday?: number; blocks: DBlock[] }
export interface CustomPlan { v: 1; days: DDay[] }

export const MAX_SETS = 20
export const MAX_ROUNDS = 20
let seq = 0
export const uid = (p: string): string => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`

// ---- building by hand --------------------------------------------------------------------------
export const emptyDay = (name = 'My workout', weekday?: number): DDay => ({ id: uid('d'), name, weekday, blocks: [] })

export const lifts = (d: DDay): DLift[] => d.blocks.flatMap((b) => b.items.filter((i): i is DLift => i.type === 'lift'))
export const findItem = (d: DDay, id: string): { b: number; k: number } | undefined => {
  for (let b = 0; b < d.blocks.length; b++) { const k = d.blocks[b].items.findIndex((i) => i.id === id); if (k >= 0) return { b, k } }
  return undefined
}
export const tidyBlocks = (d: DDay): DDay => ({ ...d, blocks: d.blocks.filter((b) => b.items.length > 0).map((b) => (b.kind === 'circuit' && b.items.length === 1 ? { ...b, kind: 'straight' as const, rounds: undefined, complex: undefined } : b)) })

export function newLift(exId: string, over: Partial<DLift> = {}): DLift {
  const e = getExercise(exId)
  const [lo, hi] = rangeFor(e)
  // a hold is timed: its "reps" are seconds
  return { type: 'lift', id: uid('i'), exId, sets: 3, repsMin: lo, repsMax: hi, weight: { kind: 'none' }, ...(isHold(e) ? { workSec: hi } : {}), ...over }
}

/** Add an exercise from the library at the end of the workout part. */
export function addExercise(day: DDay, exId: string): DDay {
  if (lifts(day).length >= 40) return day
  const it = newLift(exId)
  return { ...day, blocks: insertInPart(day.blocks, { id: uid('b'), part: 'workout', kind: 'straight', items: [it] }) }
}
/** Add a timed block (cardio, a stretch, a plank hold) to any part. */
export function addTimed(day: DDay, part: Part, name: string, seconds: number): DDay {
  const move: DMove = { type: 'move', id: uid('m'), name: name.trim().slice(0, 60) || 'Timed move', seconds: clampInt(seconds, 5, 7200, 60) }
  return { ...day, blocks: insertInPart(day.blocks, { id: uid('b'), part, kind: 'timed', items: [move] }) }
}
const ORDER: Record<Part, number> = { warmup: 0, workout: 1, cooldown: 2 }
export function insertInPart(blocks: DBlock[], b: DBlock): DBlock[] {
  const at = blocks.findIndex((x) => ORDER[x.part] > ORDER[b.part])
  const out = [...blocks]
  out.splice(at === -1 ? out.length : at, 0, b)
  return out
}
const clampInt = (n: number, lo: number, hi: number, d: number) => (Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : d)

export function removeItem(day: DDay, id: string): DDay {
  return tidyBlocks({ ...day, blocks: day.blocks.map((b) => ({ ...b, items: b.items.filter((i) => i.id !== id) })) })
}

/** Move a whole block up or down inside its own part (the button version of dragging). */
export function moveBlock(day: DDay, blockId: string, dir: -1 | 1): DDay {
  const i = day.blocks.findIndex((b) => b.id === blockId)
  const j = i + dir
  if (i < 0 || j < 0 || j >= day.blocks.length || day.blocks[i].part !== day.blocks[j].part) return day
  const blocks = [...day.blocks]
  ;[blocks[i], blocks[j]] = [blocks[j], blocks[i]]
  return { ...day, blocks }
}
/** Move an exercise inside its circuit. */
export function moveWithin(day: DDay, itemId: string, dir: -1 | 1): DDay {
  const at = findItem(day, itemId)
  if (!at) return day
  const b = day.blocks[at.b]
  const j = at.k + dir
  if (b.kind !== 'circuit' || j < 0 || j >= b.items.length) return day
  const items = [...b.items]
  ;[items[at.k], items[j]] = [items[j], items[at.k]]
  return { ...day, blocks: day.blocks.map((x, n) => (n === at.b ? { ...x, items } : x)) }
}
/** Move one block to sit where another is (drag and drop to reorder). */
export function moveBlockTo(day: DDay, blockId: string, beforeBlockId: string): DDay {
  const from = day.blocks.findIndex((b) => b.id === blockId), to = day.blocks.findIndex((b) => b.id === beforeBlockId)
  if (from < 0 || to < 0 || from === to || day.blocks[from].part !== day.blocks[to].part) return day
  const blocks = [...day.blocks]
  const [b] = blocks.splice(from, 1)
  blocks.splice(blocks.findIndex((x) => x.id === beforeBlockId), 0, b)
  return { ...day, blocks }
}

/**
 * Drop one exercise onto another to make a circuit. `dragId` joins the block that holds `ontoId`.
 * A superset is a circuit of two. The circuit keeps the target's rounds.
 */
export function makeCircuit(day: DDay, dragId: string, ontoId: string): DDay {
  if (dragId === ontoId) return day
  const a = findItem(day, dragId), t = findItem(day, ontoId)
  if (!a || !t) return day
  const drag = day.blocks[a.b].items[a.k], onto = day.blocks[t.b]
  if (drag.type !== 'lift' || onto.part !== 'workout' || day.blocks[a.b].part !== 'workout' || onto.items.some((i) => i.type !== 'lift')) return day
  if (a.b === t.b && onto.kind === 'circuit') return day
  if (onto.kind === 'circuit' && onto.items.length >= MAX_CIRCUIT) return day
  const targetItem = onto.items[t.k] as DLift
  const rounds = onto.kind === 'circuit' ? onto.rounds ?? 3 : clampInt(targetItem.sets, 1, MAX_ROUNDS, 3)
  // take the dragged item out, then put it right after the target
  const without = day.blocks.map((b, n) => (n === a.b ? { ...b, items: b.items.filter((i) => i.id !== dragId) } : b))
  const target = without.find((b) => b.id === onto.id)!
  const at = target.items.findIndex((i) => i.id === ontoId)
  const items = [...target.items]
  items.splice(at + 1, 0, { ...(drag as DLift) })
  const merged: DBlock = { ...target, kind: 'circuit', rounds, items: items.length > MAX_CIRCUIT ? items.slice(0, MAX_CIRCUIT) : items }
  return tidyBlocks({ ...day, blocks: without.map((b) => (b.id === target.id ? merged : b)) })
}
/** Button version: join an exercise to the one just above it (or the one below, when it is first). */
export function addToCircuit(day: DDay, itemId: string, withNext = false): DDay {
  const order = day.blocks.filter((b) => b.part === 'workout').flatMap((b) => b.items.filter((i) => i.type === 'lift').map((i) => ({ id: i.id, block: b.id })))
  const i = order.findIndex((x) => x.id === itemId)
  if (i < 0) return day
  if (withNext) { const n = order[i + 1]; return n ? makeCircuit(day, n.id, itemId) : day }
  const p = order[i - 1]
  return p ? makeCircuit(day, itemId, p.id) : day
}
/** Take an exercise out of its circuit as its own straight block, right after it. */
export function splitOut(day: DDay, itemId: string): DDay {
  const at = findItem(day, itemId)
  if (!at) return day
  const b = day.blocks[at.b]
  if (b.kind !== 'circuit') return day
  const item = b.items[at.k] as DLift
  const kept = b.items.filter((i) => i.id !== itemId)
  const blocks = [...day.blocks]
  blocks.splice(at.b, 1, { ...b, items: kept }, { id: uid('b'), part: 'workout', kind: 'straight', items: [{ ...item, sets: clampInt(b.rounds ?? item.sets, 1, MAX_SETS, 3) }] })
  return tidyBlocks({ ...day, blocks })
}
export function splitCircuit(day: DDay, blockId: string): DDay {
  const i = day.blocks.findIndex((b) => b.id === blockId)
  const b = day.blocks[i]
  if (!b || b.kind !== 'circuit') return day
  const parts: DBlock[] = b.items.map((it) => ({ id: uid('b'), part: b.part, kind: 'straight', items: [it.type === 'lift' ? { ...it, sets: clampInt(b.rounds ?? it.sets, 1, MAX_SETS, 3) } : it] }))
  const blocks = [...day.blocks]
  blocks.splice(i, 1, ...parts)
  return { ...day, blocks }
}

export function patchLift(day: DDay, itemId: string, patch: Partial<DLift>): DDay {
  return { ...day, blocks: day.blocks.map((b) => ({ ...b, items: b.items.map((i) => (i.id === itemId && i.type === 'lift' ? cleanLift({ ...i, ...patch }) : i)) })) }
}
export function patchMove(day: DDay, itemId: string, patch: Partial<DMove>): DDay {
  return { ...day, blocks: day.blocks.map((b) => ({ ...b, items: b.items.map((i) => (i.id === itemId && i.type === 'move' ? { ...i, ...patch, seconds: clampInt(patch.seconds ?? i.seconds, 5, 7200, i.seconds) } : i)) })) }
}
export function setRounds(day: DDay, blockId: string, rounds: number): DDay {
  return { ...day, blocks: day.blocks.map((b) => (b.id === blockId && b.kind === 'circuit' ? { ...b, rounds: clampInt(rounds, 1, MAX_ROUNDS, b.rounds ?? 3) } : b)) }
}
export function swapForLibrary(day: DDay, itemId: string, exId: string): DDay { return patchLift(day, itemId, { exId }) }

function cleanLift(l: DLift): DLift {
  const lo = clampInt(l.repsMin, 1, 200, 8)
  const hi = clampInt(l.repsMax, lo, 200, lo)
  return { ...l, sets: clampInt(l.sets, 1, MAX_SETS, 3), repsMin: lo, repsMax: hi, ...(l.note ? { note: String(l.note).slice(0, 400) } : {}) }
}

export const hasPart = (d: DDay, part: Part) => d.blocks.some((b) => b.part === part)
export const exerciseCount = (d: DDay) => lifts(d).length

/** Warm-up or cool-down for a day that has none, built the same way as the automatic plans. */
export function addPart(day: DDay, part: 'warmup' | 'cooldown', gear: readonly GearId[], mins = part === 'warmup' ? 8 : 5): DDay {
  if (hasPart(day, part)) return day
  const { session } = toSession(day, { loadout: { units: 'metric', platesKg: [], dumbbellsKg: [] }, progress: {}, deload: false, startKg: () => 0, refKg: () => undefined }, '2000-01-03')
  const def = defaultLayout(session, { gear, warmupMins: part === 'warmup' ? mins : 0, cooldownMins: part === 'cooldown' ? mins : 0 })
  const fresh = def.blocks.filter((b) => b.part === part && b.kind === 'timed')
  const added: DBlock[] = fresh.map((b) => ({
    id: uid('b'), part, kind: 'timed',
    items: b.items.filter((i): i is Extract<Item, { type: 'move' }> => i.type === 'move').map((m) => ({ type: 'move' as const, id: uid('m'), name: m.name, seconds: m.seconds, cues: m.cues })),
  }))
  if (!added.length) return day
  return { ...day, blocks: part === 'warmup' ? [...added, ...day.blocks] : [...day.blocks, ...added] }
}

// ---- from a parsed plan ------------------------------------------------------------------------
export interface MItem { item: ParsedItem; matches: Match[] }
export interface MDay { name: string; weekday?: number; items: MItem[]; warnings: string[]; skipped?: boolean }
/** Things the person left out on the review screen: a whole day (`d2`) or one row (`2.5`). */
export type Left = Record<string, boolean>
export const defaultLeft = (days: MDay[]): Left => Object.fromEntries(days.flatMap((d, i) => (d.skipped ? [[`d${i}`, true]] : [])))
const isLeft = (left: Left, di: number, ri?: number) => !!left[`d${di}`] || (ri !== undefined && !!left[`${di}.${ri}`])
export interface Question { key: string; day: number; row: number; name: string; id: string; others: string[]; score: number }
export type Answers = Record<string, string> // questionKey(name) -> 'own' or an exercise id
export type Picks = Record<string, number> // `${day}.${row}` -> which "A or B" name leads

const isMove = (it: ParsedItem) => it.part !== 'workout' || (it.sets === undefined && it.repsMin === undefined && !it.rounds && !it.amrap && (it.seconds !== undefined || !!it.speed || !!it.incline))

/** Match every name in a parsed plan against the library. Nothing is chosen yet. */
export function matchPlan(parsed: ParsedPlan, owned: Equipment[] = []): MDay[] {
  return parsed.days.map((d) => ({
    name: d.name, weekday: d.weekday, warnings: d.warnings, skipped: d.skipped,
    items: d.items.map((item) => ({ item, matches: isMove(item) ? item.names.map((): Match => ({ kind: 'none' })) : item.names.map((n) => matchExercise(n, owned)) })),
  }))
}
/** Names that are only a close match: each needs an answer before saving. The same name on two days is asked once. */
export function questions(days: MDay[], left: Left = defaultLeft(days)): Question[] {
  const out: Question[] = []
  const seen = new Set<string>()
  days.forEach((d, di) => d.items.forEach((m, ri) => m.matches.forEach((mt, ni) => {
    if (isLeft(left, di, ri)) return
    if (mt.kind !== 'close' || seen.has(ownId(m.item.names[ni]))) return
    seen.add(ownId(m.item.names[ni]))
    out.push({ key: questionKey(m.item.names[ni]), day: di, row: ri, name: m.item.names[ni], id: mt.id, others: mt.others, score: mt.score })
  })))
  return out
}
/** One answer covers every row with this name. */
export const questionKey = (name: string) => ownId(name)
export const unanswered = (days: MDay[], answers: Answers, left: Left = defaultLeft(days)): Question[] => questions(days, left).filter((q) => !answers[q.key])

export interface Finished { plan: CustomPlan; own: Exercise[]; warnings: string[] }

function resolve(name: string, m: Match, answer: string | undefined, own: Map<string, Exercise>): string {
  if (m.kind === 'exact') return m.id
  if (m.kind === 'close' && answer && answer !== 'own') { try { getExercise(answer); return answer } catch { /* fall through to own */ } }
  const ex = makeOwnExercise(name)
  own.set(ex.id, ex)
  return ex.id
}

/** Turn what was understood (and the person's answers) into a plan. Call only after they approve. */
export function finalizePlan(days: MDay[], answers: Answers = {}, picks: Picks = {}, daysPerWeek = 4, left: Left = defaultLeft(days)): Finished {
  const own = new Map<string, Exercise>()
  const warnings: string[] = []
  const out: DDay[] = []
  days.forEach((md, di) => {
    if (isLeft(left, di)) return
    const day: DDay = { id: uid('d'), name: md.name.slice(0, 60), weekday: md.weekday, blocks: [] }
    let circuit: DBlock | undefined
    let timed: DBlock | undefined
    md.items.forEach((m, ri) => {
      if (isLeft(left, di, ri)) return
      const it = m.item
      const note = [...(it.amrap ? ['As many clean reps as you can'] : []), ...it.notes].join(' · ').slice(0, 400) || undefined
      if (isMove(it)) {
        circuit = undefined
        const mv: DMove = { type: 'move', id: uid('m'), name: it.names[0].slice(0, 60), seconds: clampInt(it.seconds ?? (it.setSeconds ? it.setSeconds * (it.sets ?? 1) : it.speed || it.incline ? 600 : 30), 5, 7200, 30), ...(it.speed ? { speed: it.speed } : {}), ...(it.incline ? { incline: it.incline } : {}), ...(note ? { note } : {}) }
        if (timed && timed.part === it.part) timed.items.push(mv)
        else { timed = { id: uid('b'), part: it.part, kind: 'timed', items: [mv] }; day.blocks.push(timed) }
        return
      }
      timed = undefined
      const lead = Math.min(Math.max(0, picks[`${di}.${ri}`] ?? 0), it.names.length - 1)
      const order = [lead, ...it.names.map((_, n) => n).filter((n) => n !== lead)]
      const ids = order.map((n) => resolve(it.names[n], m.matches[n], answers[questionKey(it.names[n])], own))
      const e = getExerciseSafe(ids[0], own)
      const [lo, hi] = rangeFor(e)
      if (it.sets === undefined && it.repsMin === undefined && !it.rounds) warnings.push(`${md.name}: "${it.names[0]}" had no sets or reps, so it uses 3 × ${lo}–${hi}.`)
      const rounds = it.rounds
      const lift: DLift = newLift(ids[0], {
        sets: rounds ?? clampInt(it.sets ?? 3, 1, MAX_SETS, 3),
        repsMin: it.repsMin ?? lo, repsMax: it.repsMax ?? it.repsMin ?? hi,
        weight: it.weight,
        ...(it.maxKg ? { maxKg: it.maxKg } : {}),
        ...(it.amrap ? { amrap: true } : {}),
        ...(ids.length > 1 ? { alts: [...new Set(ids.slice(1).filter((x) => x !== ids[0]))] } : {}),
        ...(note ? { note } : {}),
        ...(it.roundReps ? { roundReps: it.roundReps } : {}),
        ...(it.restSec !== undefined ? { restSec: clampInt(it.restSec, 0, 900, 90) } : {}),
        ...(it.setSeconds !== undefined ? { workSec: clampInt(it.setSeconds, 5, 3600, 40) } : isHold(e) ? { workSec: clampInt(it.repsMax ?? it.repsMin ?? hi, 5, 3600, 30) } : {}),
      })
      if (it.weight.kind === 'relative' && it.weight.refDay < 0) warnings.push(`${md.name}: could not tell which day "${it.raw}" refers to.`)
      if (rounds) {
        if (circuit && circuit.rounds === rounds && circuit.items.length < MAX_CIRCUIT) circuit.items.push(lift)
        else { circuit = { id: uid('b'), part: 'workout', kind: 'circuit', rounds, items: [lift] }; day.blocks.push(circuit) }
      } else {
        circuit = undefined
        day.blocks.push({ id: uid('b'), part: 'workout', kind: 'straight', items: [lift] })
      }
    })
    out.push(tidyBlocks(day))
    md.warnings.forEach((w) => warnings.push(w))
  })
  const days2 = assignWeekdays(out.filter((d) => d.blocks.length), daysPerWeek)
  return { plan: { v: 1, days: days2 }, own: [...own.values()], warnings }
}
function getExerciseSafe(id: string, own: Map<string, Exercise>): Exercise { return own.get(id) ?? getExercise(id) }

/** Give every day a weekday: the ones named keep theirs, the rest fill the person's usual training days. */
export function assignWeekdays(days: DDay[], daysPerWeek: number): DDay[] {
  const used = new Set<number>()
  const out = days.map((d) => ({ ...d }))
  for (const d of out) {
    if (d.weekday === undefined) continue
    let w = d.weekday
    for (let n = 0; n < 7 && used.has(w); n++) w = (w + 1) % 7
    d.weekday = w
    used.add(w)
  }
  const usual = usualDays(daysPerWeek)
  for (const d of out) {
    if (d.weekday !== undefined) continue
    const w = usual.find((x) => !used.has(x)) ?? [0, 1, 2, 3, 4, 5, 6].find((x) => !used.has(x))
    d.weekday = w
    if (w !== undefined) used.add(w)
  }
  return out.slice(0, 7).sort((a, b) => (a.weekday ?? 0) - (b.weekday ?? 0))
}
const usualDays = (n: number): number[] => ({ 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 3, 4, 5], 6: [0, 1, 2, 3, 4, 5] } as Record<number, number[]>)[Math.min(6, Math.max(2, Math.round(n || 4)))] ?? [0, 1, 3, 4]

// ---- to a workout the app can run --------------------------------------------------------------
export interface ToSessionCtx {
  loadout: Loadout
  progress: Record<string, Target>
  deload: boolean
  /** a sensible first weight for an exercise with none in the plan */
  startKg: (exId: string) => number
  /** the weight logged for an exercise on another day this week (0 = Monday), if any */
  refKg: (refDay: number, exId: string, name: string) => number | undefined
  /** has the person already been asked about this piece of equipment? */
  asked?: (eq: 'kettlebells' | 'dumbbells', kg: number) => boolean
}

const FREE: Equipment[] = ['bodyweight', 'pullup', 'bands']

/** What this lift starts at, and whether the weight has to be asked at the first set. */
export interface LiftStart { kg: number; ask?: number; /** a lighter day: worked out from another day */ lighter?: boolean; /** the plan's weight is for equipment they have not ticked */ need?: { kg: number; eq: 'kettlebells' | 'dumbbells' } }
export function liftWeight(l: DLift, ctx: ToSessionCtx): LiftStart {
  const e = getExercise(l.exId)
  const list = loadableFor(e.equipment, ctx.loadout)
  const cap = (kg: number) => (l.maxKg && kg > l.maxKg ? Math.max(0, ...list.filter((x) => x <= l.maxKg!), 0) : kg)
  const snap = (kg: number) => (list.length ? cap(nearest(list, kg)) : 0)
  const w = l.weight
  if (w.kind === 'fixed') {
    // equipment not ticked in the quiz: keep the plan's own weight and ask once whether they have it
    if (!list.length && (e.equipment === 'kettlebells' || e.equipment === 'dumbbells') && w.kg > 0) return { kg: w.kg, need: { kg: w.kg, eq: e.equipment } }
    if (!list.length && w.kg > 0 && !FREE.includes(e.equipment)) return { kg: w.kg }
    return { kg: snap(w.kg) }
  }
  if (w.kind === 'ask') return { kg: FREE.includes(e.equipment) ? 0 : snap(ctx.startKg(l.exId)), ask: w.reps }
  if (w.kind === 'relative') {
    const ref = ctx.refKg(w.refDay, l.exId, e.name)
    if (ref !== undefined && ref > 0) {
      const mid = (w.lo + w.hi) / 2 / 100
      return { kg: snap(ref * (w.dir === 'lighter' ? 1 - mid : 1 + mid)), lighter: true }
    }
    return { kg: FREE.includes(e.equipment) ? 0 : snap(ctx.startKg(l.exId)), ask: 10, lighter: true }
  }
  return { kg: FREE.includes(e.equipment) ? 0 : snap(ctx.startKg(l.exId)) }
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'move'

/** The planned exercises and the layout (blocks) for one day. Layout items point at exercises by position. */
/** A kettlebell complex uses one bell, so the lightest weight in it counts, and it never changes a saved weight. */
function sameBell(planned: PlannedExercise[], items: Item[]) {
  const at = items.flatMap((it) => (it.type === 'lift' ? [it.ex] : [])), kg = Math.min(...at.map((i) => planned[i].target.kg))
  for (const i of at) planned[i] = { ...planned[i], target: { reps: planned[i].range[0], kg }, sets: planned[i].sets.map((x) => ({ ...x, reps: planned[i].range[0], kg })), lighter: true, ask: undefined }
}
export function toSession(day: DDay, ctx: ToSessionCtx, date: string): { session: SessionLog; planned: PlannedExercise[]; layout: Layout } {
  const planned: PlannedExercise[] = []
  const blocks: Block[] = []
  for (const b of day.blocks) {
    const items: Item[] = []
    for (const it of b.items) {
      if (it.type === 'move') {
        const extra: Extra = { ...(it.speed ? { speed: it.speed } : {}), ...(it.incline ? { incline: it.incline } : {}), ...(it.note ? { note: it.note } : {}) }
        items.push({ type: 'move', id: `${slug(it.name)}-${items.length}`, name: it.name, seconds: it.seconds, ...(it.cues ? { cues: it.cues } : {}), ...(Object.keys(extra).length ? { extra } : {}) })
        continue
      }
      const e = getExercise(it.exId)
      const range: [number, number] = [it.repsMin, Math.max(it.repsMin, it.repsMax)]
      const w = liftWeight(it, ctx)
      // a lighter day always uses its own weight, and never changes the saved target for the heavy day
      const needOpen = !!w.need && !ctx.asked?.(w.need.eq, w.need.kg)
      const saved = w.lighter || needOpen ? undefined : ctx.progress[it.exId]
      const kg = saved ? saved.kg : w.kg
      let n = b.kind === 'circuit' ? b.rounds ?? it.sets : it.sets
      if (ctx.deload) n = Math.min(n, 2)
      const sets: PlannedSet[] = Array.from({ length: n }, (_, i) => ({ reps: it.roundReps?.[i] ?? saved?.reps ?? it.repsMin, kg, kind: 'work' as const }))
      const target: Target = saved ?? { kg, reps: it.repsMin }
      planned.push({
        exId: it.exId, range, sets, target, first: !saved && !w.lighter, source: 'plan',
        ...(!saved && w.ask ? { ask: { reps: w.ask } } : {}), ...(it.alts?.length ? { alts: it.alts } : {}),
        ...(w.lighter ? { lighter: true } : {}), ...(needOpen && w.need ? { need: w.need } : {}),
      })
      const extra: Extra = { ...it.more, ...(it.restSec !== undefined ? { restSec: it.restSec } : {}), ...(it.workSec ? { workSec: it.workSec } : {}), ...(it.note ? { note: it.note } : {}) }
      items.push({ type: 'lift', ex: planned.length - 1, ...(Object.keys(extra).length ? { extra } : {}) })
      void e
    }
    if (!items.length) continue
    const first = b.items[0]
    blocks.push({
      id: b.id, part: b.part, kind: b.kind, items,
      ...(b.kind === 'circuit' ? { rounds: b.rounds ?? 3 } : {}),
      restSec: b.kind === 'timed' ? 0 : b.kind === 'circuit' ? DEFAULT_REST : first.type === 'lift' ? restSeconds(first.exId) : DEFAULT_REST,
      moveSec: b.kind === 'circuit' && !b.complex ? DEFAULT_MOVE : 0,
    })
    if (b.complex) sameBell(planned, items)
  }
  const session: SessionLog = { ...startSession(date, day.name, planned, ctx.deload, 0), layout: { blocks }, started: false }
  return { session, planned, layout: { blocks } }
}

// ---- schedule ----------------------------------------------------------------------------------
export interface CustomDay { day: number; id: string; name: string; groups?: Group[] }
/** Which weekday each custom day falls on, no two on the same weekday. */
export function customSchedule(plan: CustomPlan | undefined): CustomDay[] {
  if (!plan?.days.length) return []
  return plan.days.filter((d) => d.blocks.length > 0 && d.weekday !== undefined && d.weekday >= 0 && d.weekday < 7).map((d) => ({ day: d.weekday as number, id: d.id, name: d.name, groups: groupsOfExercises(lifts(d).map((l) => l.exId)) }))
}
/** Several of the person's days on one: the big lifts of each (or its first two when none is marked as big), smaller ones dropped. */
export function mergeDays(days: DDay[]): DDay {
  const seen = new Set<string>()
  const blocks: DBlock[] = []
  for (const d of days) {
    const all = lifts(d)
    const big = all.filter((l) => getExercise(l.exId).big)
    for (const l of (big.length ? big : all.slice(0, 2))) {
      if (seen.has(l.exId)) continue
      seen.add(l.exId)
      const from = d.blocks.find((b) => b.items.includes(l))
      blocks.push({ id: `${d.id}-${l.id}`.slice(-40), part: 'workout', kind: 'straight', items: [from?.kind === 'circuit' ? { ...l, sets: from.rounds ?? l.sets } : l] })
    }
  }
  const warm = days[0]?.blocks.filter((b) => b.part === 'warmup') ?? [], cool = days[days.length - 1]?.blocks.filter((b) => b.part === 'cooldown') ?? []
  return { id: days.map((d) => d.id).join('+'), name: days.map((d) => d.name).join(' + ').slice(0, 60), blocks: [...warm, ...blocks, ...cool] }
}
export const customDayFor = (plan: CustomPlan | undefined, id: string | undefined): DDay | undefined => (id ? plan?.days.find((d) => d.id === id) : undefined)

/** The key under which "do you have this?" is remembered. */
export const gearKey = (eq: 'kettlebells' | 'dumbbells', kg: number): string => `${eq}:${Math.round(kg * 10) / 10}`

/** Total of a day's exercises, for the summary line. */
export const summary = (d: DDay) => ({ exercises: exerciseCount(d), sets: lifts(d).reduce((n, l) => n + l.sets, 0), timed: d.blocks.filter((b) => b.part === 'workout').reduce((n, b) => n + b.items.filter((i) => i.type === 'move').length, 0) })

// ---- cleaning saved data -----------------------------------------------------------------------
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const str = (x: unknown, max = 120): string | undefined => (typeof x === 'string' ? x.slice(0, max) : undefined)
const fin = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)

function cleanWeight(w: unknown): WeightSpec {
  if (!isObj(w)) return { kind: 'none' }
  if (w.kind === 'fixed' && fin(w.kg) && w.kg >= 0 && w.kg <= 1000) return { kind: 'fixed', kg: w.kg, ...(w.perHand ? { perHand: true } : {}) }
  if (w.kind === 'ask' && fin(w.reps)) return { kind: 'ask', reps: clampInt(w.reps, 1, 30, 10) }
  if (w.kind === 'relative' && fin(w.refDay) && fin(w.lo) && fin(w.hi) && (w.dir === 'lighter' || w.dir === 'heavier')) return { kind: 'relative', refDay: clampInt(w.refDay, 0, 6, 0), lo: Math.min(95, Math.max(0, w.lo)), hi: Math.min(95, Math.max(0, w.hi)), dir: w.dir }
  return { kind: 'none' }
}
function cleanMore(x: unknown): DLift['more'] {
  if (!isObj(x)) return undefined
  const text = Object.fromEntries((['speed', 'incline', 'tempo', 'effort'] as const).flatMap((k) => { const v = str(x[k], 40); return v ? [[k, v]] : [] }))
  const out = { ...text, ...(fin(x.moveSec) ? { moveSec: clampInt(x.moveSec, 0, 900, 20) } : {}) }
  return Object.keys(out).length ? out : undefined
}
function cleanItem(x: unknown, lib: (id: string) => boolean): DItem | undefined {
  if (!isObj(x) || typeof x.id !== 'string') return undefined
  if (x.type === 'move') {
    const name = str(x.name, 60)
    if (!name || !fin(x.seconds)) return undefined
    return { type: 'move', id: x.id.slice(0, 40), name, seconds: clampInt(x.seconds, 5, 7200, 60), ...(str(x.speed, 40) ? { speed: str(x.speed, 40) } : {}), ...(str(x.incline, 40) ? { incline: str(x.incline, 40) } : {}), ...(str(x.note, 400) ? { note: str(x.note, 400) } : {}), ...(Array.isArray(x.cues) ? { cues: x.cues.filter((c): c is string => typeof c === 'string').slice(0, 3).map((c) => c.slice(0, 100)) } : {}) }
  }
  if (x.type === 'lift') {
    if (typeof x.exId !== 'string' || !lib(x.exId) || !fin(x.sets) || !fin(x.repsMin) || !fin(x.repsMax)) return undefined
    const alts = Array.isArray(x.alts) ? x.alts.filter((a): a is string => typeof a === 'string' && lib(a)).slice(0, 3) : undefined
    return cleanLift({
      type: 'lift', id: x.id.slice(0, 40), exId: x.exId, sets: x.sets, repsMin: x.repsMin, repsMax: x.repsMax, weight: cleanWeight(x.weight),
      ...(alts?.length ? { alts } : {}), ...(str(x.note, 400) ? { note: str(x.note, 400) } : {}),
      ...(Array.isArray(x.roundReps) ? { roundReps: x.roundReps.slice(0, MAX_ROUNDS).map((n) => (fin(n) ? clampInt(n, 1, 500, 8) : undefined)) } : {}),
      ...(fin(x.restSec) ? { restSec: clampInt(x.restSec, 0, 900, 90) } : {}), ...(fin(x.workSec) ? { workSec: clampInt(x.workSec, 5, 3600, 40) } : {}), ...(x.amrap === true ? { amrap: true } : {}), ...(fin(x.maxKg) && x.maxKg > 0 && x.maxKg < 1000 ? { maxKg: x.maxKg } : {}), ...(cleanMore(x.more) ? { more: cleanMore(x.more) } : {}),
    })
  }
  return undefined
}
/** Saved plans come from a phone that may have been damaged or edited: keep only what is safe to run. */
export function sanitizeCustomPlan(raw: unknown, lib: (id: string) => boolean = (id) => { try { getExercise(id); return true } catch { return false } }): CustomPlan | undefined {
  if (!isObj(raw) || !Array.isArray(raw.days)) return undefined
  const days: DDay[] = []
  for (const d of raw.days.slice(0, 7)) {
    if (!isObj(d) || typeof d.id !== 'string' || !Array.isArray(d.blocks)) continue
    const blocks: DBlock[] = []
    for (const b of d.blocks.slice(0, 80)) {
      if (!isObj(b) || typeof b.id !== 'string' || !Array.isArray(b.items)) continue
      const part: Part = b.part === 'warmup' || b.part === 'cooldown' ? b.part : 'workout'
      const kind = b.kind === 'circuit' || b.kind === 'timed' ? b.kind : 'straight'
      let items = b.items.slice(0, MAX_CIRCUIT * 4).map((i) => cleanItem(i, lib)).filter((i): i is DItem => !!i)
      if (part !== 'workout') items = items.filter((i) => i.type === 'move')
      if (kind === 'timed') items = items.filter((i) => i.type === 'move')
      if (kind === 'circuit') items = items.slice(0, MAX_CIRCUIT)
      if (!items.length) continue
      blocks.push({ id: b.id.slice(0, 40), part, kind: kind === 'circuit' && items.length < 2 ? 'straight' : kind, ...(kind === 'circuit' && items.length >= 2 ? { rounds: clampInt(Number(b.rounds), 1, MAX_ROUNDS, 3), ...(b.complex === true && items.every((i) => i.type === 'lift' && getExercise(i.exId).equipment === 'kettlebells') ? { complex: true } : {}) } : {}), items })
    }
    if (!blocks.length) continue
    days.push({ id: d.id.slice(0, 40), name: str(d.name, 60) || `Day ${days.length + 1}`, ...(fin(d.weekday) && d.weekday >= 0 && d.weekday <= 6 ? { weekday: Math.round(d.weekday) } : {}), blocks })
  }
  return days.length ? { v: 1, days } : undefined
}
export { ownId }
