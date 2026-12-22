import { describe, expect, it } from 'vitest'
import { getExercise } from '../data/exercises'
import { layoutTimes, type Layout } from './blocks'
import { ME, assign, crewSeconds, currentTurn, finishTurn, joinCrew, leaveCrew, newCrew, partnerKg, partnerWeights, rotation, sayTurn, setPartnerKg, turnLater, undoTurn, working, type Crew } from './crew'
import { targetAfter } from './fix'
import { buildSteps, clockLeftMs, currentStep, endClock, pauseSession, pending, resumeSession } from './gym'
import { bestsOf } from './best'
import { LATE_MS, backAgain, confirmSet, lastAuto, loopDue, loopTick, ratingNow, startLoop, stopLoop, waitsForTap } from './loop'
import { sanitizeState } from './sanitize'
import { rateExercise, startSession, type SessionLog } from './session'

const T0 = 1_700_000_000_000
const planned = (exId: string, sets = 3, kg = 60, reps = 10) => ({ exId, range: [8, 12] as [number, number], sets: Array.from({ length: sets }, () => ({ reps, kg })), target: { kg, reps }, first: false })
const IDS = ['bench-press', 'triceps-pushdown', 'db-curl', 'lateral-raise']
const base = (ids = IDS, sets = 3): SessionLog => startSession('2026-12-22', 'Upper', ids.map((id) => planned(id, sets)) as Parameters<typeof startSession>[2], false, T0)
const circuit = (n = 4, rounds = 3): Layout => ({ blocks: [{ id: 'c', part: 'workout', kind: 'circuit', rounds, restSec: 90, moveSec: 20, items: Array.from({ length: n }, (_, ex) => ({ type: 'lift' as const, ex })) }] })
const straight = (n: number): Layout => ({ blocks: Array.from({ length: n }, (_, ex) => ({ id: `x${ex}`, part: 'workout' as const, kind: 'straight' as const, restSec: 90, moveSec: 0, items: [{ type: 'lift' as const, ex }] })) })
const total = (s: SessionLog) => s.exercises.reduce((n, e) => n + e.sets.length, 0)

/** Run the loop the way the app does: look 4 times a second (here: jump to each clock's end). */
function runLoop(s: SessionLog, l: Layout, now: number, onStop?: (s: SessionLog) => SessionLog | undefined) {
  const kinds: string[] = []
  for (let k = 0; k < 2000; k++) {
    const steps = buildSteps(l, s)
    if (loopDue(s, steps, l, now)) {
      s = loopTick(s, steps, l, now)
      if (s.clock) kinds.push(s.clock.kind)
      continue
    }
    if (s.clock) { now += clockLeftMs(s.clock, now); continue }
    const next = onStop?.(s)
    if (!next) break
    s = next
  }
  return { s, now, kinds }
}

describe('start loop', () => {
  it('one tap runs a 4-exercise, 3-round circuit and only stops for ratings', () => {
    const l = circuit()
    const first = startLoop(base(), T0)
    expect(first.clock).toMatchObject({ kind: 'ready', total: 5 })
    const a = runLoop(first, l, T0)
    expect(a.s.exercises.map((e) => e.sets.length)).toEqual([3, 3, 3, 3])
    expect(a.kinds.filter((k) => k === 'rest')).toHaveLength(2)
    expect(a.kinds.filter((k) => k === 'move')).toHaveLength(9)
    expect(a.kinds.slice(0, 9)).toEqual(['work', 'move', 'work', 'move', 'work', 'move', 'work', 'rest', 'work'])
    expect(a.s.exercises[0].sets[0]).toMatchObject({ reps: 10, kg: 60, auto: true })
    // 5 s ready, 12 sets of 40 s, 9 moves of 20 s, 2 rests of 90 s
    expect(a.now - T0).toBe((5 + 12 * 40 + 9 * 20 + 2 * 90) * 1000)
    // it waits for the ratings, and nothing else is asked
    expect(ratingNow(a.s, l, buildSteps(l, a.s), a.now)).toBe(0)
    let i = 0
    const b = runLoop(a.s, l, a.now, (s) => (i < 4 ? rateExercise(s, i++, 'ideal', { loadable: [60, 62.5], level: 'beginner' }).session : undefined))
    expect(i).toBe(4)
    expect(pending(b.s, buildSteps(l, b.s))).toHaveLength(0)
  })
  it('straight sets loop work and rest, stop for a rating, then carry on', () => {
    const l = straight(2), s0 = base(IDS.slice(1, 3))
    const a = runLoop(startLoop(s0, T0), l, T0)
    expect(a.s.exercises.map((e) => e.sets.length)).toEqual([3, 0])
    const b = runLoop(a.s, l, a.now, (s) => { const i = ratingNow(s, l, buildSteps(l, s), 0); return i === undefined ? undefined : rateExercise(s, i, 'easy', { loadable: [60], level: 'new' }).session })
    expect(b.s.exercises.map((e) => e.sets.length)).toEqual([3, 3])
  })
  it('uses the exercise its own work time, and a hold takes as long as its target', () => {
    const l = circuit(2, 1)
    const it0 = l.blocks[0].items[0]
    if (it0.type === 'lift') it0.extra = { workSec: 55 }
    const s = { ...base(['triceps-pushdown', 'plank'], 1) }
    s.exercises[1] = { ...s.exercises[1], target: { kg: 0, reps: 25 }, plan: [{ reps: 25, kg: 0, kind: 'work' }] }
    expect(buildSteps(l, s).map((x) => x.work)).toEqual([55, 25])
  })
  it('coming back 10 minutes later logs nothing extra and asks', () => {
    const l = circuit()
    let s = startLoop(base(), T0), steps = buildSteps(l, s)
    s = loopTick(s, steps, l, T0 + 5000)
    expect(s.clock?.kind).toBe('work')
    const back = T0 + 600_000
    s = loopTick(s, steps, l, back)
    expect(total(s)).toBe(0)
    expect(s.away).toBe(true)
    expect(loopDue(s, steps, l, back + 60_000)).toBe(false)
    const on = backAgain(s, back + 1000)
    expect(on).toMatchObject({ run: true, clock: { kind: 'ready' } })
    expect(on.away).toBeUndefined()
    expect(on.pausedMs).toBe(back + 1000 - (T0 + 45_000)) // the time away is not workout time
    steps = buildSteps(l, on)
    expect(currentStep(on, steps)?.round).toBe(1)
    const off = stopLoop(s, back)
    expect(off.run).toBeUndefined(); expect(off.pausedAt).toBeUndefined(); expect(off.clock).toBeUndefined()
  })
  it('a short lock during a long rest is fine, and just on time still counts', () => {
    const l = circuit()
    const s = loopTick(startLoop(base(), T0), buildSteps(l, base()), l, T0 + 5000)
    const steps = buildSteps(l, s)
    expect(loopTick(s, steps, l, T0 + 45_000 + LATE_MS).exercises[0].sets).toHaveLength(1)
    expect(loopTick(s, steps, l, T0 + 45_000 + LATE_MS + 1).exercises[0].sets).toHaveLength(0)
  })
  it('pause stops the loop, and resume carries on with the same time left', () => {
    const l = circuit()
    let s = loopTick(startLoop(base(), T0), buildSteps(l, base()), l, T0 + 5000)
    s = pauseSession(s, T0 + 15_000)
    expect(loopDue(s, buildSteps(l, s), l, T0 + 999_000)).toBe(false)
    s = resumeSession(s, T0 + 999_000)
    expect(clockLeftMs(s.clock, T0 + 999_000)).toBe(30_000)
  })
  it('logs what the plus and minus buttons say, and Fix or "It\'s right" makes it their own number', () => {
    const l = circuit()
    let s = loopTick(startLoop(base(), T0), buildSteps(l, base()), l, T0 + 5000)
    const steps = buildSteps(l, s)
    s = loopTick(s, steps, l, T0 + 45_000, { id: steps[0].id, reps: 8, kg: 55 })
    expect(s.exercises[0].sets[0]).toMatchObject({ reps: 8, kg: 55, auto: true })
    expect(lastAuto(s)).toMatchObject({ i: 0, k: 0 })
    const fixed = confirmSet(s, 0, 0, { reps: 7 })
    expect(fixed.exercises[0].sets[0]).toEqual({ reps: 7, kg: 55, at: T0 + 45_000, auto: undefined })
    expect(lastAuto(fixed)).toBeUndefined()
    expect(confirmSet(s, 0, 0, { reps: NaN }).exercises[0].sets[0].reps).toBe(8)
  })
  it('skip rest in the loop goes straight to work', () => {
    const l = circuit()
    let s = loopTick(startLoop(base(), T0), buildSteps(l, base()), l, T0 + 5000)
    s = loopTick(s, buildSteps(l, s), l, T0 + 45_000)
    expect(s.clock?.kind).toBe('move')
    s = endClock(s, T0 + 46_000)
    expect(loopTick(s, buildSteps(l, s), l, T0 + 46_000).clock?.kind).toBe('work')
  })
  it('a strength test, a push set or a blank weight waits for the person', () => {
    for (const f of [{ plan: [{ reps: 5, kg: 60, kind: 'test' as const }] }, { plan: [{ reps: 10, kg: 60, kind: 'push' as const }] }, { ask: { reps: 10 } }]) {
      const l = circuit(1, 1), s0 = base([IDS[0]], 1), s1 = startLoop({ ...s0, exercises: [{ ...s0.exercises[0], ...f }] }, T0)
      expect(waitsForTap(s1, buildSteps(l, s1)[0])).toBe(true)
      const r = runLoop(s1, l, T0)
      expect(total(r.s)).toBe(0)
      expect(r.s.clock).toBeUndefined()
    }
  })
  it('auto-logged sets alone never raise a weight or make a record', () => {
    const s0 = base([IDS[0]], 1)
    const e = { ...s0.exercises[0], push: { from: { kg: 55, reps: 10 } }, sets: [{ reps: 10, kg: 60, at: 1, auto: true }] }
    expect(targetAfter(e)).toEqual({ kg: 55, reps: 10 })
    expect(targetAfter({ ...e, sets: [{ reps: 10, kg: 60, at: 1 }] })?.kg).toBe(60)
    const old: SessionLog = { ...base([IDS[0]], 1), date: '2026-12-01' }
    old.exercises[0].sets = [{ reps: 10, kg: 50, at: 1 }]
    expect(bestsOf({ ...s0, exercises: [e] }, { a: old }).map((x) => x.exId)).toEqual([])
    expect(bestsOf({ ...s0, exercises: [{ ...e, rating: 'ideal' }] }, { a: old }).map((x) => x.exId)).toEqual([IDS[0]])
  })
})

const withCrew = (s: SessionLog, n: number, spot = true): SessionLog & { crew: Crew } => ({ ...s, crew: newCrew('Pat', ['Sam', 'Alex', 'Kim'].slice(0, n - 1), spot, {}) })
describe('training partners', () => {
  it.each([[2, true], [3, true], [4, true], [2, false], [3, false], [4, false]])('%i people (spotter: %s): everyone does every exercise once a round', (n, spot) => {
    const s = withCrew(base(), n, spot), turns = rotation(circuit().blocks[0], s)
    for (const p of s.crew.people) for (let ex = 0; ex < 4; ex++) for (let r = 1; r <= 3; r++)
      expect(turns.filter((t) => t.round === r && t.roles.some((x) => working(x) && x.p.id === p.id && x.ex === ex))).toHaveLength(1)
    // one role each, and never two people at one station
    for (const t of turns) {
      expect(t.roles).toHaveLength(n)
      const ex = t.roles.filter(working).map((r) => r.ex)
      expect(new Set(ex).size).toBe(ex.length)
      expect(ex.length).toBeGreaterThan(0)
      const bench = t.roles.find((r) => r.ex === 0 && working(r))
      const spotter = t.roles.find((r) => r.kind === 'spot')
      if (spot && bench) expect(spotter?.for).toBe(bench.p.name)
      if (!spot || !bench) expect(spotter).toBeUndefined()
    }
  })
  it('two people: one lifts and one spots, then they switch', () => {
    const t = rotation(circuit(1, 1).blocks[0], withCrew(base([IDS[0]], 1), 2))
    expect(t.map((x) => x.roles.map((r) => r.kind))).toEqual([['lift', 'spot'], ['spot', 'lift']])
  })
  it('the spot is filled before anyone gets a second exercise', () => {
    const roles = assign([{ id: ME, name: 'Pat' }, { id: 'p1', name: 'Sam' }, { id: 'p2', name: 'Alex' }], [0, 1], () => true, (ex) => ex === 0)
    expect(roles.map((r) => r.kind).sort()).toEqual(['lift', 'second', 'spot'])
  })
  it('gives the full rest before a heavy big lift', () => {
    const s = withCrew(base([IDS[0]], 3), 2), b = straight(1).blocks[0]
    const turns = rotation(b, s), last: Record<string, number> = {}
    let t = 0
    for (const x of turns) {
      t += x.before.sec
      for (const r of x.roles) if (working(r)) { if (last[r.p.id] !== undefined) expect(t - last[r.p.id]).toBeGreaterThanOrEqual(150); last[r.p.id] = t + x.work }
      t += x.work
    }
    expect(crewSeconds(b, s)).toBe(t)
    expect(layoutTimes(straight(1), s).totalSec).toBe(t)
  })
  it('the loop runs a whole group workout, and partners never touch the owner', () => {
    const l = circuit()
    const a = runLoop(startLoop(withCrew(base(), 3), T0), l, T0)
    expect(a.s.exercises.map((e) => e.sets.length)).toEqual([3, 3, 3, 3])
    expect(a.s.crew!.log).toHaveLength(2 * 4 * 3)
    expect(ratingNow(a.s, l, buildSteps(l, a.s), a.now)).toBe(0)
    // same as the owner's own workout without partners
    expect(a.s.exercises.map((e) => e.sets.map((x) => x.kg))).toEqual(base().exercises.map((e) => e.plan.map((x) => x.kg)))
  })
  it('partners keep their own weight, saved by name', () => {
    let s: SessionLog = withCrew(base([IDS[0]], 1), 2)
    s = setPartnerKg(s, 'p1', IDS[0], 40)
    expect(partnerKg(s, 'p1', 0)).toBe(40)
    s = runLoop(startLoop(s, T0), circuit(1, 1), T0).s
    expect(s.crew!.log).toMatchObject([{ p: 'p1', kg: 40 }])
    expect(s.exercises[0].target.kg).toBe(60)
    expect(partnerWeights(s)).toEqual({ Sam: { [IDS[0]]: 40 } })
    expect(newCrew('', ['Sam', ''], true, partnerWeights(s))).toMatchObject({ people: [{ name: 'You' }, { name: 'Sam' }, { name: 'Partner 2' }], kg: { p1: { [IDS[0]]: 40 }, p2: {} } })
  })
  it('someone leaves or joins: the rotation changes and no set is lost', () => {
    const l = circuit()
    let s: SessionLog = withCrew(base(), 3)
    const go = (n: number) => { for (let k = 0; k < n; k++) { const steps = buildSteps(l, s); s = finishTurn(s, l, steps, currentTurn(s, l, steps, T0 + k * 60_000)!, T0 + k * 60_000) } }
    go(5)
    const mine = total(s), theirs = s.crew!.log.length
    s = leaveCrew(s, 'p1')
    expect(total(s)).toBe(mine); expect(s.crew!.log).toHaveLength(theirs)
    expect(currentTurn(s, l, buildSteps(l, s), T0)!.roles).toHaveLength(2)
    s = joinCrew(s, l, buildSteps(l, s), 'Robin')
    expect(s.crew!.people.map((p) => p.name)).toEqual(['Pat', 'Alex', 'Robin'])
    expect(total(s)).toBe(mine)
    const end = runLoop(startLoop(s, T0 + 9e6), l, T0 + 9e6).s
    expect(end.exercises.map((e) => e.sets.length)).toEqual([3, 3, 3, 3])
    // down to one person it is a normal workout again, without a spotter
    const solo = leaveCrew(leaveCrew({ ...s, start: { choice: 'full', light: false, missing: [], spot: 'spotter' } }, 'p2'), s.crew!.people[2].id)
    expect(currentTurn(solo, l, buildSteps(l, solo), T0)).toBeUndefined()
    expect(solo.start?.spot).toBe('neither')
  })
  it('someone who joins a solo workout starts with the round everyone is on', () => {
    const l = circuit(2, 3)
    let s = base(IDS.slice(1, 3))
    s = { ...s, exercises: s.exercises.map((e) => ({ ...e, sets: [{ reps: 10, kg: 60, at: 1 }] })) }
    s = joinCrew(s, l, buildSteps(l, s), 'Sam', {}, false, 'Pat')
    expect(currentTurn(s, l, buildSteps(l, s), T0)).toMatchObject({ round: 2, rounds: 3 })
  })
  it('Back undoes a turn for everyone, Skip logs nothing, Do later moves the exercise', () => {
    const l = straight(2)
    const s: SessionLog = withCrew(base(IDS.slice(0, 2)), 2, false)
    const steps = buildSteps(l, s), t = currentTurn(s, l, steps, T0)!
    const done = finishTurn(s, l, steps, t, T0)
    expect(undoTurn(done).crew!.log).toEqual([]); expect(total(undoTurn(done))).toBe(0)
    const skipped = finishTurn(s, l, steps, t, T0, { skipped: true })
    expect(total(skipped)).toBe(0)
    expect(currentTurn(undoTurn(skipped), l, steps, T0)).toEqual(t)
    expect(partnerWeights(skipped).Sam).toEqual({})
    const later = turnLater(s, l, steps, 'x0')
    expect(currentTurn(later, l, steps, T0)!.blockId).toBe('x1')
  })
  it('says who does what', () => {
    const s = withCrew(base(), 3), l = circuit()
    expect(sayTurn(s, currentTurn(s, l, buildSteps(l, s), T0)!)).toBe(`Pat: ${getExercise(IDS[0]).name}. Sam: ${getExercise(IDS[1]).name}. Alex: spot Pat.`)
  })
})

describe('saved data', () => {
  const clean = (s: unknown, more = {}) => sanitizeState({ sessions: { '2026-12-22': s }, ...more })
  it('a running group workout survives a reload', () => {
    const l = circuit()
    let s: SessionLog = { ...startLoop(withCrew(base(), 3), T0), layout: l }
    for (let k = 0; k < 4; k++) s = loopTick(s, buildSteps(l, s), l, s.clock!.endsAt)
    const out = (clean(JSON.parse(JSON.stringify(s))).sessions as Record<string, SessionLog>)['2026-12-22']
    expect(currentTurn(out, l, buildSteps(l, out), T0)).toEqual(currentTurn(s, l, buildSteps(l, s), T0))
    expect(out).toMatchObject({ run: true, clock: { kind: s.clock!.kind } })
    expect(out.exercises.some((e) => e.sets.some((x) => x.auto))).toBe(true)
  })
  it('broken partner data never breaks the owner workout, and old workouts have none', () => {
    for (const crew of [5, { people: 'x' }, { people: [{ id: 'p1', name: 'A' }] }, null]) {
      const out = (clean({ ...base(), crew }).sessions as Record<string, SessionLog>)['2026-12-22']
      expect(out.crew).toBeUndefined(); expect(out.exercises).toHaveLength(4)
    }
    expect((clean(base()).sessions as Record<string, SessionLog>)['2026-12-22']).toEqual(base())
  })
  it('keeps partner weights and the hands-free switch', () => {
    const out = clean(base(), { partners: { Sam: { a: 40, b: 'x' }, Bad: 3 }, prefs: { voice: true, beep: true, startTime: '18:00', cols: [], handsFree: false, crew: ['Sam', 4] } }) as Record<string, unknown>
    expect(out.partners).toEqual({ Sam: { a: 40 } })
    expect(out.prefs).toMatchObject({ handsFree: false, crew: ['Sam'] })
  })
})
