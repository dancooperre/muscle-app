import { describe, expect, it } from 'vitest'
import { ABS, ABS_MOVES, ABS_SOURCES, type AbsHard } from '../data/abs'
import { EXERCISE_BY_ID, needsOf } from '../data/exercises'
import { ABS_NAME, READY, ROUNDS, ROUND_REST, absAt, absPlace, absLevel, absList, absLog, absPool, absSteps, absToday, awayAbs, backAbs, cleanAbs, cleanAbsPrefs, isAbs, movesOf, pauseAbs, paces, resumeAbs, skipAbs, startAbs, surprise, workDone } from './abs'
import { weekCount } from './history'
import { sanitizeState as sanitize } from './sanitize'
import { activeDays } from './streak'
import { usable } from './program'
import { weekArgs } from './weekargs'

const body = { equipment: [], gear: [], injuries: [] as string[] }
const HARD: AbsHard[] = [1, 2, 3], NOW = new Date('2026-12-25T10:00:00').getTime()

describe('the moves', () => {
  it('are all in the library, need no equipment, and have a source and an easier move that is really easier or as easy', () => {
    for (const [id, m] of Object.entries(ABS_MOVES)) {
      expect(EXERCISE_BY_ID[id], id).toBeDefined()
      expect(needsOf(EXERCISE_BY_ID[id]), id).toEqual([])
      expect(ABS_SOURCES[m.from], id).toBeDefined()
      if (m.easy) expect(ABS_MOVES[m.easy].hard, id).toBeLessThanOrEqual(m.hard)
      if (m.hard > 1) expect(m.easy, id).toBeDefined()
    }
    for (const id of ['hollow-hold', 'crunch', 'bicycle-crunch', 'plank', 'high-plank']) expect(ABS_MOVES[id], id).toBeDefined() // what Dan asked for
  })
  it('workouts use known moves, each once, and name where they come from', () => {
    for (const w of ABS) { expect(new Set(w.moves).size, w.id).toBe(w.moves.length); expect(w.from.length, w.id).toBeGreaterThan(0); for (const m of w.moves) expect(ABS_MOVES[m], m).toBeDefined() }
  })
  it('every workout fits every level and every sore spot, with at least three moves and no doubles', () => {
    const spots = [[], ['lower back'], ['shoulder'], ['wrist'], ['knee'], ['elbow'], ['shoulder', 'lower back', 'knee', 'wrist', 'elbow']]
    for (const injuries of spots) for (const hard of HARD) for (const w of absList(3, hard, { ...body, injuries })) {
      const m = movesOf(w, hard, { ...body, injuries })
      expect(m.length, `${w.id} ${injuries}`).toBeGreaterThanOrEqual(3)
      expect(new Set(m).size).toBe(m.length)
      for (const id of m) { expect(ABS_MOVES[id].hard).toBeLessThanOrEqual(hard); expect(usable(EXERCISE_BY_ID[id], { ...body, injuries })).toBe(true) }
    }
  })
})

describe('the pick', () => {
  it('fits the level, and under 14 never gets the hard ones', () => {
    expect(absLevel({ age: 30, level: 'new' })).toBe(1)
    expect(absLevel({ age: 30, level: 'advanced' })).toBe(3)
    expect(absLevel({ age: 12, level: 'advanced' })).toBe(1)
    expect(absLevel({ age: 12, level: 'advanced' }, 3)).toBe(1)
    expect(absLevel({ age: 30, level: 'new' }, 3)).toBe(3)
    expect(paces({ age: 12 })).toEqual([1, 2])
  })
  it('is another one every time, and nobody with some training starts on the easiest', () => {
    const ids = Array.from({ length: 10 }, (_, n) => absToday(n, 3, body).id)
    expect(new Set(ids).size).toBe(10)
    expect(ids[0]).toBe('classic')
    expect(absToday(0, 1, body).id).toBe('basics')
  })
  it('a surprise is the same list while they look at it, another one next time, and has every kind', () => {
    expect(surprise(4, 3, body)).toEqual(surprise(4, 3, body))
    expect(new Set(Array.from({ length: 12 }, (_, n) => surprise(n, 3, body).moves.join())).size).toBeGreaterThan(8)
    expect(new Set(surprise(1, 2, body).moves.map((m) => ABS_MOVES[m].kind)).size).toBe(5)
  })
})

describe('the clock', () => {
  const run = startAbs('Test', absSteps(['plank', 'side-plank', 'crunch'], 2), NOW), at = (s: number) => NOW + s * 1000
  it('does every move once, rests, and goes back to the top, 3 rounds in all', () => {
    for (const hard of HARD) for (const w of absList(2, hard, body)) {
      const moves = movesOf(w, hard, body), s = absSteps(moves, hard)
      for (let round = 1; round <= ROUNDS; round++) {
        const r = s.filter((x) => x.round === round)
        expect(r.filter((x) => x.side !== 1).map((x) => x.id), w.id).toEqual(moves)
        expect(r.filter((x) => x.side === 0).length).toBe(r.filter((x) => x.side === 1).length)
        expect(r[0].rest).toBe(round === 1 ? READY : ROUND_REST)
        expect(r.slice(1).every((x) => x.rest < ROUND_REST)).toBe(true)
      }
      expect(s.every((x) => x.round! <= ROUNDS)).toBe(true)
    }
    expect(absSteps([], 1)).toEqual([])
  })
  it('knows the round and the move, with both sides as one move', () => {
    expect(run.steps.map((_, i) => absPlace(run.steps, i)!).map((p) => `${p.round}.${p.move}`).join(' ')).toBe('1.1 1.2 1.2 1.3 2.1 2.2 2.2 2.3 3.1 3.2 3.2 3.3')
    expect(absPlace(run.steps, 0)).toMatchObject({ rounds: 3, moves: 3 })
    expect(absPlace([{ id: 'plank', work: 20, rest: 10 }], 0)).toBeUndefined() // started before the update
  })
  it('goes get ready, work, rest, switch sides', () => {
    expect(absAt(run, at(0))).toEqual({ i: 0, phase: 'ready', left: READY, of: READY })
    expect(absAt(run, at(10))).toMatchObject({ i: 0, phase: 'work', left: 30 })
    expect(absAt(run, at(40))).toMatchObject({ i: 1, phase: 'rest', left: 15 })
    expect(absAt(run, at(75))).toMatchObject({ i: 2, phase: 'switch', left: 5 })
    expect(absAt(run, at(1000))).toBeUndefined()
  })
  it('pause, skip and back', () => {
    const p = pauseAbs(run, at(20))
    expect(absAt(p, at(500))).toMatchObject({ i: 0, phase: 'work', left: 20 })
    expect(absAt(resumeAbs(p, at(500)), at(505))).toMatchObject({ i: 0, left: 15 })
    const s = skipAbs(run, at(3)) // skip the get ready
    expect(absAt(s, at(3))).toMatchObject({ i: 0, phase: 'work', left: 30 })
    expect(absAt(skipAbs(s, at(3)), at(3))).toMatchObject({ i: 1, phase: 'rest' })
    expect(absAt(backAbs(run, at(45)), at(45))).toMatchObject({ i: 0, phase: 'ready' })
    expect(absAt(backAbs(run, at(65)), at(65))).toMatchObject({ i: 1, phase: 'work', left: 20 })
  })
  it('an app that was closed stops where they left, and logs nothing they did not do', () => {
    const seen = { ...run, seen: at(20) }
    expect(awayAbs(seen, at(23))).toBe(seen)
    const back = awayAbs(seen, at(900))
    expect(absAt(back, at(900))).toMatchObject({ i: 0, left: 20 })
    expect(absLog(back, at(900))).toBeUndefined()
  })
  it('skipping everything is no workout, and doing it is', () => {
    let r = run
    for (let n = 0; n < 40; n++) r = skipAbs(r, at(1))
    expect(workDone(r, at(1))).toBe(0)
    expect(absLog(r, at(1))).toBeUndefined()
    expect(absLog(run, at(400))).toEqual({ date: '2026-12-25', activity: ABS_NAME, mins: 7, feel: 'okay', adjust: false })
  })
})

describe('saved', () => {
  it('is an extra: it keeps the streak and never changes the week', () => {
    const log = { ...absLog(startAbs('x', absSteps(['plank'], 1), NOW), NOW + 9e5)!, id: `${NOW.toString(36)}abcd` }
    expect(isAbs(log)).toBe(true)
    expect(weekCount({ sessions: {}, logs: [log] }, '2026-12-21')).toBe(0)
    expect(weekArgs({ logs: [log], weeks: {}, moves: {}, sessions: {} }, '2026-12-21').logs).toEqual([])
    expect([...activeDays({ sessions: {}, logs: [log], food: { days: {} }, checks: {}, planner: {} })]).toEqual(['2026-12-25'])
  })
  it('survives a reload, and a damaged one is dropped', () => {
    const run = { ...startAbs('Test', absSteps(['side-plank'], 1), NOW), cut: [3, 4] as [number, number] }
    expect(cleanAbs(JSON.parse(JSON.stringify(run)))).toEqual(run)
    expect(cleanAbs({ ...run, steps: [{ id: 'nope', work: 1, rest: 1 }] })).toBeUndefined()
    expect(cleanAbs('x')).toBeUndefined()
    expect(cleanAbsPrefs({ count: 4, pace: 9 })).toEqual({ count: 4 })
    expect(cleanAbsPrefs({ mins: 8 })).toBeUndefined() // from before there were rounds
    expect(sanitize({ profile: {}, abs: { name: 4 } })).not.toHaveProperty('abs')
  })
  it('there is always enough to pick from', () => { for (const h of HARD) expect(absPool(h, body).length).toBeGreaterThanOrEqual(12) })
})
