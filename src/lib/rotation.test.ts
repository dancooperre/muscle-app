import { describe, expect, it } from 'vitest'
import { EXERCISES, EXERCISE_BY_ID, getExercise } from '../data/exercises'
import { PART_OF } from '../data/parts'
import { GYM_GEAR, equipmentFrom } from './equipment'
import { blockSeconds, layoutOf, type Layout } from './blocks'
import { buildSteps, currentStep, gymDone, pendingRating } from './gym'
import { loadableFor, type Loadout } from './loading'
import type { Focus } from './plan'
import { MUSCLE_TABS, caution, findExercises, focusOfGroups, insteadOf, ranked, recommend } from './picker'
import { generateSession, plan, usable, type GenProfile } from './program'
import { bestFew, clash, fitRotations, freshEnds, groupSizes, groupUp, hasRotations, lastLogged, logInList, makeRotations, rotatedSeconds, rotationCount, runningOrder, splitRotations, testsFirst, tickOff, tickOn, trade } from './rotation'
import { sanitizeState } from './sanitize'
import { startSession, toLog, type SessionLog } from './session'
import type { Level } from './types'

const kg = Array.from({ length: 16 }, (_, i) => (i + 1) * 2.5)
const loadout: Loadout = { units: 'metric', platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: kg, kettlebellsKg: [8, 16, 24] }
const gp = (o: Partial<GenProfile> = {}): GenProfile => ({ sex: 'male', weightKg: 80, level: 'intermediate', focus: 'both', equipment: equipmentFrom(GYM_GEAR), gear: GYM_GEAR, injuries: [], sessionMins: 45, ...o })
const one = (id: string) => plan(getExercise(id), gp(), { focus: 'Push', deload: false, loadout })
const day = (ids: string[], warm = 0): { session: SessionLog; layout: Layout } => {
  const s: SessionLog = { ...startSession('2026-12-21', 'Push', ids.map(one), false, 0), started: false }
  return { session: s, layout: layoutOf(s, { gear: [], warmupMins: warm, cooldownMins: 0 }) }
}
const rotated = (ids: string[], warm = 0) => { const d = day(ids, warm); return makeRotations(d.session, d.layout) }
const names = (d: { session: SessionLog; layout: Layout }) => d.layout.blocks.filter((b) => b.part === 'workout').map((b) => b.items.map((it) => (it.type === 'lift' ? d.session.exercises[it.ex].exId : it.type)))
/** Every lift is in the layout exactly once, and a rotation has the same rounds for everyone. */
const sound = (d: { session: SessionLog; layout: Layout }) => {
  const idx = d.layout.blocks.flatMap((b) => b.items.flatMap((it) => (it.type === 'lift' ? [it.ex] : [])))
  expect([...idx].sort((a, b) => a - b)).toEqual(d.session.exercises.map((_, i) => i))
  for (const b of d.layout.blocks) {
    if (b.kind === 'circuit') for (const it of b.items) if (it.type === 'lift') expect(d.session.exercises[it.ex].plan).toHaveLength(b.rounds!)
    for (const it of b.items) if (it.type === 'light') expect(d.session.exercises[it.ex]).toBeTruthy()
  }
  expect(new Set(d.layout.blocks.map((b) => b.id)).size).toBe(d.layout.blocks.length)
}
const FOCI: Focus[] = ['Full body', 'Upper', 'Lower', 'Push', 'Pull', 'Legs'], LEVELS: Level[] = ['new', 'beginner', 'intermediate', 'advanced']

describe('a workout they create themselves', () => {
  const c = { gear: [], warmupMins: 10, cooldownMins: 5 }
  it('grows from an empty list, with a warm-up and rotations that fit what is in it', () => {
    let d = day([], 10)
    expect(names(d)).toEqual([])
    for (const id of ['barbell-curl', 'bench-press', 'lat-pulldown', 'back-squat', 'lateral-raise']) { d = freshEnds(tickOn(d.session, d.layout, toLog(one(id)), { rotate: true, light: true }), c); sound(d) }
    expect(d.session.exercises).toHaveLength(5)
    expect(names(d).every((b) => b.length >= 2)).toBe(true)
    expect(d.layout.blocks.filter((b) => b.id === 'w-light')).toHaveLength(1)
    expect(d.layout.blocks.some((b) => b.part === 'cooldown')).toBe(true)
  })
  it('an empty one is kept when the app closes', () => {
    const s = sanitizeState({ sessions: { '2026-12-21': { ...day([]).session, pick: 'own' } } }) as { sessions: Record<string, SessionLog> }
    expect(s.sessions['2026-12-21']).toMatchObject({ pick: 'own', exercises: [] })
  })
})

describe('rotations', () => {
  it('puts 3 or 4 exercises in each', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map(groupSizes)).toEqual([[1], [2], [3], [4], [3, 2], [3, 3], [4, 3], [4, 4], [3, 3, 3]])
  })
  it('bench, triceps and biceps go round until every set is done', () => {
    const d = rotated(['bench-press', 'triceps-pushdown', 'incline-db-curl'])
    sound(d)
    expect(names(d)).toEqual([['bench-press', 'triceps-pushdown', 'incline-db-curl']])
    let s: SessionLog = { ...d.session, layout: d.layout, started: true }
    const order: string[] = []
    const steps = buildSteps(d.layout, s)
    for (let st = currentStep(s, steps); st; st = currentStep(s, steps)) { order.push(s.exercises[st.ex!].exId); s = gymDone(s, steps, st, { reps: 8, kg: 20 }, 0); if (order.length < 3) expect(s.clock?.kind).toBe('move') }
    expect(order.slice(0, 4)).toEqual(['bench-press', 'triceps-pushdown', 'incline-db-curl', 'bench-press'])
    expect(order).toHaveLength(d.layout.blocks[0].rounds! * 3)
    expect(pendingRating(s, d.layout)).toBe(0)
  })
  it('rests between two rotations', () => {
    const d = rotated(['bench-press', 'lateral-raise', 'triceps-pushdown', 'incline-db-press', 'cable-fly', 'overhead-triceps-extension'])
    const steps = buildSteps(d.layout, d.session), last = steps.filter((x) => x.blockId === steps[0].blockId).at(-1)!
    expect(last.after).toEqual({ kind: 'rest', sec: 90 })
    expect(steps.at(-1)!.after.kind).toBe('none')
  })
  it('keeps the same muscle and two heavy leg lifts apart when it can', () => {
    for (const g of groupUp(['back-squat', 'deadlift', 'bench-press', 'barbell-row', 'plank', 'db-curl', 'triceps-pushdown', 'lateral-raise'])) {
      const ids = g.map((i) => ['back-squat', 'deadlift', 'bench-press', 'barbell-row', 'plank', 'db-curl', 'triceps-pushdown', 'lateral-raise'][i])
      expect(ids.includes('back-squat') && ids.includes('deadlift')).toBe(false)
    }
    expect(clash('triceps-pushdown', 'overhead-triceps-extension')).toBeLessThan(clash('triceps-pushdown', 'single-arm-pushdown'))
    expect(clash('bench-press', 'triceps-pushdown')).toBe(0)
  })
  it('works for every level, day and time, and fits the time', () => {
    for (const level of LEVELS) for (const focus of FOCI) for (const mins of [20, 30, 45, 60, 90]) for (const eq of [GYM_GEAR, [] as typeof GYM_GEAR, ['bands' as const], ['dumbbells' as const]]) {
      const p = gp({ level, sessionMins: mins, gear: eq, equipment: equipmentFrom(eq) })
      const l = fitRotations(generateSession(p, { focus, loadout, count: rotationCount(mins, level) }), mins)
      expect(l.length, `${level} ${focus} ${mins}`).toBeGreaterThan(0)
      if (mins >= 30) expect(rotatedSeconds(l), `${level} ${focus} ${mins}`).toBeLessThanOrEqual(mins * 60)
      const s = startSession('2026-12-21', focus, l, false, 0)
      const d = makeRotations(s, layoutOf(s, { gear: [], warmupMins: 10, cooldownMins: 5 }))
      sound(d)
      for (const b of d.layout.blocks) if (b.kind === 'circuit') expect(b.items.length).toBeLessThanOrEqual(4)
    }
  })
  it('saves time next to one exercise at a time', () => {
    const ids = ['bench-press', 'triceps-pushdown', 'db-curl'], sum = (d: ReturnType<typeof day>) => d.layout.blocks.reduce((n, b) => n + blockSeconds(b, d.session), 0)
    expect(sum(rotated(ids))).toBeLessThan(sum(day(ids)))
  })
  it('splits back into one at a time and never touches logged sets', () => {
    const d = rotated(['bench-press', 'triceps-pushdown', 'db-curl'])
    const flat = splitRotations(d.session, d.layout)
    expect(hasRotations(flat)).toBe(false)
    const s = logInList(d.session, d.layout, 0, { reps: 8, kg: 60 }, 1)
    expect(hasRotations(splitRotations(s, d.layout))).toBe(true)
  })
  it('does a strength test first, on its own', () => {
    const d = rotated(['bench-press', 'triceps-pushdown', 'db-curl', 'lateral-raise'])
    const s = { ...d.session, exercises: d.session.exercises.map((e, i) => (i ? e : { ...e, test: { reps: 5, rir: 0, hard: true, at: 2, was: e.target } })) }
    const l = testsFirst(s, d.layout)
    expect(l.blocks.map((b) => [b.kind, b.items.length])).toEqual([['straight', 1], ['circuit', 3]])
    sound({ session: s, layout: l })
  })
})

describe('changing the list', () => {
  const ids = ['bench-press', 'triceps-pushdown', 'db-curl', 'overhead-press', 'lateral-raise', 'cable-fly']
  it('leaves an exercise out and brings it back with everything intact', () => {
    let d = rotated(ids, 10)
    const was = d.session.exercises.find((e) => e.exId === 'bench-press')!
    d = tickOff(d.session, d.layout, 0)
    sound(d)
    expect(d.session.off?.map((e) => e.exId)).toEqual(['bench-press'])
    // the light warm-up sets now belong to the next big lift
    const light = d.layout.blocks.flatMap((b) => b.items).find((it) => it.type === 'light')!
    expect(getExercise(d.session.exercises[(light as { ex: number }).ex].exId).big).toBe(true)
    d = tickOn(d.session, d.layout, d.session.off![0], { rotate: true, light: true })
    sound(d)
    expect(d.session.off).toEqual([])
    expect(d.session.exercises.find((e) => e.exId === 'bench-press')!.target).toEqual(was.target)
  })
  it('adds to the rotation with the least competition, and groups again when all are full', () => {
    let d = rotated(ids)
    for (const id of ['incline-db-curl', 'plank', 'face-pull', 'seated-calf-raise', 'leg-press']) { d = tickOn(d.session, d.layout, toLog(one(id)), { rotate: true }); sound(d) }
    expect(d.session.exercises).toHaveLength(11)
    for (const b of d.layout.blocks) expect(b.items.length).toBeLessThanOrEqual(4)
    expect(tickOn(d.session, d.layout, toLog(one('plank')), { rotate: true }).session).toBe(d.session)
  })
  it('every random mix of ticks stays sound, and one exercise is always left', () => {
    let seed = 7
    const rnd = (n: number) => { seed = (seed * 16807) % 2147483647; return seed % n }
    for (let run = 0; run < 40; run++) {
      let d = rotated(ids.slice(0, 1 + rnd(6)), rnd(2) * 10)
      for (let k = 0; k < 15; k++) {
        const id = EXERCISES[rnd(EXERCISES.length)].id
        d = rnd(3) === 0 ? tickOn(d.session, d.layout, toLog(one(id)), { rotate: rnd(4) > 0, light: true }) : rnd(2) ? tickOff(d.session, d.layout, rnd(d.session.exercises.length)) : trade(d.session, d.layout, rnd(d.session.exercises.length), one(id))
        sound(d)
        expect(d.session.exercises.length).toBeGreaterThan(0)
      }
    }
  })
  it('trades one for another in the same place with the same rounds', () => {
    const d = rotated(ids), next = trade(d.session, d.layout, 0, one('machine-chest-press'))
    sound(next)
    expect(next.session.exercises[0]).toMatchObject({ exId: 'machine-chest-press', swappedFrom: 'bench-press' })
    expect(next.layout.blocks).toHaveLength(d.layout.blocks.length)
  })
  it('adds to a running workout without moving what was logged', () => {
    const d = rotated(ids)
    let s: SessionLog = { ...logInList(d.session, d.layout, 0, { reps: 8, kg: 60 }, 5), started: true }
    const r = tickOn(s, d.layout, toLog(one('hammer-curl')), { rotate: false })
    s = r.session
    expect(s.exercises[0].sets).toHaveLength(1)
    expect(r.layout.blocks.at(-1)).toMatchObject({ kind: 'straight' })
    sound(r)
  })
  it('keeps unticked exercises after a reload, and drops damaged ones', () => {
    const d = tickOff(...(Object.values(rotated(ids)) as [SessionLog, Layout]), 0).session
    const load = (off: unknown) => (sanitizeState({ sessions: { '2026-12-21': { ...d, off, pick: 'nope' } } }).sessions as Record<string, SessionLog>)['2026-12-21']
    expect(load(d.off).off).toEqual(d.off)
    expect(load([{ exId: 'nope' }, 4, { exId: 'plank' }]).off).toEqual([])
    expect(load(3).off).toEqual([])
    expect(load(d.off).pick).toBeUndefined()
  })
})

describe('the list view follows the rotation', () => {
  it('moves on after each set and rests after a round', () => {
    const d = rotated(['bench-press', 'triceps-pushdown', 'db-curl'])
    let s = d.session
    expect(runningOrder(s, d.layout)).toEqual({ order: [0, 1, 2], next: 0 })
    s = logInList(s, d.layout, 0, { reps: 8, kg: 60 }, 1000)
    expect([runningOrder(s, d.layout).next, s.restEndsAt, lastLogged(s)]).toEqual([1, 21000, 0])
    s = logInList(s, d.layout, 1, { reps: 8, kg: 20 }, 2000)
    s = logInList(s, d.layout, 2, { reps: 8, kg: 10 }, 3000)
    expect([runningOrder(s, d.layout).next, s.restEndsAt]).toEqual([0, 93000])
  })
})

describe('recommendations', () => {
  const make = (p: GenProfile, focus: Focus) => recommend({ gp: p, mins: p.sessionMins, rotate: true, make: (o) => fitRotations(generateSession(p, { focus, loadout, ...o }), p.sessionMins) })
  it('gives three different workouts for a full gym, best first', () => {
    for (const focus of FOCI) for (const level of LEVELS) {
      const r = make(gp({ level }), focus)
      expect(r.map((x) => x.id), focus).toEqual(['first', 'second', 'third'])
      const sets = r.map((x) => x.planned.map((e) => e.exId).sort().join())
      expect(new Set(sets).size).toBe(3)
      const shared = r[1].planned.filter((e) => r[0].planned.some((f) => f.exId === e.exId)).length
      expect(shared, `${level} ${focus}`).toBeLessThanOrEqual(r[0].planned.length / 2)
    }
  })
  it('only ever recommends what they own and what is safe for sore spots', () => {
    const p = gp({ gear: ['dumbbells', 'bands'], equipment: ['dumbbells', 'bands'], injuries: ['shoulder', 'knee'] })
    for (const focus of FOCI) for (const r of make(p, focus)) for (const e of r.planned) expect(usable(getExercise(e.exId), p)).toBe(true)
  })
  it('the short one has 4 exercises and does not put two heavy leg lifts together', () => {
    const r = make(gp(), 'Full body')[2].planned.map((e) => e.exId)
    expect(r).toHaveLength(4)
    expect(r.filter((id) => ['squat', 'hinge', 'lunge'].includes(getExercise(id).pattern)).length).toBe(1)
    expect(bestFew([], 4)).toEqual([])
  })
  it('knows what kind of day an own plan has', () => {
    expect([focusOfGroups(['push']), focusOfGroups(['pull']), focusOfGroups(['push', 'pull']), focusOfGroups(['legs']), focusOfGroups(['legs', 'push']), focusOfGroups([])]).toEqual(['Push', 'Pull', 'Upper', 'Legs', 'Full body', 'Full body'])
  })
})

describe('finding an exercise', () => {
  const ids = (q: string, p = gp()) => findExercises(q, p, loadout).map((e) => e.id)
  it('finds by name, nickname, muscle, part, equipment and a typo', () => {
    expect(ids('bench')[0]).toBe('bench-press')
    expect(ids('rdl')).toContain('romanian-deadlift')
    expect(ids('db curl')[0]).toBe('db-curl')
    expect(ids('tricep').every((i) => [...getExercise(i).primary, ...getExercise(i).secondary, getExercise(i).name.toLowerCase()].join().includes('triceps'))).toBe(true)
    expect(ids('long head')).toEqual(expect.arrayContaining(['overhead-triceps-extension', 'incline-db-curl']))
    expect(ids('chest cables')).toContain('cable-fly')
    expect(ids('legs').length).toBeGreaterThan(10)
    expect(ids('benhc press').length + ids('latteral raise').length).toBeGreaterThan(0)
    expect(ids('zzzz')).toEqual([])
    expect(ids('  ')).toEqual([])
  })
  it('puts what they can not do last, and says why', () => {
    const p = gp({ gear: ['dumbbells'], equipment: ['dumbbells'], injuries: ['shoulder'] })
    expect(caution(getExercise('bench-press'), p, loadout)).toBe('Not in your equipment')
    expect(caution(getExercise('overhead-triceps-extension'), p, loadout)).toContain('sore shoulder')
    for (const t of MUSCLE_TABS) {
      const w = ranked(t.id, p, loadout).map((e) => !!caution(e, p, loadout))
      expect(w.length, t.id).toBeGreaterThan(0)
      expect(w.indexOf(true) === -1 || !w.slice(w.indexOf(true)).includes(false), t.id).toBe(true)
    }
  })
  it('every exercise is under a muscle, and every named part is a real exercise', () => {
    for (const e of EXERCISES) expect(MUSCLE_TABS.some((t) => ranked(t.id, gp(), loadout).includes(e)), e.id).toBe(true)
    for (const id of Object.keys(PART_OF)) expect(EXERCISE_BY_ID[id], id).toBeTruthy()
  })
  it('instead of bench: other chest moves they can load, never one already in the workout', () => {
    const r = insteadOf('bench-press', gp(), loadout, ['db-bench-press'])
    expect(r.length).toBeGreaterThan(2)
    for (const e of r) { expect(e.primary[0]).toBe('chest'); expect(e.id).not.toBe('db-bench-press'); expect(loadableFor(e.equipment, loadout).length).toBeGreaterThan(0) }
  })
})
