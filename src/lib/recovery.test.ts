import { describe, expect, it } from 'vitest'
import { FEELS, RECOVERY, RECOVERY_MOVES, type Feel } from '../data/recovery'
import { SORE_SPOTS } from '../data/sore'
import { ABS_NAME, absLog, startAbs } from './abs'
import { cleanFeels, feelsOn, isRecovery, lately, mustRest, RECOVERY_NAME, recoveryList, recoveryMoves, recoveryPicks, recoverySecs, recoverySteps, restWords, tapFeel, type Lately, type Person, type RecoveryDay } from './recovery'
import { sanitizeState } from './sanitize'
import type { SessionLog } from './session'
import { activeDays } from './streak'
import { weekCount } from './history'
import { weekArgs } from './weekargs'
import type { ActivityLog } from './week'

const DAY = '2026-12-31', me: Person = { age: 30, injuries: [], gear: [] }, HURT = ['shoulder', 'lower back', 'knee', 'wrist', 'elbow']
const none: Lately = { spots: [], did: [], sore: [] }
const day = (x: Partial<RecoveryDay> = {}, feels: Feel[] = [], spots: never[] | ('chest' | 'quads')[] = []): RecoveryDay => ({ feels: { date: DAY, feels, spots }, lately: none, rest: true, hour: 11, ...x })
const lift = (date: string, exId: string, x: Partial<SessionLog> = {}): Record<string, SessionLog> => ({ [date]: { date, focus: 'Upper', deload: false, startedAt: 1, finishedAt: 2, exercises: [{ exId, range: [6, 10], target: { kg: 40, reps: 8 }, plan: [], first: false, sets: [{ reps: 8, kg: 40, at: 1 }, { reps: 8, kg: 40, at: 2 }] }], ...x } as SessionLog })
const log = (activity: string, date = DAY, x: Partial<ActivityLog> = {}): ActivityLog => ({ id: 'a', date, activity, feel: 'okay', adjust: false, ...x })

describe('recovery options', () => {
  it('only use moves we have, each with steps', () => {
    expect(new Set(RECOVERY.map((o) => o.id)).size).toBe(RECOVERY.length)
    for (const o of RECOVERY) { for (const id of o.moves) expect(RECOVERY_MOVES[id], id).toBeTruthy(); expect(!!o.moves.length, o.id).toBe(!o.mins) }
    for (const [id, m] of Object.entries(RECOVERY_MOVES)) expect(m.steps.length, id).toBeGreaterThanOrEqual(2)
  })
  it('never promise a cure', () => {
    const words = [...RECOVERY.flatMap((o) => [o.name, o.why, o.how ?? '']), ...Object.values(RECOVERY_MOVES).flatMap((m) => m.steps)].join(' ')
    expect(words).not.toMatch(/cure|heal|treat|fix|faster/i)
  })
  it('leave out what an injury rules out, and there is always something left', () => {
    for (const inj of [...HURT.map((x) => [x]), HURT]) for (const age of [13, 16, 30]) {
      const p = { ...me, age, injuries: inj }, list = recoveryList(p)
      for (const o of list) for (const id of recoveryMoves(o, p)) expect(RECOVERY_MOVES[id].avoid.some((x) => inj.includes(x)), `${o.id} ${id}`).toBe(false)
      expect(recoveryPicks(p, day()).length).toBeGreaterThanOrEqual(3)
      for (const f of Object.keys(FEELS) as Feel[]) for (const { o } of recoveryPicks(p, day({}, [f]))) expect(recoverySecs(o, p)).toBeGreaterThan(60)
    }
  })
  it('offer a ride or a swim only with a bike or a pool', () => {
    const ids = (gear: Person['gear']) => recoveryList({ ...me, gear }).map((o) => o.id)
    expect(ids([])).not.toContain('swim'); expect(ids([])).not.toContain('ride'); expect(ids([])).toContain('walk')
    expect(ids(['pool', 'bike'])).toEqual(expect.arrayContaining(['swim', 'ride']))
  })
  it('hold both sides, and shorter under 14', () => {
    expect(recoverySteps(['st-quads'], 30).map((s) => [s.side, s.work])).toEqual([[0, 30], [1, 30]])
    expect(recoverySteps(['st-quads'], 13)[0].work).toBe(20)
    expect(recoverySteps(['belly'], 30)[0].work).toBe(300)
  })
})

describe('what they did lately', () => {
  it('reads the last 3 days, and not older ones', () => {
    const s = lately({ sessions: { ...lift('2026-12-30', 'bench-press', { sore: ['chest'] }), ...lift('2026-12-28', 'barbell-squat') }, logs: [] }, DAY)
    expect(s.spots[0]).toBe('chest'); expect(s.spots).not.toContain('quads'); expect(s.sore).toEqual(['chest']); expect(s.did).toEqual(['Upper workout'])
  })
  it('counts sports, lifts they logged and abs, and guesses nothing about others', () => {
    const of = (l: ActivityLog) => lately({ sessions: {}, logs: [l] }, DAY).spots
    expect(of(log('running'))).toContain('calves'); expect(of(log('Swimming'))).toContain('shoulders'); expect(of(log(ABS_NAME))).toEqual(['abs'])
    expect(of(log('Lifting', DAY, { lift: { what: 'Pull', groups: ['pull'] } }))).toContain('upper-back')
    expect(of(log('chess'))).toEqual([]); expect(of(log(RECOVERY_NAME))).toEqual([])
  })
})

describe('recommended', () => {
  const late: Lately = { spots: ['chest', 'shoulders', 'arms', 'abs'], did: ['Upper workout'], sore: [] }
  it('without an answer goes by the last workouts', () => {
    const [a] = recoveryPicks(me, day({ lately: late }))
    expect(a.o.id).toBe('recent'); expect(a.why).toContain('upper workout'); expect(a.why).toContain('chest, shoulders and arms'); expect(a.o.moves).toContain('st-chest')
  })
  it('what feels off comes first', () => {
    expect(recoveryPicks(me, day({ lately: late }, ['stressed']))[0].o.id).toBe('breathe')
    expect(recoveryPicks(me, day({ lately: late }, ['stiff']))[0].o.id).toBe('loosen')
    expect(recoveryPicks(me, day({ lately: late }, ['sore'], ['quads']))[0].o.moves).toContain('st-quads')
    expect(recoveryPicks(me, day({ lately: { ...late, sore: ['chest'] } }))[0].o.id).toBe('sore')
  })
  it('is 3 or 4 different ones, whatever they tap', () => {
    const all = (Object.keys(FEELS) as Feel[]).filter((f) => f !== 'pain' && f !== 'sick')
    for (let n = 0; n < 2 ** all.length; n++) for (const hour of [8, 21]) for (const l of [none, late]) {
      const ids = recoveryPicks(me, day({ lately: l, hour }, all.filter((_, i) => n & (1 << i)))).map((x) => x.o.id)
      expect(ids.length).toBeGreaterThanOrEqual(3); expect(ids.length).toBeLessThanOrEqual(4); expect(new Set(ids).size).toBe(ids.length)
    }
  })
  it('pain or being sick means rest, with nothing to start', () => {
    for (const f of ['pain', 'sick'] as const) {
      expect(recoveryPicks(me, day({ lately: late }, [f, 'stiff']))).toEqual([]); expect(mustRest(day({}, ['stiff', f]).feels)).toBe(f)
      expect(restWords(f, 15).lines.join(' ')).toMatch(/parent/); expect(restWords(f, 30).lines.join(' ')).toMatch(/doctor/)
    }
  })
})

describe('saved', () => {
  it('is in the log, counts for the streak, and never for the week', () => {
    const now = new Date('2026-12-31T10:00:00').getTime(), run = startAbs('Loosen up', recoverySteps(['cat-cow', 'belly'], 30), now)
    const l = { ...absLog(run, now + 9e5, RECOVERY_NAME)!, id: `${now.toString(36)}abcd` }
    expect(l.activity).toBe(RECOVERY_NAME); expect(isRecovery(l)).toBe(true)
    expect(weekCount({ sessions: {}, logs: [l] }, '2026-12-28')).toBe(0)
    expect(weekArgs({ logs: [l], weeks: {}, moves: {}, sessions: {} }, '2026-12-28').logs).toEqual([])
    expect([...activeDays({ sessions: {}, logs: [l], food: { days: {} }, checks: {}, planner: {} })]).toEqual([DAY])
    expect(sanitizeState({ recovery: JSON.parse(JSON.stringify(run)) }).recovery).toEqual(run)
    expect('recovery' in sanitizeState({ recovery: { ...run, steps: [{ id: 'plank', work: 9, rest: 9 }] } })).toBe(false)
  })
  it('keeps what feels off for that day only, and drops odd data', () => {
    const f = tapFeel(feelsOn(undefined, DAY), 'sore')
    expect(tapFeel({ ...f, spots: ['chest'] }, 'sore')).toEqual({ date: DAY, feels: [], spots: [] })
    expect(feelsOn(f, DAY).feels).toEqual(['sore']); expect(feelsOn(f, '2027-01-01').feels).toEqual([])
    expect(cleanFeels({ date: DAY, feels: ['sore', 'x'], spots: ['chest', 'tail'] })).toEqual({ date: DAY, feels: ['sore'], spots: ['chest'] })
    for (const v of [null, 'x', { date: 3 }]) expect(cleanFeels(v)).toBeUndefined()
    expect(SORE_SPOTS.length).toBeGreaterThan(0)
  })
})
