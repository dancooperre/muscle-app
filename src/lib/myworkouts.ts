import { getExercise } from '../data/exercises'
import type { Block, Extra, LayoutCtx } from './blocks'
import { isComplex } from './grid'
import { loadableFor, nearest, type Loadout } from './loading'
import { hasPart, lifts, newLift, sanitizeCustomPlan, tidyBlocks, toSession, uid, type DBlock, type DDay, type DItem, type DLift, type ToSessionCtx } from './plandraft'
import type { Target } from './progress'
import { freshEnds, mendLight, type Day } from './rotation'
import type { SessionLog } from './session'

/**
 * Workouts people put together, named and kept (Dan, December 25, 2026: "so they dont have to re create it every time").
 * The same shape as a day of their own plan, without a weekday. Weights are not frozen: they follow what they lift now.
 */
export interface SavedWorkout extends DDay {
  /** when it was last saved. 0 = being made, not saved yet. */
  at: number
  /** changes they did not save yet, kept so closing the app loses nothing */
  edit?: DDay
  /** we made up the name, for a day they typed in (ownday.ts). Gone once they name or change it here. */
  auto?: boolean
}
export const NAME_MAX = 40
const MAX_SAVED = 100
export const readyOnes = (l: SavedWorkout[]): SavedWorkout[] => l.filter((w) => w.at > 0 && w.blocks.length > 0)
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
export const nameTaken = (l: SavedWorkout[], name: string, except?: string): boolean => l.some((w) => w.id !== except && w.at > 0 && same(w.name, name))

/**
 * A prepared or finished workout as one to keep. `was` is the saved one it came from: its fixed weights, choices and own
 * warm-up stay. The app's own warm-up is left out, because it is made fresh each time. `easy`: a lighter day took sets
 * off, and that must not become the normal number.
 */
export function toSaved(s: SessionLog, blocks: Block[], o: { name: string; was?: DDay; easy?: boolean }): DDay {
  const easy = o.easy || s.deload || s.trimmed
  const old = new Map((o.was?.blocks ?? []).flatMap((b) => b.items.flatMap((it) => (it.type === 'lift' ? [[it.exId, { it, sets: b.rounds ?? it.sets }] as const] : []))))
  const setsOf = (ex: number) => {
    const e = s.exercises[ex], n = e.plan.filter((p) => p.kind !== 'ramp' && p.kind !== 'test').length - (e.more ?? 0)
    const sets = n > 0 ? n : 3 // only a test of their max: the normal number
    return easy ? Math.max(sets, old.get(e.exId)?.sets ?? 3) : sets
  }
  const out: DBlock[] = blocks.filter((b) => b.part === 'workout').map((b): DBlock => {
    const at = b.items.flatMap((it) => (it.type === 'lift' && s.exercises[it.ex] ? [it.ex] : [])), rounds = Math.max(1, ...at.map(setsOf))
    const items = b.items.flatMap((it): DItem[] => {
      if (it.type === 'light') return []
      if (it.type === 'move') { const x = it.extra ?? {}; return [{ type: 'move', id: uid('m'), name: it.name, seconds: it.seconds, ...(it.cues ? { cues: it.cues } : {}), ...(x.speed ? { speed: x.speed } : {}), ...(x.incline ? { incline: x.incline } : {}), ...(x.note ? { note: x.note } : {}) }] }
      const e = s.exercises[it.ex]
      if (!e) return []
      const { note, restSec, workSec, ...more } = (it.extra ?? {}) as Extra, before = old.get(e.exId)?.it
      return [newLift(e.exId, {
        sets: b.kind === 'circuit' ? rounds : setsOf(it.ex), repsMin: e.range[0], repsMax: e.range[1], weight: before?.weight ?? { kind: 'none' },
        ...(before?.alts ? { alts: before.alts } : {}), ...(note ? { note } : {}), ...(restSec !== undefined ? { restSec } : {}), ...(workSec ? { workSec } : {}), ...(Object.keys(more).length ? { more } : {}),
      })]
    })
    return { id: b.id, part: 'workout', kind: b.kind, items, ...(b.kind === 'circuit' ? { rounds, ...(isComplex(b, s) ? { complex: true } : {}) } : {}) }
  })
  const ends = (p: 'warmup' | 'cooldown') => o.was?.blocks.filter((b) => b.part === p) ?? []
  return tidyBlocks({ id: o.was?.id ?? uid('w'), name: o.name.trim().slice(0, NAME_MAX), blocks: [...ends('warmup'), ...out, ...ends('cooldown')] })
}

/** The app's warm-up and cool-down around it, except where they made their own. */
export function withEnds(d: Day, c: LayoutCtx, own?: DDay): Day {
  const fresh = freshEnds(d, c)
  if (!own || (!hasPart(own, 'warmup') && !hasPart(own, 'cooldown'))) return fresh
  const pick = (p: 'warmup' | 'cooldown') => (hasPart(own, p) ? d : fresh).layout.blocks.filter((b) => b.part === p)
  return { session: d.session, layout: mendLight(d.session, { blocks: [...pick('warmup'), ...d.layout.blocks.filter((b) => b.part === 'workout'), ...pick('cooldown')] }, true) }
}

/** The saved workout, ready for a day: the weights and reps they are at now, inside its own rep range. */
export function fromSaved(w: SavedWorkout, c: Omit<ToSessionCtx, 'refKg'>, l: LayoutCtx, date: string, no?: number): SessionLog {
  const progress = { ...c.progress }
  for (const it of lifts(w)) { const t = progress[it.exId]; if (t) progress[it.exId] = { kg: t.kg, reps: Math.min(it.repsMax, Math.max(it.repsMin, t.reps)) } }
  const { session, layout } = toSession(w, { ...c, progress, refKg: () => undefined }, date)
  // it acts like any workout they put together today: tests of a max and safer swaps stay possible
  const exercises = session.exercises.map((e) => { const x = { ...e }; delete x.source; delete x.home; return x })
  const r = withEnds({ session: { ...session, exercises }, layout }, l, w)
  return { ...r.session, layout: r.layout, pick: 'own', saved: { id: w.id, at: w.at }, ...(no && no > 1 ? { no } : {}) }
}

/** What someone would call the same workout: exercises, order, rotations, sets, reps and notes. Ids and weights do not count. */
const shape = (d: DDay) => JSON.stringify(d.blocks.map((b) => [b.part, b.kind, b.rounds, !!b.complex, b.items.map((it) => (it.type === 'move' ? [it.name, it.seconds, it.note] : [it.exId, b.rounds ?? it.sets, it.repsMin, it.repsMax, it.note, it.restSec, it.workSec, it.more]))]))
export const sameWorkout = (a: DDay, b: DDay): boolean => shape(a) === shape(b)

/** Open it for editing, with the weights they are at now instead of the ones from the day it was saved. */
export const editable = (w: SavedWorkout, progress: Record<string, Target>): DDay => ({
  id: w.id, name: w.name, blocks: w.blocks.map((b) => ({ ...b, items: b.items.map((it) => (it.type === 'lift' && it.weight.kind === 'fixed' && progress[it.exId] ? { ...it, weight: { kind: 'fixed' as const, kg: progress[it.exId].kg } } : it)) })),
})
/** Weights they typed while editing. Their number wins everywhere, as long as they can load it. */
export function typedWeights(before: DDay, after: DDay, loadout: Loadout): Record<string, Target> {
  const kgOf = (l: DLift | undefined) => (l?.weight.kind === 'fixed' ? l.weight.kg : undefined), old = new Map(lifts(before).map((l) => [l.exId, l]))
  return Object.fromEntries(lifts(after).flatMap((l) => {
    const kg = kgOf(l)
    if (kg === undefined || kg === kgOf(old.get(l.exId))) return []
    const list = loadableFor(getExercise(l.exId).equipment, loadout)
    return [[l.exId, { kg: list.length ? nearest(list, kg) : kg, reps: l.repsMin }]]
  }))
}

export function cleanSaved(raw: unknown, lib: (id: string) => boolean): SavedWorkout[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  return raw.slice(0, MAX_SAVED).flatMap((x): SavedWorkout[] => {
    if (typeof x !== 'object' || x === null) return []
    const day = (v: unknown): DDay | undefined => sanitizeCustomPlan({ days: [v] }, lib)?.days[0], edit = day(x.edit), main = day(x)
    const id = main?.id ?? edit?.id
    if (!id || seen.has(id)) return []
    seen.add(id)
    const at = main && Number.isFinite(x.at) && x.at > 0 ? x.at as number : main ? 1 : 0
    return [{ ...(main ?? { id, name: '', blocks: [] }), at, ...(x.auto === true ? { auto: true } : {}), ...(edit ? { edit: { ...edit, id } } : {}) }]
  })
}
