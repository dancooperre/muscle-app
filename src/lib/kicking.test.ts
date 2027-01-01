import { describe, expect, it } from 'vitest'
import { getExercise } from '../data/exercises'
import { SPORTS } from '../data/sports'
import { KICK_CAP, kickExtras, kickMax } from './kicking'
import { generateSession, type GenProfile } from './program'
import { extrasFor, type Phase } from './season'
import { knownAs, sportFocus, sportWork } from './sportplan'
import type { Profile } from './types'

const sport = { id: 'football', pos: 'k', on: true }
const p = { sex: 'male', age: 25, weightKg: 80, heightCm: 180, level: 'intermediate', goal: 'lean', focus: 'both', sport } as Profile
const PHASES: Phase[] = ['off', 'pre', 'in']

describe('kickers and punters', () => {
  it('every kicking position gets kicking and flexibility, and no other position gets kicking', () => {
    for (const s of SPORTS) for (const x of s.positions) for (const phase of PHASES) {
      const ids = extrasFor({ ...p, sport: { id: s.id, pos: x.id, on: false } }, phase, { units: 'imperial' }).map((e) => e.id)
      expect(ids.includes('kick'), `${s.id} ${x.id}`).toBe(!!x.kicks); expect(ids.includes('flex')).toBe(!!(x.kicks || x.bends))
    }
    expect(knownAs('Punter')!.id).toBe('football'); expect(knownAs('kicker')!.id).toBe('football')
  })
  it('never goes over the limit for the age, and is lower under 18 and under 14', () => {
    expect(KICK_CAP.child).toBeLessThan(KICK_CAP.teen); expect(KICK_CAP.teen).toBeLessThan(KICK_CAP.adult)
    expect(KICK_CAP.teen).toBeLessThanOrEqual(40); expect(KICK_CAP.adult).toBeLessThanOrEqual(50)
    for (const [age, cap] of [[12, 20], [13, 20], [14, 40], [17, 40], [18, 50], [undefined, 20]] as const) for (const phase of PHASES) for (let week = 1; week <= 8; week++) {
      expect(kickMax(age, phase, week)).toBeLessThanOrEqual(cap)
      const kick = kickExtras({ ...p, age: age as number }, phase, week)[0]
      for (const n of `${kick.times} ${kick.how}`.match(/\d+(?= balls)/g) ?? []) expect(Number(n), `${age} ${phase} ${week}`).toBeLessThanOrEqual(cap)
    }
  })
  it('goes up step by step before the season', () => {
    expect([1, 2, 3, 4, 5, 6].map((w) => kickMax(25, 'pre', w))).toEqual([25, 30, 35, 40, 45, 50])
    expect(kickMax(16, 'pre', 6)).toBe(40); expect(kickMax(12, 'pre', 1)).toBe(20)
  })
  it('sends young kickers with pain to a doctor, and a sore spot comes first', () => {
    for (const age of [12, 16]) for (const phase of PHASES) expect(kickExtras({ ...p, age }, phase)[0].how).toContain('until a doctor has looked at it')
    expect(kickExtras({ ...p, injuries: ['knee', 'wrist'] }, 'off')[0].how).toMatch(/^You told us about a sore knee\. Do not kick/)
  })
  it('gives the legs the extra sets only after a yes, from 14, and their own choice wins', () => {
    expect(sportFocus(p)).toBe('lower'); expect(sportFocus({ ...p, sport: { ...sport, on: false } })).toBe('both')
    expect(sportFocus({ ...p, age: 13 })).toBe('both'); expect(sportFocus({ ...p, focus: 'upper' })).toBe('upper')
    expect(sportFocus({ ...p, sport: { ...sport, lead: 'muscle' } })).toBe('both'); expect(sportFocus({ ...p, sport: { ...sport, pos: 'lb' } })).toBe('both')
  })
  it('puts hamstrings, single-leg work, glutes and core in the leg workout, with 4 sets for the legs', () => {
    const gp: GenProfile = { sex: 'male', weightKg: 80, level: 'intermediate', equipment: ['barbell', 'dumbbells', 'machines', 'cables', 'pullup'], injuries: [], sessionMins: 60, work: sportWork(p), focus: sportFocus(p) }
    const list = generateSession(gp, { focus: 'Lower', loadout: { units: 'metric', platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [5, 10, 15, 20], kettlebellsKg: [] }, count: 7 })
    expect(list.map((x) => getExercise(x.exId).pattern)).toEqual(expect.arrayContaining(['legCurl', 'lunge', 'glute', 'core']))
    for (const x of list) if (getExercise(x.exId).region === 'lower') expect(x.sets.length, x.exId).toBe(4)
  })
})
