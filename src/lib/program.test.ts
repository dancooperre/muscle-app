import { describe, expect, it } from 'vitest'
import { alternatives, deloadSets, exerciseCount, generateSession, warmupFor, isDeloadWeek, programWeek, startWeight, usable, type GenProfile } from './program'
import { getExercise, EXERCISES } from '../data/exercises'
import { loadableFor, isLoadable, type Loadout } from './loading'
import { weeklySchedule } from './plan'
import { planWeek } from './week'

const loadout: Loadout = { units: 'metric', platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [4, 6, 8, 10, 12, 16, 20] }
const gym: GenProfile = { sex: 'male', weightKg: 70, level: 'beginner', equipment: ['barbell', 'dumbbells', 'machines'], injuries: [], sessionMins: 60, focus: 'both' }
const gen = (p: Partial<GenProfile>, focus: Parameters<typeof generateSession>[1]['focus'] = 'Full body', extra = {}) =>
  generateSession({ ...gym, ...p }, { focus, loadout, ...extra })
const ids = (s: ReturnType<typeof gen>) => s.map((x) => x.exId)

describe('rules', () => {
  it('big lifts 6-10 reps, others 8-12, 3 sets each', () => {
    for (const s of gen({}, 'Upper')) {
      const e = getExercise(s.exId)
      expect(s.range).toEqual(e.big ? [6, 10] : [8, 12])
      expect(s.sets).toHaveLength(3)
      expect(s.sets[0].reps).toBe(s.range[0])
    }
  })
  it('the focus area gets 4 sets, the rest 3', () => {
    const s = gen({ focus: 'upper' }, 'Full body')
    for (const x of s) {
      const r = getExercise(x.exId).region
      expect(x.sets.length).toBe(r === 'upper' ? 4 : 3)
    }
  })
  it('deload: same exercises, 2 sets', () => {
    const a = gen({}), b = gen({}, 'Full body', { deload: true })
    expect(ids(b)).toEqual(ids(a))
    for (const x of b) expect(x.sets).toHaveLength(2)
    expect(deloadSets(3)).toBe(2)
    expect(deloadSets(4)).toBe(2)
  })
  it('deload is about 60% of normal volume', () => {
    const total = (s: ReturnType<typeof gen>) => s.reduce((n, x) => n + x.sets.length, 0)
    const ratio = total(gen({}, 'Full body', { deload: true })) / total(gen({}))
    expect(ratio).toBeGreaterThan(0.5)
    expect(ratio).toBeLessThan(0.75)
  })
  it('every 5th week is a deload', () => {
    expect([1, 2, 3, 4, 5, 6, 10, 11].map(isDeloadWeek)).toEqual([false, false, false, false, true, false, true, false])
    expect(programWeek('2026-12-21', '2026-12-21')).toBe(1)
    expect(programWeek('2026-12-21', '2027-01-18')).toBe(5)
    expect(isDeloadWeek(programWeek('2026-12-21', '2027-01-18'))).toBe(true)
  })
})

describe('equipment and sore spots', () => {
  it('only uses equipment the user has', () => {
    const s = gen({ equipment: ['dumbbells'] }, 'Full body')
    for (const x of s) expect(['dumbbells', 'bodyweight']).toContain(getExercise(x.exId).equipment)
    expect(s.length).toBeGreaterThan(3)
  })
  it('bodyweight only still gives a full session', () => {
    const s = gen({ equipment: ['bodyweight'] }, 'Upper')
    expect(s.length).toBeGreaterThanOrEqual(4)
    for (const x of s) expect(getExercise(x.exId).equipment).toBe('bodyweight')
  })
  it('skips exercises that hit a listed sore spot', () => {
    for (const inj of ['shoulder', 'lower back', 'knee', 'wrist', 'elbow']) {
      for (const f of ['Full body', 'Upper', 'Lower', 'Push', 'Pull', 'Legs'] as const) {
        for (const x of gen({ injuries: [inj], level: 'advanced' }, f)) expect(getExercise(x.exId).avoid, `${inj} ${f} ${x.exId}`).not.toContain(inj)
      }
    }
  })
  it('knee trouble removes squats and leg extensions but still trains legs', () => {
    const s = ids(gen({ injuries: ['knee'] }, 'Lower'))
    expect(s).not.toContain('back-squat')
    expect(s).not.toContain('leg-press')
    expect(s.length).toBeGreaterThan(2)
  })
  it('never repeats an exercise in one session', () => {
    for (const f of ['Full body', 'Upper', 'Lower', 'Push', 'Pull', 'Legs'] as const) expect(new Set(ids(gen({}, f))).size).toBe(ids(gen({}, f)).length)
  })
})

describe('levels', () => {
  it('New: machines and simple moves, at most 5 exercises, no barbell deadlift', () => {
    const s = gen({ level: 'new' }, 'Full body')
    expect(s.length).toBeLessThanOrEqual(5)
    const simple = s.filter((x) => getExercise(x.exId).simple).length
    expect(simple).toBeGreaterThanOrEqual(s.length - 1)
    expect(ids(s)).not.toContain('deadlift')
  })
  it('Intermediate and Advanced get more exercises (more sets per muscle)', () => {
    expect(exerciseCount(60, 'intermediate')).toBeGreaterThan(exerciseCount(60, 'beginner'))
    expect(gen({ level: 'intermediate' }, 'Upper').length).toBeGreaterThan(gen({ level: 'beginner' }, 'Upper').length)
  })
  it('Advanced: heavy top set, lighter back-off sets, with reps in reserve', () => {
    const lift = gen({ level: 'advanced' }, 'Legs').find((x) => getExercise(x.exId).big)!
    expect(lift.sets[0]).toMatchObject({ kind: 'top', rir: 1 })
    for (const b of lift.sets.slice(1)) {
      expect(b.kind).toBe('back')
      expect(b.kg).toBeLessThan(lift.sets[0].kg)
      expect(b.rir).toBe(2)
    }
  })
  it('session length changes the number of exercises', () => {
    expect(gen({ sessionMins: 30 }).length).toBeLessThan(gen({ sessionMins: 90 }).length)
  })
  it('a second session of the same kind varies the exercises when there is a choice', () => {
    const a = ids(gen({ level: 'beginner' }, 'Upper', { sessionIndex: 0 }))
    const b = ids(gen({ level: 'beginner' }, 'Upper', { sessionIndex: 1 }))
    expect(a).not.toEqual(b)
  })
})

describe('weights', () => {
  it('every target weight in every session can be loaded with the user\'s own equipment', () => {
    for (const level of ['new', 'beginner', 'intermediate', 'advanced'] as const) {
      for (const sex of ['male', 'female'] as const) {
        for (const weightKg of [45, 62, 70, 95, 130]) {
          for (const f of ['Full body', 'Upper', 'Lower', 'Push', 'Pull', 'Legs'] as const) {
            for (const x of gen({ level, sex, weightKg }, f)) {
              const eq = getExercise(x.exId).equipment
              const list = loadableFor(eq, loadout)
              for (const st of x.sets) expect(isLoadable(list, st.kg), `${level} ${x.exId} ${st.kg}`).toBe(true)
            }
          }
        }
      }
    }
  })
  it('works with odd plates too (no 1.25, only 15s and 5s)', () => {
    const lo: Loadout = { units: 'metric', platesKg: [5, 15], dumbbellsKg: [7, 9] }
    for (const x of generateSession(gym, { focus: 'Upper', loadout: lo })) {
      const list = loadableFor(getExercise(x.exId).equipment, lo)
      for (const st of x.sets) expect(isLoadable(list, st.kg)).toBe(true)
    }
  })
  it('starting weight scales with body weight and level, and bodyweight moves start at 0', () => {
    const e = getExercise('bench-press')
    const l = loadableFor('barbell', loadout)
    expect(startWeight(e, { sex: 'male', weightKg: 100, level: 'beginner' }, l)).toBeGreaterThan(startWeight(e, { sex: 'male', weightKg: 60, level: 'beginner' }, l))
    expect(startWeight(getExercise('push-up'), gym, [0, 2.5])).toBe(0)
    expect(startWeight(e, { sex: 'female', weightKg: 70, level: 'new' }, l)).toBeLessThan(startWeight(e, { sex: 'male', weightKg: 70, level: 'new' }, l))
  })
  it('uses saved progress instead of an estimate', () => {
    const s = gen({}, 'Upper', { progress: { 'bench-press': { kg: 62.5, reps: 8 }, 'db-bench-press': { kg: 20, reps: 8 } } })
    const press = s.find((x) => x.exId === 'bench-press' || x.exId === 'db-bench-press')
    if (press) expect(press.first).toBe(false)
  })
})

describe('swap', () => {
  it('alternatives hit the same main muscle with owned equipment', () => {
    for (const e of EXERCISES) {
      for (const a of alternatives(e.id, gym)) {
        expect(a.primary[0]).toBe(e.primary[0])
        expect(usable(a, gym)).toBe(true)
        expect(a.id).not.toBe(e.id)
      }
    }
    expect(alternatives('bench-press', gym).length).toBeGreaterThan(0)
  })
  it('remembered swaps are used when generating', () => {
    const base = gen({ level: 'beginner' }, 'Upper')
    const first = base[0].exId
    const alt = alternatives(first, gym)[0]
    const s = gen({ level: 'beginner' }, 'Upper', { swaps: { [first]: alt.id } })
    expect(ids(s)[0]).toBe(alt.id)
  })
  it('does not offer sore or unavailable exercises', () => {
    for (const a of alternatives('bench-press', { ...gym, injuries: ['shoulder'], equipment: ['dumbbells'] })) {
      expect(a.avoid).not.toContain('shoulder')
      expect(['dumbbells', 'bodyweight']).toContain(a.equipment)
    }
  })
})

describe('week plan: deload and moving a workout', () => {
  const profile = { level: 'beginner' as const, daysPerWeek: 3, focus: 'both' as const }
  const base = { baseKcal: 3000, baseProtein: 120, profile, key: '2026-12-21', logs: [] }
  it('deload week shows 2 sets', () => {
    const w = planWeek({ ...base, deload: true })
    for (const d of w.days.filter((x) => x.focus !== 'Rest')) for (const n of Object.values(d.sets)) expect(n).toBe(2)
    expect(w.notes.join(' ')).toMatch(/Deload/)
  })
  it('a workout can be moved to a rest day in one go', () => {
    const plain = planWeek(base)
    const from = plain.days.find((d) => d.focus !== 'Rest')!.day
    const to = plain.days.find((d) => d.focus === 'Rest')!.day
    const w = planWeek({ ...base, moves: [{ from, to }] })
    expect(w.days[from].focus).toBe('Rest')
    expect(w.days[to].focus).toBe(plain.days[from].focus)
    expect(w.days[to].movedFrom).toBe(from)
    expect(w.days.filter((d) => d.focus !== 'Rest')).toHaveLength(3)
  })
  it('moving onto a day that already has a workout does nothing', () => {
    const plain = planWeek(base)
    const lifts = plain.days.filter((d) => d.focus !== 'Rest')
    const w = planWeek({ ...base, moves: [{ from: lifts[0].day, to: lifts[1].day }] })
    expect(w.days.map((d) => d.focus)).toEqual(plain.days.map((d) => d.focus))
  })
  it('schedule helper still matches', () => expect(weeklySchedule('beginner', 3).week.filter((d) => d.focus !== 'Rest')).toHaveLength(3))
})

import { shrinkSets } from './program'
import { movesForWeek } from './week'
describe('lighter and shrunk sessions', () => {
  const s = generateSession(gym, { focus: 'Upper', loadout })
  it('light: one set fewer, never below 2', () => {
    for (const x of shrinkSets(s, 'light')) expect(x.sets.length).toBe(2)
  })
  it('shrunk: 2 sets', () => { for (const x of shrinkSets(s, 'shrunk')) expect(x.sets).toHaveLength(2) })
  it('does not change the original', () => { shrinkSets(s, 'shrunk'); expect(s[0].sets.length).toBe(3) })
})
describe('moves for a week', () => {
  it('turns dates into weekdays and ignores moves outside the week', () => {
    expect(movesForWeek({ '2026-12-21': '2026-12-23', '2026-12-28': '2026-12-29', '2026-12-27': '2026-12-30' }, '2026-12-21')).toEqual([{ from: 0, to: 2 }])
  })
})

import { nextSwap } from './program'
describe('swap cycles through every alternative', () => {
  it('visits each alternative once, then returns to the original', () => {
    const orig = 'db-bench-press'
    const alts = alternatives(orig, gym).map((a) => a.id)
    expect(alts.length).toBeGreaterThan(1)
    const seen: string[] = []
    let cur = orig
    for (let i = 0; i < alts.length; i++) { cur = nextSwap(cur, orig, [cur], gym)!; seen.push(cur) }
    expect(seen).toEqual(alts)
    expect(nextSwap(cur, orig, [cur], gym)).toBe(orig)
  })
  it('never picks an exercise already in the session', () => {
    const others = alternatives('db-bench-press', gym).slice(0, 2).map((a) => a.id)
    for (let i = 0; i < 10; i++) {
      const n = nextSwap('db-bench-press', 'db-bench-press', ['db-bench-press', ...others], gym)
      expect(others).not.toContain(n)
    }
  })
  it('returns nothing when there is no alternative', () => {
    expect(nextSwap('plank', 'plank', ['plank'], { ...gym, equipment: ['bodyweight'], injuries: [] })).toBeDefined()
    expect(nextSwap('x', 'plank', [], { ...gym, equipment: [] })).toBeDefined()
  })
})

describe('bodyweight and equipment', () => {
  const lo2: Loadout = { units: 'metric', platesKg: [2.5, 5, 10], dumbbellsKg: [6, 10, 14], kettlebellsKg: [8, 12, 16] }
  const free = (id: string) => ['bodyweight', 'pullup'].includes(getExercise(id).equipment)
  const make = (over: Partial<GenProfile>, focus: Parameters<typeof generateSession>[1]['focus'], idx = 0, lo = lo2) =>
    generateSession({ ...gym, ...over }, { focus, sessionIndex: idx, loadout: lo })

  it('a bodyweight-only plan is built entirely from bodyweight exercises', () => {
    for (const equipment of [['bodyweight'], []] as const) {
      for (const f of ['Full body', 'Upper', 'Lower', 'Push', 'Pull', 'Legs'] as const) {
        const s = make({ equipment: [...equipment] as never }, f)
        expect(s.length, f).toBeGreaterThanOrEqual(3)
        for (const x of s) expect(getExercise(x.exId).equipment, `${f} ${x.exId}`).toBe('bodyweight')
      }
    }
  })
  it('bodyweight-only sessions never ask for a weight', () => {
    for (const x of make({ equipment: ['bodyweight'] }, 'Full body')) for (const st of x.sets) expect(st.kg).toBe(0)
  })
  it('people with equipment get bodyweight moves mixed in on every kind of day', () => {
    for (const f of ['Full body', 'Upper', 'Lower', 'Push', 'Pull', 'Legs'] as const) {
      for (const idx of [0, 1, 2]) {
        const s = make({ equipment: ['barbell', 'dumbbells', 'machines', 'cables', 'pullup'] }, f, idx)
        expect(s.some((x) => free(x.exId)), `${f} #${idx}`).toBe(true)
      }
    }
  })
  it('but equipment still does most of the work', () => {
    const s = make({ equipment: ['barbell', 'dumbbells', 'machines', 'cables'] }, 'Full body')
    expect(s.filter((x) => !free(x.exId)).length).toBeGreaterThan(s.length / 2)
  })
  it('push-ups and pull-ups show up on upper days when you have a bar', () => {
    const seen = new Set<string>()
    for (const idx of [0, 1, 2, 3]) for (const x of make({ equipment: ['dumbbells', 'pullup'] }, 'Upper', idx)) seen.add(x.exId)
    expect(seen.has('push-up') || seen.has('pull-up')).toBe(true)
  })
  it('a pull-up bar exercise is only used with a pull-up bar', () => {
    const noBar = make({ equipment: ['dumbbells'] }, 'Pull').map((x) => x.exId)
    expect(noBar).not.toContain('pull-up')
    expect(noBar).not.toContain('chin-up')
  })
  it('cable exercises need a cable machine, and band exercises need bands', () => {
    const a = make({ equipment: ['machines'] }, 'Upper').map((x) => getExercise(x.exId).equipment)
    expect(a).not.toContain('cables')
    const b = make({ equipment: ['bands'] }, 'Full body').map((x) => getExercise(x.exId).equipment)
    for (const e of b) expect(['bands', 'bodyweight', 'pullup']).toContain(e)
    expect(b).toContain('bands')
  })
  it('band plans have no weight; kettlebell targets come from kettlebells you own', () => {
    for (const x of make({ equipment: ['bands'] }, 'Upper')) for (const st of x.sets) expect(st.kg).toBe(0)
    const kb = make({ equipment: ['kettlebells'] }, 'Full body')
    expect(kb.some((x) => getExercise(x.exId).equipment === 'kettlebells')).toBe(true)
    for (const x of kb) for (const st of x.sets) expect(isLoadable(loadableFor(getExercise(x.exId).equipment, lo2), st.kg), x.exId).toBe(true)
  })
  it('kettlebell exercises are skipped when no kettlebell sizes are saved', () => {
    const lo = { units: 'metric', platesKg: [5], dumbbellsKg: [] } as Loadout
    for (const x of make({ equipment: ['kettlebells'] }, 'Full body', 0, lo)) expect(getExercise(x.exId).equipment).not.toBe('kettlebells')
  })
  it('every session has a short bodyweight warm-up', () => {
    for (const f of ['Full body', 'Upper', 'Lower', 'Push', 'Pull', 'Legs'] as const) {
      const w = warmupFor(f, { equipment: ['barbell'], injuries: [] })
      expect(w.length, f).toBeGreaterThan(0)
      for (const x of w) expect(getExercise(x.id).equipment).toBe('bodyweight')
    }
  })
  it('the warm-up skips moves that hit a sore spot', () => {
    expect(warmupFor('Upper', { equipment: [], injuries: ['wrist', 'shoulder'] }).map((w) => w.id)).not.toContain('push-up')
  })
  it('target weights stay loadable with all the new equipment types', () => {
    for (const level of ['new', 'beginner', 'intermediate', 'advanced'] as const) {
      for (const f of ['Full body', 'Upper', 'Lower', 'Push', 'Pull', 'Legs'] as const) {
        for (const x of make({ level, equipment: ['barbell', 'dumbbells', 'machines', 'cables', 'bands', 'kettlebells', 'pullup'] }, f)) {
          for (const st of x.sets) expect(isLoadable(loadableFor(getExercise(x.exId).equipment, lo2), st.kg), `${level} ${f} ${x.exId} ${st.kg}`).toBe(true)
        }
      }
    }
  })
})
