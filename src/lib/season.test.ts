import { describe, expect, it } from 'vitest'
import { DRILLS, drillsFor } from '../data/drills'
import { getExercise } from '../data/exercises'
import { FOR_SPORT, TESTS, testOf } from '../data/tests'
import { SPORTS } from '../data/sports'
import { blocksFor, cleanFull, liftText, sizeGoal, weightOn, workWeek, type WorkSource } from './fullplan'
import { addResult, adviceOf, aimFor, behindOf, cleanResults, compared, dropResult, example, readResult, showResult, standing, testsFor, timedBy } from './results'
import { extrasFor, foodFor, phaseOf, plusDays, preWeek, seasonDue, switchSeason, volumeFor, type Phase } from './season'
import { cleanSport, knownAs, sportFocus, sportWork } from './sportplan'
import type { Profile } from './types'

const today = '2026-12-23'
const sport = { id: 'football', pos: 'lb', on: true, season: 'off' as const }
const p = { sex: 'male', age: 20, weightKg: 80, heightCm: 180, level: 'intermediate', goal: 'lean', focus: 'both', daysPerWeek: 4, days: [1, 2, 4, 5], sessionMins: 60, equipment: ['barbell', 'dumbbells', 'machines', 'cables', 'pullup'], injuries: [], allergies: [], platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [5, 10, 15, 20, 25, 30], sport } as unknown as Profile
const src = { planner: { times: {}, slots: {}, asked: {} }, swaps: {}, progress: {}, units: 'imperial', rotate: true, moves: {}, logs: [], activities: [], prefs: {}, weeks: {}, sessions: {}, tuning: { kcal: 0 }, availability: {}, dayModes: {}, dayMins: {} } as unknown as WorkSource

describe('seasons', () => {
  it('has a getting ready phase in the last 6 weeks, and asks on the day itself', () => {
    expect(phaseOf({ season: 'off' }, today)).toBe('off')
    expect(phaseOf({ season: 'off', turn: plusDays(today, 43) }, today)).toBe('off')
    expect(phaseOf({ season: 'off', turn: plusDays(today, 42) }, today)).toBe('pre')
    expect(phaseOf({ season: 'in', turn: plusDays(today, 10) }, today)).toBe('in')
    expect([42, 35, 1].map((n) => preWeek({ season: 'off', turn: plusDays(today, n) }, today))).toEqual([1, 2, 6])
    const due = { season: 'off' as const, turn: today }
    expect(seasonDue(due, today)).toBe(true); expect(phaseOf(due, today)).not.toBe('in')
    expect(phaseOf(null, today)).toBeUndefined()
  })
  it('changes the amount of work only for people who said yes, and not for beginners, children or fat loss', () => {
    expect(volumeFor(p, today)).toBe('more')
    expect(volumeFor({ ...p, sport: { ...sport, season: 'in' } }, today)).toBe('less')
    for (const x of [{ sport: { ...sport, on: false } }, { level: 'new' }, { age: 13 }, { goal: 'cut' }]) expect(volumeFor({ ...p, ...x } as Profile, today)).toBeUndefined()
  })
  it('gives every position a rest day and something to do, with no numbers on food under 18', () => {
    for (const s of SPORTS) for (const x of s.positions) for (const phase of ['off', 'pre', 'in'] as Phase[]) for (const age of [12, 15, 30]) {
      const q = { ...p, age, sport: { id: s.id, pos: x.id, on: true } }, ids = extrasFor(q, phase, { units: 'imperial' }).map((e) => e.id)
      expect(ids).toContain('run'); expect(ids).toContain('rest')
      if (age < 18) expect(foodFor(q, phase, true).join(' ')).not.toMatch(/\d+ g\b|kcal|calorie/)
    }
  })
  it('switches in one tap, and tapping back brings a coming date back', () => {
    const turn = plusDays(today, 60), was = { ...sport, turn }, now = switchSeason(was, 'in', undefined, today)
    expect(now).toEqual({ ...sport, season: 'in', turn: undefined }); expect(volumeFor({ ...p, sport: now }, today)).toBe('less')
    expect(switchSeason(now, 'off', turn, today)).toEqual(was); expect(switchSeason(now, 'off', today, today).turn).toBeUndefined()
  })
  it('keeps only a real season and day', () => {
    expect(cleanSport({ ...sport, turn: '2027-08-20' })).toEqual({ ...sport, turn: '2027-08-20' })
    expect(cleanSport({ ...sport, season: 'x', turn: '2027-08-20' })).toEqual({ id: 'football', pos: 'lb', on: true })
    expect(cleanSport({ ...sport, turn: 'soon' })).toEqual(sport)
  })
})

describe('sport test results', () => {
  it('reads what people type and refuses what can not be right', () => {
    const dash = testOf('dash40')
    expect(readResult(dash, '5,1', 'imperial')).toBe(5.1)
    for (const x of ['', '0', '51', 'fast', '-5']) expect(readResult(dash, x, 'imperial')).toBeUndefined()
    expect(readResult(testOf('mile'), '7:30', 'imperial')).toBe(450)
    expect(readResult(testOf('vertical'), '20', 'imperial')).toBeCloseTo(50.8)
    for (const t of TESTS) for (const u of ['imperial', 'metric'] as const) expect(readResult(t, example(t, u), u), t.id).toBeDefined()
  })
  it('never mixes a stopwatch with an electronic timer, and calls small differences the same', () => {
    let r = addResult({}, 'dash40', { d: '2026-10-01', v: 5.1, hand: true })
    r = addResult(r, 'dash40', { d: '2026-11-01', v: 5.3 })
    expect(standing('dash40', r.dash40)!.first).toBeUndefined()
    r = addResult(r, 'dash40', { d: '2026-12-01', v: 5.0, hand: true })
    expect(standing('dash40', r.dash40)).toMatchObject({ change: 'same', best: { v: 5 } })
    r = addResult(r, 'dash40', { d: '2026-12-20', v: 4.9, hand: true })
    expect(standing('dash40', r.dash40)!.change).toBe('better')
    expect(aimFor('dash40', { d: today, v: 5 })).toEqual([4.85, 4.95])
    for (const x of [...r.dash40!]) r = dropResult(r, 'dash40', x)
    expect(r).toEqual({})
  })
  it('compares only with the group that was tested', () => {
    const r = { d: today, v: 5, hand: true }
    expect(compared(p, 'dash40', r)!.v).toBe(5.25)
    expect(compared({ ...p, sex: 'female' }, 'dash40', r)).toBeUndefined(); expect(compared(p, 'shuttle', { d: today, v: 4.5, hand: true })).toBeUndefined()
    expect(compared({ ...p, age: 16 }, 'dash40', { ...r, v: 6 })!.level).toBe('older')
    expect(behindOf({ ...p, age: 16 }, { dash40: [{ ...r, v: 6 }] }).size).toBe(0); expect(behindOf(p, { dash40: [{ ...r, v: 6 }] }).size).toBe(1)
    expect(compared({ ...p, age: 13 }, 'dash40', r)).toBeUndefined()
  })
  it('throws away broken saved results', () => {
    expect(cleanResults({ dash40: [{ d: today, v: 5 }, { d: 'x', v: 5 }, { d: today, v: 500 }, null], nope: [{ d: today, v: 1 }] })).toEqual({ dash40: [{ d: today, v: 5 }] })
    expect(cleanResults('x')).toEqual({})
    expect(cleanFull({ since: today, kg: 80 })).toEqual({ since: today, kg: 80 }); expect(cleanFull({ since: today, kg: 'x' })).toBeUndefined()
  })
})

describe('what the times say to put first', () => {
  const r = (v: number, hand = false) => [{ d: today, v, ...(hand ? { hand: true } : {}) }]
  const as = (id: string, pos: string, x: Partial<Profile> = {}) => ({ ...p, ...x, sport: { id, pos, on: true, season: 'off' as const } }) as Profile
  const days = (q: Profile, id: string, phase: Phase = 'off') => extrasFor(q, phase, { units: 'imperial', behind: behindOf(q, {}) }).find((e) => e.id === id)?.times

  it('every sport has its own tests, a workout for each, and no test or sport without a name', () => {
    for (const s of SPORTS) for (const x of s.positions) {
      const ids = testsFor({ id: s.id, pos: x.id, on: true }, {}); expect(ids.length, s.id).toBeGreaterThan(1)
      for (const id of ids) expect(testOf(id), id).toBeDefined()
      if (s.id !== 'other') expect(drillsFor(s.id, x.id, x.like).run, `${s.id} ${x.id}`).toBeDefined()
    }
    expect(testsFor(as('football', 'lb').sport, {})[0]).toBe('dash40'); expect(testsFor(as('xc', 'run').sport, {}).slice(0, 3)).toEqual(['mile', 'm3200', 'k5'])
    expect(testsFor(as('basketball', 'guard').sport, {})).toContain('lines'); expect(testsFor(as('track', 'sprint').sport, {}).slice(0, 3)).toEqual(['m100', 'm200', 'm400'])
    const known = new Set(TESTS.map((t) => t.id)); for (const l of Object.values(FOR_SPORT)) for (const id of l) expect(known.has(id)).toBe(true)
    for (const k of Object.keys({ ...FOR_SPORT, ...DRILLS })) { const [s, pos] = k.split(':'), x = SPORTS.find((y) => y.id === s); expect(x, k).toBeDefined(); if (pos) expect(x!.positions.some((y) => y.id === pos), k).toBe(true) }
  })
  it('slow sprints mean speed, a slow run means stamina, good times mean muscle', () => {
    const q = as('track', 'sprint', { age: 16 })
    expect(adviceOf(q, { m100: r(12.4) })!.lead).toBe('speed'); expect(adviceOf(q, { m100: r(11) })!.lead).toBe('muscle')
    expect(adviceOf(as('xc', 'run', { age: 16 }), { mile: r(330) })!.lead).toBe('stamina')
    // both behind: 1% in a sprint counts like 3% in a run, times what the position needs
    expect(adviceOf(as('soccer', 'st', { age: 16 }), { sprint10: r(2.1), mile: r(520) })!.lead).toBe('speed')
    expect(adviceOf(as('soccer', 'cm', { age: 16 }), { sprint10: r(1.92), mile: r(700) })!.lead).toBe('stamina')
  })
  it('gives no advice without a fair comparison, under 14, or from grown players', () => {
    expect(adviceOf(as('lacrosse', 'm'), { sprint30: r(5.4) })).toBeUndefined()
    expect(adviceOf(as('track', 'sprint', { age: 13 }), { m100: r(14) })).toBeUndefined()
    expect(adviceOf(as('football', 'lb', { age: 16 }), { dash40: r(5.6) })).toBeUndefined()
    expect(adviceOf(as('football', 'lb'), {})).toBeUndefined(); expect(adviceOf({ ...p, sport: null }, { dash40: r(5) })).toBeUndefined()
    expect(adviceOf(as('track', 'sprint', { age: 45 }), { m100: r(14) })).toBeUndefined()
    // a mile says nothing about a sprinter, unless it is only about health
    expect(compared(as('track', 'sprint', { age: 16 }), 'mile', r(400)[0])!.usual.kind).toBe('zone')
    // a line drill depends on the length of the court, so it is never compared
    expect(compared(as('basketball', 'guard', { age: 16 }), 'lines', r(33)[0])).toBeUndefined()
  })
  it('a stopwatch gets the known difference, a long run none, and a test we do not know is not compared', () => {
    const q = as('track', 'sprint', { age: 16 })
    expect(compared(q, 'm100', r(11, true)[0])).toMatchObject({ v: 11.24, level: 'below' }); expect(compared(q, 'm100', r(11)[0])).toMatchObject({ v: 11, level: 'there' })
    expect(compared(as('xc', 'run', { age: 16 }), 'mile', r(270, true)[0])).toMatchObject({ v: 270, level: 'there' })
    const w = as('lacrosse', 'm', { sex: 'female' }); expect(compared(w, 'sprint30', r(4.9, true)[0])).toBeUndefined(); expect(compared(w, 'sprint30', r(4.9)[0])!.level).toBe('there')
    // that study used a stopwatch itself
    const g = as('basketball', 'guard'); expect(compared(g, 'lane', r(10.1)[0])).toBeUndefined(); expect(compared(g, 'lane', r(10.1, true)[0])!.v).toBe(10.1)
    expect(timedBy(testOf('m100'), r(11, true)[0])).toBe('stopwatch'); expect(timedBy(testOf('k5'), r(1500)[0])).toBe('lasers'); expect(timedBy(testOf('broad'), r(200)[0])).toBeUndefined()
  })
  it('reads and shows longer sprints both ways', () => {
    const t = testOf('m400'); for (const x of ['62.5', '1:02.5', '1:02,50']) expect(readResult(t, x, 'metric')).toBe(62.5)
    expect(showResult(t, 62.5, 'metric')).toBe('1:02.50'); expect(showResult(t, 59.999, 'metric')).toBe('1:00.00'); expect(showResult(t, 58.1, 'metric')).toBe('58.10 s')
  })
  it('speed first gives legs the extra sets and more sprints, muscle first makes room for lifting', () => {
    const led = (lead: 'speed' | 'stamina' | 'muscle', x: Partial<Profile> = {}) => ({ ...p, ...x, sport: { ...sport, lead } }) as Profile
    expect(sportFocus(led('speed'))).toBe('lower'); expect(sportFocus(led('speed', { focus: 'upper' }))).toBe('upper'); expect(sportFocus(led('muscle'))).toBe('both')
    expect(sportFocus({ ...led('speed'), sport: { ...sport, on: false, lead: 'speed' } })).toBe('both')
    expect(sportWork(led('speed'))!.slice(0, 4)).toEqual(['legCurl', 'glute', 'lunge', 'calf']); expect(sportWork(led('speed'))).toEqual(expect.arrayContaining(['traps', 'core']))
    expect(days(led('speed'), 'speed')).toBe('Twice a week'); expect(days(led('muscle'), 'speed')).toBe('Once a week'); expect(days({ ...p, sport: { ...as('football', 'wr').sport!, lead: 'muscle' } }, 'speed')).toBe('Once a week')
    expect(days(led('stamina'), 'run')).toBe('Twice a week'); expect(volumeFor(led('stamina'), today)).toBeUndefined(); expect(volumeFor(led('muscle'), today)).toBe('more')
    expect(days(led('speed', { age: 13 }), 'speed')).toBe('Once a week')
    const n = (q: Profile) => workWeek(q, src, 'off', today).reduce((a, d) => a + d.list.reduce((b, x) => b + (getExercise(x.exId).region === 'lower' ? x.sets.length : 0), 0), 0)
    expect(n(led('speed'))).toBeGreaterThan(n(led('muscle')))
    expect(workWeek(led('speed'), src, 'off', today).map((d) => d.name)).toEqual(workWeek(p, src, 'off', today).map((d) => d.name))
  })
  it('the hard workout of a sport never lands on an easy day or on a child', () => {
    const run = (q: Profile, phase: Phase) => extrasFor(q, phase, { units: 'imperial' }).find((e) => e.id === 'run')!.drill?.name
    const g = as('basketball', 'guard')
    expect(run(g, 'off')).toBeUndefined(); expect(run(g, 'pre')).toBe('Down and backs'); expect(run({ ...g, age: 13 }, 'pre')).toBeUndefined()
    expect(run({ ...g, sport: { ...g.sport!, lead: 'stamina' } }, 'off')).toBe('Down and backs'); expect(run(as('xc', 'run'), 'off')).toBeUndefined()
  })
  it('swimmers, riders and rowers sprint in their own sport', () => {
    expect(extrasFor(as('swimming', 'short'), 'off', { units: 'imperial' }).find((e) => e.id === 'speed')!.how).toMatch(/swims/)
    expect(extrasFor(as('rowing', 'rower'), 'off', { units: 'imperial' }).map((e) => e.title)).toContain('Stamina')
  })
  it('knows a sport by the words people type, and keeps the choice', () => {
    expect(knownAs(' Softball ')!.id).toBe('softball'); expect(knownAs('lacrosse')!.id).toBe('lacrosse'); expect(knownAs('Pickleball')!.id).toBe('pickleball'); expect(knownAs('quidditch')).toBeUndefined(); expect(knownAs('go')).toBeUndefined()
    const words = SPORTS.flatMap((s) => s.also ?? []); expect(new Set(words).size).toBe(words.length); for (const w of words) expect(w).toBe(w.toLowerCase())
    expect(cleanSport({ ...sport, lead: 'speed' })).toEqual({ ...sport, lead: 'speed' }); expect(cleanSport({ ...sport, lead: 'fat' })).toEqual(sport)
  })
})

describe('the full plan', () => {
  it('runs from off season to getting ready to the season, without a gap', () => {
    const turn = plusDays(today, 100), b = blocksFor({ ...sport, turn }, today)
    expect(b.map((x) => x.phase)).toEqual(['off', 'pre', 'in'])
    expect(b[0].from).toBe(today); expect(b[2].from).toBe(turn)
    for (let i = 1; i < b.length; i++) expect(b[i].from).toBe(b[i - 1].to)
    expect(blocksFor({ ...sport, season: 'in', turn }, today).map((x) => x.phase)).toEqual(['in', 'off'])
    expect(blocksFor(null, today)).toHaveLength(1)
  })
  it('keeps the same days in every season, with less lifting in season', () => {
    const [off, pre, inn] = (['off', 'pre', 'in'] as Phase[]).map((x) => workWeek(p, src, x, today))
    const sets = (w: typeof off) => w.reduce((n, d) => n + d.list.reduce((a, x) => a + x.sets.length, 0), 0)
    expect(off).toHaveLength(4)
    expect(inn.map((d) => d.name)).toEqual(off.map((d) => d.name)); expect(pre.map((d) => d.title)).toEqual(off.map((d) => d.title))
    expect(sets(inn)).toBeLessThan(sets(pre)); expect(sets(pre)).toBeLessThanOrEqual(sets(off))
    expect(inn.every((d) => d.list.length >= 3 && d.list.every((x) => x.sets.length <= 2))).toBe(true)
    expect(liftText(off[0].list[0])).toMatch(/, \d sets of \d+ to \d+/)
  })
  it('never shows a weight to reach under 18', () => {
    expect(weightOn({ ...p, age: 17 }, today, plusDays(today, 84))).toBeUndefined(); expect(sizeGoal({ ...p, age: 17 })).toBeUndefined()
    const [a, b] = weightOn(p, today, plusDays(today, 84))!
    expect(a).toBeGreaterThan(80); expect(b).toBeGreaterThan(a); expect(b).toBeLessThan(88)
  })
})
