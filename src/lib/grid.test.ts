import { describe, expect, it } from 'vitest'
import { addToPlanRow, addToRow, cellTarget, gridRows, intoRows, moveCell, movePlanCell, movePlanRow, moveRow, planRows, removePlanRow, removeRow } from './grid'
import type { Layout } from './blocks'
import { emptyDay } from './plandraft'
import { plan, type GenProfile } from './program'
import { getExercise } from '../data/exercises'
import { startSession, toLog, type SessionLog } from './session'

const gp: GenProfile = { sex: 'male', weightKg: 80, level: 'beginner', equipment: ['dumbbells', 'barbell', 'kettlebells', 'cables'], injuries: [], sessionMins: 45 }
const log = (id: string) => toLog(plan(getExercise(id), gp, { focus: 'Full body', deload: false, progress: {}, loadout: { units: 'metric', platesKg: [20, 10, 5, 2.5], dumbbellsKg: [10, 20], kettlebellsKg: [16] } }))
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
