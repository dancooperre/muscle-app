import { describe, expect, it } from 'vitest'
import { addToPlanRow, addToRow, canComplex, cellTarget, isComplex, readyComplex, setComplex, gridRows, intoRows, moveCell, movePlanCell, movePlanRow, moveRow, planRows, removePlanRow, removeRow } from './grid'
import type { Layout } from './blocks'
import { emptyDay, sanitizeCustomPlan, toSession } from './plandraft'
import { buildSteps, currentStep, gymDone } from './gym'
import { KETTLEBELL, ranked } from './picker'
import { plan, type GenProfile } from './program'
import { EXERCISES, getExercise } from '../data/exercises'
import { startSession, toLog, type SessionLog } from './session'

const gp: GenProfile = { sex: 'male', weightKg: 80, level: 'beginner', equipment: ['dumbbells', 'barbell', 'kettlebells', 'cables'], injuries: [], sessionMins: 45 }
const loadout = { units: 'metric' as const, platesKg: [20, 10, 5, 2.5], dumbbellsKg: [10, 20], kettlebellsKg: [8, 12, 16, 24] }
const log = (id: string) => toLog(plan(getExercise(id), gp, { focus: 'Full body', deload: false, progress: {}, loadout }))
const blank = (): { session: SessionLog; layout: Layout } => ({ session: { ...startSession('2026-12-23', '', [], false, 0), started: false, pick: 'own' }, layout: { blocks: [] } })
type D = ReturnType<typeof blank>
const add = (d: D, row: string | undefined, ...ids: string[]) => addToRow(d.session, d.layout, row, ids.map(log), false)
const show = (d: D) => gridRows(d.layout).map((b) => b.items.map((it) => (it.type === 'lift' ? d.session.exercises[it.ex].exId : '?')))
const rowId = (d: D, i: number) => gridRows(d.layout)[i].id
const at = (d: D, id: string) => d.session.exercises.findIndex((e) => e.exId === id)
/** Every exercise is in exactly one row, ids are unique, and a rotation has the same rounds for everyone. */
const sound = (d: D) => {
  const used = gridRows(d.layout).flatMap((b) => b.items.map((it) => (it.type === 'lift' ? it.ex : -1)))
  expect([...used].sort((a, b) => a - b)).toEqual(d.session.exercises.map((_, i) => i))
  expect(new Set(d.layout.blocks.map((b) => b.id)).size).toBe(d.layout.blocks.length)
  for (const b of gridRows(d.layout)) {
    expect(b.kind).toBe(b.items.length > 1 ? 'circuit' : 'straight')
    if (b.kind === 'circuit') for (const it of b.items) expect(it.type === 'lift' && d.session.exercises[it.ex].plan.length).toBe(b.rounds)
  }
}

describe('the rotation grid of a workout', () => {
  it('fills a row in the order they ticked, and a new row below it', () => {
    let d = add(blank(), undefined, 'db-curl', 'bench-press', 'plank')
    if (!d.session.exercises.length) throw new Error('nothing added')
    d = add(d, undefined, 'kb-swing')
    expect(show(d)).toEqual([['db-curl', 'bench-press', 'plank'], ['kb-swing']])
    d = add(d, rowId(d, 1), 'kb-row')
    expect(show(d)[1]).toEqual(['kb-swing', 'kb-row'])
    sound(d)
  })
  it('makes more rows when it is too much for one', () => {
    expect(intoRows(['bench-press', 'kb-row', 'plank', 'kb-swing', 'lateral-raise'], 0).rows).toHaveLength(2)
    expect(intoRows(['plank', 'kb-row'], 4)).toEqual({ join: ['plank', 'kb-row'], rows: [] })
    expect(intoRows(['plank', 'kb-row'], 5)).toEqual({ join: [], rows: [['plank', 'kb-row']] })
  })
  it('never adds an exercise twice', () => {
    const d = add(blank(), undefined, 'plank', 'plank')
    expect(show(add(d, undefined, 'plank'))).toEqual([['plank']])
  })
  it('moves an exercise in all four directions', () => {
    let d = add(add(blank(), undefined, 'bench-press', 'kb-row', 'plank'), undefined, 'kb-swing')
    d = moveCell(d.session, d.layout, at(d, 'plank'), 'left')
    expect(show(d)[0]).toEqual(['bench-press', 'plank', 'kb-row'])
    d = moveCell(d.session, d.layout, at(d, 'kb-row'), 'down')
    expect(show(d)).toEqual([['bench-press', 'plank'], ['kb-swing', 'kb-row']])
    sound(d)
    d = moveCell(d.session, d.layout, at(d, 'kb-row'), 'down') // below the last row: a new row
    expect(show(d)).toEqual([['bench-press', 'plank'], ['kb-swing'], ['kb-row']])
    d = moveCell(d.session, d.layout, at(d, 'kb-swing'), 'up') // an empty row disappears
    expect(show(d)).toEqual([['kb-swing', 'bench-press', 'plank'], ['kb-row']])
    sound(d)
    expect(cellTarget(d.layout, at(d, 'kb-swing'), 'up')).toBeUndefined()
    expect(cellTarget(d.layout, at(d, 'kb-row'), 'down')).toBeUndefined()
  })
  it('moves and deletes whole rows', () => {
    let d = add(add(blank(), undefined, 'bench-press', 'kb-row'), undefined, 'kb-swing', 'plank')
    d = moveRow(d.session, d.layout, rowId(d, 1), -1)
    expect(show(d)[0]).toEqual(['kb-swing', 'plank'])
    const all = d
    d = removeRow(d.session, d.layout, rowId(d, 0))
    expect(show(d)).toEqual([['bench-press', 'kb-row']])
    expect(d.session.off?.map((e) => e.exId)).toEqual(['kb-swing', 'plank'])
    sound(d)
    expect(show(removeRow(d.session, d.layout, rowId(d, 0)))).toEqual([['bench-press', 'kb-row']]) // a planned workout keeps something
    expect(show(removeRow(d.session, d.layout, rowId(d, 0), true))).toEqual([]) // their own can be emptied
    expect(show(all)).toHaveLength(2)
  })
})

describe('the rotation grid of their own plan', () => {
  const names = (d: ReturnType<typeof emptyDay>) => planRows(d).map((b) => b.items.map((it) => (it.type === 'lift' ? it.exId : '?')))
  it('adds, moves and deletes', () => {
    let d = addToPlanRow(emptyDay(), undefined, ['bench-press', 'kb-row', 'plank'])
    d = addToPlanRow(d, undefined, ['kb-swing'])
    expect(planRows(d).map((b) => b.kind)).toEqual(['circuit', 'straight'])
    d = movePlanCell(d, planRows(d)[0].items[0].id, 'right')
    expect(names(d)[0]).toEqual(['kb-row', 'bench-press', 'plank'])
    d = movePlanCell(d, planRows(d)[0].items[2].id, 'down')
    expect(names(d)).toEqual([['kb-row', 'bench-press'], ['kb-swing', 'plank']])
    d = movePlanRow(d, planRows(d)[1].id, -1)
    expect(names(d)[0]).toEqual(['kb-swing', 'plank'])
    d = removePlanRow(d, planRows(d)[0].id)
    expect(names(d)).toEqual([['kb-row', 'bench-press']])
    d = movePlanCell(d, planRows(d)[0].items[1].id, 'down')
    expect(planRows(d).map((b) => [b.kind, b.items.length])).toEqual([['straight', 1], ['straight', 1]])
  })
})

describe('kettlebells', () => {
  const MOVES = ['kb-deadlift', 'kb-row', 'kb-clean', 'kb-halo', 'kb-press']
  const complex = () => { const b = blank(); return addToRow(b.session, b.layout, undefined, MOVES.map(log), false, true) }
  it('have a tab with every kettlebell move, and the app never plans the new ones by itself', () => {
    const all = ranked(KETTLEBELL.id, gp, loadout)
    expect(all).toHaveLength(EXERCISES.filter((e) => e.equipment === 'kettlebells').length)
    expect(all.length).toBeGreaterThan(40)
    for (const id of ['kb-halo', 'kb-belt-to-overhead', 'kb-turkish-get-up', 'kb-snatch', 'kb-windmill']) expect(getExercise(id).extra, id).toBe(true)
  })
  it('make a complex: one row, one bell, the same order, no pause between moves', () => {
    const d = complex(), b = gridRows(d.layout)[0], kgs = MOVES.map((id) => log(id).target.kg)
    expect(show(d)).toEqual([MOVES])
    expect(isComplex(b, d.session)).toBe(true)
    expect(new Set(d.session.exercises.flatMap((e) => [e.target.kg, ...e.plan.map((p) => p.kg)]))).toEqual(new Set([Math.min(...kgs)]))
    expect(d.session.exercises.every((e) => e.lighter && e.plan.every((p) => p.reps === 6))).toBe(true)
    const steps = buildSteps(d.layout, { ...d.session, layout: d.layout })
    const after = gymDone({ ...d.session, started: true }, steps, steps[0], { reps: 6, kg: 8 }, 1000)
    expect(after.clock?.endsAt).toBe(1000) // straight on to the next move
    expect(currentStep(after, steps)?.name).toBe(getExercise('kb-row').name)
    expect(steps[4].after).toEqual({ kind: 'rest', sec: 90 })
  })
  it('gives every move its own weight back when it is switched off', () => {
    const d = complex(), off = setComplex(d.session, d.layout, rowId(d, 0), false, log)
    expect(isComplex(gridRows(off.layout)[0], off.session)).toBe(false)
    expect(off.session.exercises.map((e) => [e.target.kg, !!e.lighter])).toEqual(MOVES.map((id) => [log(id).target.kg, false]))
  })
  it('is a normal rotation again with another kind of exercise in it', () => {
    const d = complex(), more = add(d, rowId(d, 0), 'plank')
    expect(canComplex(gridRows(more.layout)[0], more.session)).toBe(false)
    expect(gridRows(more.layout)[0].moveSec).toBe(20)
    sound(more)
  })
  it('can be made by the app from what they have, without sore spots', () => {
    expect(readyComplex(gp, loadout, [])).toHaveLength(5)
    expect(readyComplex({ ...gp, level: 'new' }, loadout, [])).toContain('kb-goblet-squat')
    for (const id of readyComplex({ ...gp, injuries: ['lower back'] }, loadout, [])) expect(getExercise(id).avoid, id).not.toContain('lower back')
    expect(readyComplex({ ...gp, equipment: ['dumbbells'] }, loadout, [])).toEqual([])
  })
  it('works in their own plan, is saved, and never changes a saved weight', () => {
    const day = { ...addToPlanRow(emptyDay('Bells', 0), undefined, MOVES, true) }
    const saved = sanitizeCustomPlan(JSON.parse(JSON.stringify({ v: 1, days: [day] })))!.days[0]
    expect(planRows(saved)[0].complex).toBe(true)
    const r = toSession(saved, { loadout, progress: { 'kb-deadlift': { kg: 24, reps: 8 } }, deload: false, startKg: (id) => log(id).target.kg, refKg: () => undefined }, '2026-12-23')
    expect(gridRows(r.layout)[0].moveSec).toBe(0)
    expect(new Set(r.session.exercises.map((e) => e.target.kg)).size).toBe(1)
    expect(r.session.exercises.every((e) => e.lighter)).toBe(true)
    expect(planRows(addToPlanRow(saved, planRows(saved)[0].id, ['plank']))[0].complex).toBeUndefined()
  })
})
