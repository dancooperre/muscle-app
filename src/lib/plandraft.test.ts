import { describe, expect, it } from 'vitest'
import {
  addExercise, addPart, addTimed, addToCircuit, emptyDay, hasPart, makeCircuit, moveBlock, moveBlockTo, moveWithin, patchLift, removeItem,
  sanitizeCustomPlan, setRounds, splitCircuit, splitOut, toSession, assignWeekdays, customSchedule, type DDay, type ToSessionCtx,
} from './plandraft'
import { MAX_CIRCUIT } from './blocks'

const ctx: ToSessionCtx = { loadout: { units: 'metric', platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [8, 12, 16, 20], kettlebellsKg: [] }, progress: {}, deload: false, startKg: () => 20, refKg: () => undefined }
const ids = (d: DDay) => d.blocks.flatMap((b) => b.items.map((i) => (i.type === 'lift' ? i.exId : i.name)))
const build = (...exIds: string[]) => exIds.reduce((d, id) => addExercise(d, id), emptyDay('Test day', 0))
const itemId = (d: DDay, n: number) => d.blocks.flatMap((b) => b.items)[n].id

describe('build my own: buttons only', () => {
  it('adds exercises from the library with sensible sets and reps', () => {
    const d = build('bench-press', 'db-curl')
    expect(ids(d)).toEqual(['bench-press', 'db-curl'])
    const [a, b] = d.blocks.map((x) => x.items[0])
    expect(a).toMatchObject({ sets: 3, repsMin: 6, repsMax: 10 })
    expect(b).toMatchObject({ sets: 3, repsMin: 8, repsMax: 12 })
  })
  it('reorders with move up and move down', () => {
    let d = build('bench-press', 'db-curl', 'lat-pulldown')
    d = moveBlock(d, d.blocks[2].id, -1)
    expect(ids(d)).toEqual(['bench-press', 'lat-pulldown', 'db-curl'])
    d = moveBlock(d, d.blocks[0].id, 1)
    expect(ids(d)).toEqual(['lat-pulldown', 'bench-press', 'db-curl'])
    expect(ids(moveBlock(d, d.blocks[0].id, -1))).toEqual(ids(d)) // already first
    expect(ids(moveBlock(d, d.blocks[2].id, 1))).toEqual(ids(d)) // already last
  })
  it('drag and drop uses the same logic as the buttons', () => {
    let d = build('bench-press', 'db-curl', 'lat-pulldown')
    d = moveBlockTo(d, d.blocks[2].id, d.blocks[0].id)
    expect(ids(d)).toEqual(['lat-pulldown', 'bench-press', 'db-curl'])
  })
  it('makes a circuit with "add to circuit" buttons, no dragging', () => {
    let d = build('goblet-squat', 'kb-swing', 'push-up', 'plank')
    d = addToCircuit(d, itemId(d, 1)) // swing joins the squat
    expect(d.blocks).toHaveLength(3)
    expect(d.blocks[0]).toMatchObject({ kind: 'circuit', rounds: 3 })
    d = addToCircuit(d, itemId(d, 2)) // push-up joins the circuit above
    d = addToCircuit(d, itemId(d, 3)) // plank joins too
    expect(d.blocks).toHaveLength(1)
    expect(d.blocks[0].items).toHaveLength(4)
    expect(ids(d)).toEqual(['goblet-squat', 'kb-swing', 'push-up', 'plank'])
  })
  it('"add to circuit with next" works from the first exercise', () => {
    const d0 = build('goblet-squat', 'kb-swing')
    const d = addToCircuit(d0, itemId(d0, 0), true)
    expect(d.blocks).toHaveLength(1)
    expect(d.blocks[0].kind).toBe('circuit')
    expect(addToCircuit(d0, itemId(d0, 0))).toBe(d0) // nothing above
  })
  it('dropping one exercise onto another makes a circuit that keeps the rounds', () => {
    let d = build('goblet-squat', 'kb-swing', 'push-up')
    d = patchLift(d, itemId(d, 0), { sets: 4 })
    d = makeCircuit(d, itemId(d, 2), itemId(d, 0))
    expect(ids(d)).toEqual(['goblet-squat', 'push-up', 'kb-swing'])
    expect(d.blocks[0]).toMatchObject({ kind: 'circuit', rounds: 4 })
  })
  it('a circuit holds at most 6, and the order inside can change', () => {
    let d = build('goblet-squat', 'kb-swing', 'push-up', 'plank', 'dead-bug', 'side-plank', 'glute-bridge', 'pull-up')
    for (let i = 0; i < 12; i++) d = addToCircuit(d, itemId(d, 1))
    for (let i = 1; i < 8; i++) { const next = d.blocks.flatMap((b) => b.items)[1]; if (next) d = addToCircuit(d, next.id) }
    const c = d.blocks.find((b) => b.kind === 'circuit')!
    expect(c.items.length).toBeLessThanOrEqual(MAX_CIRCUIT)
    const before = c.items.map((x) => x.id)
    const moved = moveWithin(d, before[0], 1).blocks.find((b) => b.kind === 'circuit')!.items.map((x) => x.id)
    expect(moved.slice(0, 2)).toEqual([before[1], before[0]])
  })
  it('rounds, splitting and removing', () => {
    let d = build('goblet-squat', 'kb-swing')
    d = addToCircuit(d, itemId(d, 1))
    d = setRounds(d, d.blocks[0].id, 5)
    expect(d.blocks[0].rounds).toBe(5)
    expect(setRounds(d, d.blocks[0].id, 999).blocks[0].rounds).toBe(20)
    const out = splitOut(d, itemId(d, 1))
    expect(out.blocks.map((b) => b.kind)).toEqual(['straight', 'straight'])
    expect(out.blocks[1].items[0]).toMatchObject({ sets: 5 })
    const all = splitCircuit(d, d.blocks[0].id)
    expect(all.blocks).toHaveLength(2)
    const rm = removeItem(d, itemId(d, 1))
    expect(rm.blocks).toHaveLength(1)
    expect(rm.blocks[0].kind).toBe('straight') // a circuit of one is just an exercise
  })
  it('edits are clamped: no nonsense sets or reps', () => {
    let d = build('bench-press')
    d = patchLift(d, itemId(d, 0), { sets: 500, repsMin: -4, repsMax: 0 })
    expect(d.blocks[0].items[0]).toMatchObject({ sets: 20, repsMin: 1, repsMax: 1 })
    d = patchLift(d, itemId(d, 0), { sets: NaN, repsMin: Infinity })
    expect(Number.isFinite((d.blocks[0].items[0] as { sets: number }).sets)).toBe(true)
  })
  it('timed blocks go in the right part, in order', () => {
    let d = build('bench-press')
    d = addTimed(d, 'cooldown', 'Slow walk', 120)
    d = addTimed(d, 'warmup', 'Easy bike', 300)
    expect(d.blocks.map((b) => b.part)).toEqual(['warmup', 'workout', 'cooldown'])
    d = addTimed(d, 'workout', 'Treadmill', 1500)
    expect(d.blocks.map((b) => b.part)).toEqual(['warmup', 'workout', 'workout', 'cooldown'])
  })
  it('offers a warm-up and cool-down to days without one', () => {
    let d = build('bench-press', 'db-row')
    expect(hasPart(d, 'warmup')).toBe(false)
    d = addPart(d, 'warmup', ['dumbbells'])
    d = addPart(d, 'cooldown', ['dumbbells'])
    expect(d.blocks[0].part).toBe('warmup')
    expect(d.blocks.at(-1)!.part).toBe('cooldown')
    expect(d.blocks.filter((b) => b.part === 'workout')).toHaveLength(2)
    expect(addPart(d, 'warmup', ['dumbbells'])).toBe(d) // already has one
    const { layout } = toSession(d, ctx, '2026-01-05')
    expect(layout.blocks[0].kind).toBe('timed')
  })
})

describe('a built plan runs', () => {
  it('turns into exercises and blocks gym mode can run, with weights from owned equipment', () => {
    let d = build('db-bench-press', 'goblet-squat', 'kb-swing')
    d = addToCircuit(d, itemId(d, 2))
    d = patchLift(d, itemId(d, 0), { weight: { kind: 'fixed', kg: 17 } })
    const s = toSession(d, ctx, '2026-01-05')
    expect(s.planned).toHaveLength(3)
    expect(s.planned[0].sets[0].kg).toBe(16) // 17 is not owned: nearest dumbbell
    expect(s.layout.blocks.map((b) => b.kind)).toEqual(['straight', 'circuit'])
    expect(s.layout.blocks[1].items.map((i) => (i.type === 'lift' ? i.ex : -1))).toEqual([1, 2])
    expect(s.planned[1].sets).toHaveLength(3)
  })
  it('saved progress takes over from the plan weight', () => {
    const d = build('db-bench-press')
    const a = toSession(patchLift(d, itemId(d, 0), { weight: { kind: 'fixed', kg: 12 } }), { ...ctx, progress: { 'db-bench-press': { kg: 20, reps: 9 } } }, '2026-01-05')
    expect(a.planned[0].sets[0]).toMatchObject({ kg: 20, reps: 9 })
    expect(a.planned[0].first).toBe(false)
  })
})

describe('weekdays and saved data', () => {
  it('named days keep their weekday and the rest fill your usual days', () => {
    const mk = (name: string, weekday?: number): DDay => ({ ...emptyDay(name, weekday), blocks: [{ id: name, part: 'workout', kind: 'straight', items: [{ type: 'move', id: name, name, seconds: 60 }] }] })
    const out = assignWeekdays([mk('a', 2), mk('b'), mk('c'), mk('d', 2)], 3)
    const by = Object.fromEntries(out.map((d) => [d.name, d.weekday]))
    expect(by.a).toBe(2)
    expect(by.d).toBe(3) // clash moved on by a day
    expect(new Set(out.map((d) => d.weekday)).size).toBe(4)
    expect(customSchedule({ v: 1, days: out }).map((x) => x.day)).toEqual(out.map((d) => d.weekday))
  })
  it('cleans damaged saved plans', () => {
    const good = { v: 1, days: [{ id: 'd1', name: 'A', weekday: 1, blocks: [{ id: 'b1', part: 'workout', kind: 'straight', items: [{ type: 'lift', id: 'i1', exId: 'bench-press', sets: 3, repsMin: 8, repsMax: 10, weight: { kind: 'none' } }] }] }] }
    expect(sanitizeCustomPlan(good)?.days).toHaveLength(1)
    for (const bad of [null, 5, 'x', [], {}, { days: 5 }, { v: 1, days: [null, 3, { id: 1 }] }, { v: 1, days: [{ id: 'd', blocks: [{ id: 'b', items: [{ type: 'lift', id: 'i', exId: 'nope', sets: 1, repsMin: 1, repsMax: 1 }] }] }] }]) {
      expect(() => sanitizeCustomPlan(bad)).not.toThrow()
      expect(sanitizeCustomPlan(bad)).toBeUndefined()
    }
    const messy = JSON.parse(JSON.stringify(good))
    messy.days[0].blocks[0].items[0].sets = 'lots'
    expect(sanitizeCustomPlan(messy)).toBeUndefined()
    messy.days[0].blocks[0].items[0] = { type: 'lift', id: 'i1', exId: 'bench-press', sets: 9999, repsMin: 5, repsMax: 2, weight: { kind: 'fixed', kg: -4 } }
    const c = sanitizeCustomPlan(messy)!.days[0].blocks[0].items[0] as { sets: number; repsMax: number; weight: unknown }
    expect(c.sets).toBe(20)
    expect(c.repsMax).toBe(5)
    expect(c.weight).toEqual({ kind: 'none' })
  })
})
