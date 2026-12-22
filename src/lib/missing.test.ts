import { describe, expect, it } from 'vitest'
import { EXERCISES, getExercise, needsOf } from '../data/exercises'
import { GYM_GEAR, equipmentFrom, gearOf, hasGear } from './equipment'
import { alsoMissing, itemsOf, needsGear, optionsFor, replaceInPlan, without } from './missing'
import { newLift, type CustomPlan } from './plandraft'
import { plan, type GenProfile } from './program'
import { toLog } from './session'

const gp: GenProfile = { sex: 'male', weightKg: 80, level: 'intermediate', focus: 'both', gear: GYM_GEAR, equipment: equipmentFrom(GYM_GEAR), injuries: [], sessionMins: 45 }
const loadout = { units: 'metric' as const, platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [5, 10, 15, 20, 25, 30], kettlebellsKg: [16] }
const log = (id: string) => toLog(plan(getExercise(id), gp, { focus: 'Full body', deload: false, progress: {}, loadout }))

describe("I don't have it", () => {
  it('names each thing once, and a flat or adjustable bench is one thing', () => {
    expect(itemsOf('bench-press').map((x) => x.label)).toEqual(['barbell and plates', 'bench'])
    expect(needsGear('push-up')).toBe(false)
    expect(itemsOf('own:my-lift')).toEqual([])
  })
  it('never offers something that needs what is missing', () => {
    const p = without(gp, ['leg-press'])
    expect(p.gear).not.toContain('leg-press')
    for (const e of optionsFor('leg-press', p, loadout, [])) { expect(e.id).not.toBe('leg-press'); expect(hasGear(p.gear as never, needsOf(e))).toBe(true) }
    expect(optionsFor('leg-press', p, loadout, [])[0].primary[0]).toBe(getExercise('leg-press').primary[0])
  })
  it('goes on until they have what it needs: every exercise ends at a fit or runs out, never in a circle', () => {
    for (const e of EXERCISES.filter((x) => needsGear(x.id))) {
      let missing = itemsOf(e.id).flatMap((x) => x.gear), next = optionsFor(e.id, without(gp, missing), loadout, [])[0], n = 0
      while (next && needsGear(next.id)) { missing = [...missing, ...itemsOf(next.id).flatMap((x) => x.gear)]; next = optionsFor(e.id, without(gp, missing), loadout, [])[0]; expect(++n).toBeLessThan(40) }
    }
  })
  it('replaces the other exercises today that needed it, but not started ones', () => {
    const list = [log('bench-press'), log('hip-thrust'), log('lat-pulldown'), { ...log('db-bench-press'), sets: [{ reps: 8, kg: 20, at: 1 }] }]
    const also = alsoMissing(list, 0, 'push-up', gp, ['flat-bench', 'adj-bench'], loadout)
    expect(also.map((c) => c.from)).toEqual(['hip-thrust'])
    expect(also[0].to).toBeDefined()
    expect(also[0].to).not.toBe('push-up')
    expect(alsoMissing(list, 0, 'push-up', gp, [], loadout)).toEqual([])
  })
  it('their own plan uses the new one from now on, without the old weight', () => {
    const own: CustomPlan = { v: 1, days: [{ id: 'd', name: 'A', blocks: [{ id: 'b', part: 'workout', kind: 'straight', items: [newLift('bench-press', { sets: 5, weight: { kind: 'fixed', kg: 60 } }), newLift('lat-pulldown')] }] }] }
    const items = replaceInPlan(own, [{ i: 0, from: 'bench-press', to: 'db-floor-press' }]).days[0].blocks[0].items
    expect(items[0]).toMatchObject({ exId: 'db-floor-press', sets: 5, weight: { kind: 'none' } })
    expect(items[1]).toMatchObject({ exId: 'lat-pulldown' })
  })
  it('works for people who answered the older, shorter equipment question', () => {
    const old: GenProfile = { ...gp, gear: undefined, equipment: ['barbell', 'dumbbells'] }
    expect(gearOf(without(old, ['rack']))).toContain('dumbbells')
    expect(without(old, ['rack']).equipment).toEqual(['barbell', 'dumbbells'])
  })
})
