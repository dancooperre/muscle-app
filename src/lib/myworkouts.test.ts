import { describe, expect, it } from 'vitest'
import { cleanSaved, editable, fromSaved, nameTaken, readyOnes, sameWorkout, toSaved, typedWeights, type SavedWorkout } from './myworkouts'
import { addTimed, emptyDay, lifts, patchLift, setRounds, type DDay } from './plandraft'
import { addToPlanRow, setComplex } from './grid'
import { changeSets, layoutOf, setExtra, type LayoutCtx } from './blocks'
import { tickOff } from './rotation'
import { hasExercise } from '../data/exercises'
import { makeBackup, parseBackup } from './backup'

const l: LayoutCtx = { gear: [], warmupMins: 8, cooldownMins: 5 }
const loadout = { units: 'metric' as const, platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [8, 10, 12, 14, 20], kettlebellsKg: [8, 16] }
const ctx = { loadout, progress: {}, deload: false, startKg: () => 20 }
const base = (): DDay => addToPlanRow(addToPlanRow(emptyDay('Push day'), undefined, ['bench-press', 'lat-pulldown', 'db-curl']), undefined, ['lateral-raise'])
const keep = (d: DDay, at = 5): SavedWorkout => ({ ...d, at })
const back = (s: ReturnType<typeof fromSaved>, was?: DDay, easy?: boolean) => toSaved(s, layoutOf(s, l).blocks, { name: 'Push day', was, easy })

describe('my workouts', () => {
  it('comes back the way it was saved: exercises, rotations, rounds and reps', () => {
    const d = setRounds(base(), base().blocks[0].id, 4), w = keep({ ...d, blocks: d.blocks.map((b) => (b.kind === 'circuit' ? { ...b, rounds: 4 } : b)) })
    const s = fromSaved(w, ctx, l, '2026-12-25')
    expect(s).toMatchObject({ pick: 'own', started: false, saved: { id: w.id, at: 5 } })
    expect(s.exercises.map((e) => e.plan.length)).toEqual([4, 4, 4, 3])
    expect(s.layout!.blocks.some((b) => b.part === 'warmup')).toBe(true)
    expect(sameWorkout(back(s, w), w)).toBe(true)
    expect(back(s, w).blocks.every((b) => b.part === 'workout')).toBe(true) // the app's own warm-up is made fresh each time
    expect(fromSaved(w, ctx, l, '2026-12-25', 2).no).toBe(2)
  })
  it('sees a change, and a change taken back', () => {
    const w = keep(base()), s = fromSaved(w, ctx, l, '2026-12-25'), lay = layoutOf(s, l), row = lay.blocks.find((b) => b.kind === 'circuit')!.id
    const more = changeSets(s, lay, row, 1), same = changeSets(more.session, more.layout, row, -1), off = tickOff(s, lay, 3)
    const now = (r: typeof more) => toSaved(r.session, r.layout.blocks, { name: 'x', was: w })
    expect(sameWorkout(now(more), w)).toBe(false); expect(sameWorkout(now(off), w)).toBe(false); expect(sameWorkout(now(same), w)).toBe(true)
  })
  it('uses the weight they lift now, inside its own reps', () => {
    const d = base(), w = keep(patchLift(d, lifts(d).find((x) => x.exId === 'db-curl')!.id, { repsMin: 12, repsMax: 15, weight: { kind: 'fixed', kg: 10 } }))
    const at = (progress: object) => fromSaved(w, { ...ctx, progress: progress as never }, l, '2026-12-25').exercises.find((e) => e.exId === 'db-curl')!.target
    expect(at({})).toEqual({ kg: 10, reps: 12 })
    expect(at({ 'db-curl': { kg: 14, reps: 8 } })).toEqual({ kg: 14, reps: 12 })
    const e = editable(w, { 'db-curl': { kg: 14, reps: 8 } }), id = lifts(e).find((x) => x.exId === 'db-curl')!.id
    expect(typedWeights(e, e, loadout)).toEqual({})
    expect(typedWeights(e, patchLift(e, id, { weight: { kind: 'fixed', kg: 19 } }), loadout)).toEqual({ 'db-curl': { kg: 20, reps: 12 } })
  })
  it('a lighter day never makes the saved workout shorter', () => {
    const w = keep(base()), s = fromSaved(w, { ...ctx, deload: true }, l, '2026-12-25')
    expect(s.exercises.every((e) => e.plan.length === 2)).toBe(true)
    expect(sameWorkout(back(s, w), w)).toBe(true)
    expect(lifts(back({ ...s, deload: false }, w, true)).map((x) => x.sets)).toEqual([3, 3, 3, 3])
  })
  it('leaves tests and added sets out of a finished workout', () => {
    const s = fromSaved(keep(base()), ctx, l, '2026-12-25'), i = s.exercises.findIndex((e) => e.exId === 'lateral-raise')
    const p = s.exercises[i].plan[0], plan = [{ ...p, kind: 'ramp' as const }, { ...p, kind: 'test' as const }, p, p, p, p]
    const done = { ...s, exercises: s.exercises.map((e, k) => (k === i ? { ...e, plan, more: 1 } : e)) }
    expect(lifts(back(done)).find((x) => x.exId === 'lateral-raise')!.sets).toBe(3)
  })
  it('keeps notes, times, timed moves, a complex and their own warm-up', () => {
    const kb = addToPlanRow(emptyDay('Bells'), undefined, ['kb-swing', 'kb-row'], true), w = keep(addTimed(addTimed(kb, 'warmup', 'Easy walk', 300), 'workout', 'Plank hold', 45))
    const s = fromSaved(w, ctx, l, '2026-12-25'), lay = layoutOf(s, l)
    expect(lay.blocks.filter((b) => b.part === 'warmup').flatMap((b) => b.items).map((x) => x.type === 'move' && x.name)).toContain('Easy walk')
    expect(sameWorkout(back(s, w), w)).toBe(true)
    expect(back(s, w).blocks.find((b) => b.kind === 'circuit')!.complex).toBe(true)
    const row = lay.blocks.find((b) => b.kind === 'circuit')!.id, noted = setExtra(lay, row, 0, { note: 'Slow', tempo: '3-1-1', restSec: 60 })
    const next = keep(toSaved(s, noted.blocks, { name: 'Bells', was: w }))
    const it = fromSaved(next, ctx, l, '2026-12-25').layout!.blocks.find((b) => b.id === row)!.items[0]
    expect(it.type === 'lift' && it.extra).toMatchObject({ note: 'Slow', tempo: '3-1-1', restSec: 60 })
    const off = setComplex(s, lay, row, false)
    expect(sameWorkout(toSaved(off.session, off.layout.blocks, { name: 'x', was: w }), w)).toBe(false)
  })
  it('uses a name once', () => {
    const w = keep(base())
    expect(nameTaken([w], ' push DAY ')).toBe(true); expect(nameTaken([w], 'Push day', w.id)).toBe(false); expect(nameTaken([w], 'Pull day')).toBe(false)
  })
  it('survives a backup, and damaged data is dropped', () => {
    const w: SavedWorkout = { ...keep(base()), edit: { ...base(), name: 'Push day 2' } }, fresh: SavedWorkout = { ...emptyDay(''), at: 0, edit: base() }
    const json = makeBackup(JSON.stringify({ state: { myWorkouts: [w, fresh, w, null, 5, { id: 'x' }, { ...w, id: 'y', blocks: [{ id: 'b', items: [{ type: 'lift', id: 'i', exId: 'nope' }] }], edit: undefined }] }, version: 7 }), null)
    const r = parseBackup(JSON.stringify(json), 7), list = r.ok ? (JSON.parse(r.storeJson).state.myWorkouts as SavedWorkout[]) : []
    expect(list).toHaveLength(2)
    expect(sameWorkout(list[0], w)).toBe(true); expect(list[0]).toMatchObject({ id: w.id, name: 'Push day', at: 5, edit: { name: 'Push day 2', id: w.id } })
    expect(readyOnes(list)).toHaveLength(1)
    expect(cleanSaved('x', hasExercise)).toEqual([])
  })
})
