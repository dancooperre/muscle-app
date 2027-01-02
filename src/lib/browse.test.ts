import { describe, expect, it } from 'vitest'
import { EXERCISES, getExercise } from '../data/exercises'
import { partOf } from '../data/parts'
import { KIT, VISITOR, VISITOR_LOADOUT, browse, ideasFor, like, partsOf, readBrowse, skillOf, writeBrowse, type Browse } from './browse'

const go = (f: Partial<Browse>, p = VISITOR) => browse({ q: '', ...f }, p, VISITOR_LOADOUT)
const ids = (f: Partial<Browse>, p = VISITOR) => go(f, p).flatMap((g) => g.list.map((e) => e.id))
const HOME = { ...VISITOR, equipment: ['dumbbells' as const], gear: ['dumbbells' as const] }

describe('the exercise library', () => {
  it('shows every exercise once when nothing is filtered', () => {
    expect([...ids({})].sort()).toEqual(EXERCISES.map((e) => e.id).sort())
  })
  it('has a filter for every kind of equipment', () => {
    for (const e of EXERCISES) expect(KIT.some((k) => k.id === e.equipment), e.id).toBe(true)
  })
  it('filters by muscle, part, equipment and how hard it is to learn, all together', () => {
    expect(partsOf('chest')).toEqual(expect.arrayContaining(['chest', 'upper chest', 'lower chest']))
    expect(partsOf('quads')).toEqual(['quads', 'inner thighs'])
    const l = ids({ muscle: 'chest', part: 'upper chest', kit: 'dumbbells' })
    expect([...l].sort()).toEqual(['incline-db-fly', 'incline-db-press'])
    for (const id of ids({ muscle: 'back', skill: 'easy' })) expect(skillOf(getExercise(id))).toBe('easy')
  })
  it('keeps the filters on while searching', () => {
    expect(ids({ q: 'press' })[0]).toBeTruthy()
    const l = ids({ q: 'press', muscle: 'shoulders', kit: 'dumbbells' })
    expect(l).toContain('db-shoulder-press')
    expect(l.every((id) => getExercise(id).equipment === 'dumbbells')).toBe(true)
    expect(go({ q: 'zzzzqq' })).toEqual([])
  })
  it('can show only what they can do with their own equipment', () => {
    const l = ids({ mine: true }, HOME)
    expect(l).toContain('db-curl')
    expect(l).not.toContain('back-squat')
    expect(l).not.toContain('leg-press')
  })
  it('keeps the filters in the address, and drops odd ones', () => {
    const f: Browse = { q: 'curl', muscle: 'biceps', part: 'biceps, long head', kit: 'dumbbells', skill: 'easy', mine: true }
    expect(readBrowse(new URLSearchParams(writeBrowse(f)))).toEqual(f)
    expect(readBrowse(new URLSearchParams('muscle=nose&part=x&kit=car&skill=9'))).toEqual({ q: '', mine: false })
  })
  it('suggests others for the same part first', () => {
    const l = like('lateral-raise', VISITOR, VISITOR_LOADOUT)
    expect(l.map((e) => e.id)).not.toContain('lateral-raise')
    expect(partOf(l[0])).toBe('side shoulders')
  })
  it('has one new idea for a muscle: never in the plan, never without the equipment, never one we do not plan', () => {
    const first = ideasFor(HOME, VISITOR_LOADOUT, []), next = ideasFor(HOME, VISITOR_LOADOUT, first.map((e) => e.id))
    expect(first.length).toBeGreaterThan(5)
    for (const e of [...first, ...next]) { expect(['dumbbells', 'bodyweight']).toContain(e.equipment); expect(e.extra).toBeFalsy() }
    expect(next.some((e) => first.includes(e))).toBe(false)
  })
})
