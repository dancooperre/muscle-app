import { describe, expect, it } from 'vitest'
import { EXERCISES, getExercise } from '../data/exercises'
import { acceptPush, applyPushSet, inTwoWeeks, pushOffers, pushSetFor, rememberSets, suggestSets, undoPush, withSuggestion, type PushCtx, type PushSetCtx } from './coach'
import { MACHINE_IDS } from '../data/gear'
import { fixWorkout, targetAfter } from './fix'
import { isLoadable, loadableFor, type Loadout } from './loading'
import { alternatives, generateSession, plan, rangeFor, type GenProfile } from './program'
import { groupUp } from './rotation'
import { sanitizeState } from './sanitize'
import { finishSession, logSet, rateExercise, restAfter, undoSet, startSession, toLog, type ExerciseLog, type SessionLog } from './session'
import { aloneSwap, barsTip, effortText, needsSpot, spotExercise, spotOf, swapFirst } from './spot'
import { MAIN_LIFTS, countText, isMain } from '../data/mainlifts'
import { liftHistory } from './records'
import { answerFelt, answerTry, applyMax, buildTest, cancelTest, estimateMax, needsAdult, isHeavyPick, learnMax, pickTests, startFromMax, testQuestion, testWeekOn, waitsForHelp, type TestCtx } from './strength'
import type { GearId } from '../data/gear'
import type { Level } from './types'
import { kgToLb, lbToKg } from './units'

const lb = (n: number) => lbToKg(n)
const plates = [2.5, 5, 10, 25, 35, 45].map(lb)
const loadout: Loadout = { units: 'imperial', platesKg: plates, dumbbellsKg: Array.from({ length: 20 }, (_, i) => lb((i + 1) * 5)), kettlebellsKg: [] }
const loadable = (id: string) => loadableFor(getExercise(id).equipment, loadout)
const gear: GearId[] = ['barbell', 'dumbbells', 'flat-bench', 'adj-bench', 'rack', ...MACHINE_IDS, 'cables', 'pullup']
const gp = (over: Partial<GenProfile> = {}): GenProfile => ({ sex: 'male', weightKg: 80, level: 'intermediate', focus: 'both', equipment: ['barbell', 'dumbbells', 'machines', 'cables', 'pullup'], gear, injuries: [], sessionMins: 60, ...over })
const ex = (id: string, kg: number, reps = 6, p = gp()): ExerciseLog => toLog(plan(getExercise(id), p, { focus: 'Upper', loadout, progress: { [id]: { kg, reps } } }))
const one = (e: ExerciseLog, date = '2026-12-21'): SessionLog => ({ ...startSession(date, 'Upper', [], false, 0), exercises: [e] })
const DATE = '2026-12-22'
const tctx = (over: Partial<TestCtx> = {}): TestCtx => ({ strength: { since: '2026-12-21' }, maxes: {}, level: 'intermediate', age: 30, injuries: [], date: DATE, easyDay: false, loadable, ...over })
const pounds = (kg: number) => Math.round(kgToLb(kg) * 10) / 10

describe('spotter tags and weights', () => {
  it('every exercise says who helps', () => {
    for (const e of EXERCISES) expect(['spotter', 'safety', 'none'], e.id).toContain(e.spot)
    for (const id of ['bench-press', 'incline-bench-press', 'db-bench-press', 'incline-db-press', 'overhead-press', 'db-shoulder-press', 'skull-crusher']) expect(spotOf(id)).toBe('spotter')
    expect(spotOf('back-squat')).toBe('safety')
  })
  it('never suggests a spotter for a deadlift', () => {
    expect(spotOf('deadlift')).toBe('none')
    expect(effortText('deadlift', 'spotter')).toBe("Put the bar down if you can't finish.")
  })
  it('alone, a barbell press is about 5% lighter, loadable, and the saved target is kept', () => {
    const e = spotExercise(ex('bench-press', lb(200)), 'neither', loadable('bench-press'))
    expect(pounds(e.target.kg)).toBe(190)
    expect(e.plan.every((p) => p.kg === e.target.kg)).toBe(true)
    expect(pounds(e.base!.kg)).toBe(200)
    expect(isLoadable(loadable('bench-press'), e.target.kg)).toBe(true)
  })
  it('a spotter or safety bars keep the normal weight, and changing the answer puts it back', () => {
    const e = ex('bench-press', lb(200))
    expect(spotExercise(e, 'spotter', loadable('bench-press')).target.kg).toBe(e.target.kg)
    const back = spotExercise(spotExercise(e, 'neither', loadable('bench-press')), 'safety', loadable('bench-press'))
    expect(back.target.kg).toBeCloseTo(e.target.kg)
    expect(back.base).toBeUndefined()
  })
  it('dumbbells and deadlifts are not made lighter', () => {
    for (const id of ['db-bench-press', 'deadlift', 'barbell-row']) { const e = ex(id, lb(60)); expect(spotExercise(e, 'neither', loadable(id))).toBe(e) }
  })
  it('a lighter day alone is judged on what was asked and never lowers the target', () => {
    let s = one(spotExercise(ex('bench-press', lb(200), 6), 'neither', loadable('bench-press')))
    const kg = s.exercises[0].target.kg
    for (let i = 0; i < 3; i++) s = logSet(s, 0, { reps: 6, kg }, i)
    const ctx = { loadable: loadable('bench-press'), level: 'intermediate' as Level }
    expect(pounds(rateExercise(s, 0, 'ideal', ctx).result.target.kg)).toBe(200)
    expect(rateExercise(s, 0, 'ideal', ctx).result.target.reps).toBe(7)
    expect(pounds(rateExercise(s, 0, 'hard', ctx).result.target.kg)).toBe(200)
    expect(pounds(targetAfter(s.exercises[0])!.kg)).toBe(200)
  })
  it('an Advanced lifter alone is offered a dumbbell press', () => {
    expect(aloneSwap(ex('bench-press', lb(200)), gp({ level: 'advanced' }), ['bench-press'], loadable)).toBe('db-bench-press')
    expect(swapFirst('advanced')).toBe(true)
    expect(swapFirst('beginner')).toBe(false)
  })
  it('no dumbbells, or none heavy enough, means a machine', () => {
    const light = (id: string) => (getExercise(id).equipment === 'dumbbells' ? [lb(10), lb(20)] : loadable(id))
    expect(aloneSwap(ex('bench-press', lb(200)), gp(), ['bench-press'], light)).toBe('machine-chest-press')
  })
  it('reminds barbell lifters about safety bars', () => {
    const s = one(ex('back-squat', lb(200)))
    expect(needsSpot(s)).toBe(true)
    expect(barsTip(s, 'neither', ['safety-bars'])).toMatch(/safety bars/)
    expect(barsTip(s, 'spotter', ['safety-bars'])).toBeUndefined()
  })
})

describe('estimated max', () => {
  it('uses the NSCA chart and the reps left', () => {
    expect(Math.round(estimateMax(174, 5))).toBe(200)
    expect(Math.round(estimateMax(160, 8))).toBe(200)
    expect(Math.round(estimateMax(150, 10))).toBe(200)
    expect(estimateMax(150, 8, 2)).toBeCloseTo(estimateMax(150, 10))
  })
  it('a 200 lb max starts week 2 at 140 to 150 lb, rounded down to what they can load', () => {
    for (const level of ['new', 'beginner', 'intermediate', 'advanced'] as Level[]) {
      const w = startFromMax(lb(200), true, level, loadable('bench-press'))
      expect(pounds(w)).toBeGreaterThanOrEqual(140); expect(pounds(w)).toBeLessThanOrEqual(150)
      expect(isLoadable(loadable('bench-press'), w)).toBe(true)
    }
    const few = [45, 95, 135, 185].map(lb)
    expect(pounds(startFromMax(lb(200), true, 'advanced', few))).toBe(135)
  })
  it('goes up from a good set, ignores sets over 10 reps, and only eases down after a Hard day', () => {
    const e: ExerciseLog = { ...ex('bench-press', 80, 8), sets: [{ reps: 8, kg: 80, at: 0 }], rating: 'hard' }
    expect(learnMax(undefined, e, DATE)!.kg).toBeCloseTo(100)
    expect(learnMax({ kg: 120, at: DATE }, e, DATE)!.kg).toBeCloseTo(110)
    expect(learnMax({ kg: 120, at: DATE }, { ...e, rating: 'ideal' }, DATE)!.kg).toBe(120)
    expect(learnMax(undefined, { ...e, sets: [{ reps: 12, kg: 80, at: 0 }] }, DATE)).toBeUndefined()
  })
  it('bodyweight moves keep best clean reps, with no percentages', () => {
    const e: ExerciseLog = { ...ex('push-up', 0, 8), sets: [{ reps: 14, kg: 0, at: 0 }, { reps: 11, kg: 0, at: 0 }] }
    expect(learnMax(undefined, e, DATE)).toEqual({ reps: 14, at: DATE })
  })
  it('rating again or fixing a set works from the value before the workout', () => {
    let s = one(ex('bench-press', 80, 8))
    for (let i = 0; i < 3; i++) s = logSet(s, 0, { reps: 8, kg: 80 }, i)
    const ctx = { loadable: loadable('bench-press'), level: 'intermediate' as Level }
    const easy = applyMax(rateExercise(s, 0, 'easy', ctx).session, 0, undefined, DATE)
    const hard = applyMax(rateExercise(easy.session, 0, 'hard', ctx).session, 0, easy.max, DATE)
    expect(hard.max!.kg).toBeCloseTo(100)
  })
  it('points out a weight above 85% of the estimate', () => {
    expect(isHeavyPick(86, { kg: 100, at: DATE })).toBe(true)
    expect(isHeavyPick(85, { kg: 100, at: DATE })).toBe(false)
    expect(isHeavyPick(85, undefined)).toBe(false)
  })
})

describe('find your max', () => {
  const day = (p = gp()) => startSession(DATE, 'Upper', generateSession(p, { focus: 'Upper', loadout }), false, 0)
  it('runs for a week from the day it starts, and only when they said yes', () => {
    expect(testWeekOn({ strength: { since: '2026-12-21' }, date: '2026-12-27' })).toBe(true)
    expect(testWeekOn({ strength: { since: '2026-12-21' }, date: '2026-12-28' })).toBe(false)
    expect(testWeekOn({ strength: {}, date: DATE })).toBe(false)
    expect(pickTests(day(), 'spotter', tctx({ strength: undefined }))).toEqual([])
  })
  it('never more than 2 hard tests, big lifts first', () => {
    for (const focus of ['Full body', 'Upper', 'Lower', 'Push', 'Pull', 'Legs'] as const) for (const level of ['beginner', 'intermediate', 'advanced'] as Level[]) {
      const s = startSession(DATE, focus, generateSession(gp({ level }), { focus, loadout }), false, 0)
      const t = pickTests(s, 'spotter', tctx({ level }))
      expect(t.length).toBeLessThanOrEqual(2)
      if (s.exercises.filter((e) => getExercise(e.exId).big).length >= 2) expect(t.every((i) => getExercise(s.exercises[i].exId).big)).toBe(true)
    }
  })
  it('never a barbell press or squat max without help, and says which ones wait', () => {
    const s: SessionLog = { ...day(), exercises: [ex('bench-press', 60), ex('back-squat', 80), ex('deadlift', 100), ex('db-bench-press', 20)] }
    for (const spot of ['neither', undefined] as const) { expect(pickTests(s, spot, tctx())).toEqual([2, 3]); expect(waitsForHelp(s, spot, tctx())).toEqual([0, 1]) }
    expect(pickTests(s, 'safety', tctx())).toEqual([0, 1]); expect(waitsForHelp(s, 'safety', tctx())).toEqual([])
  })
  it('a max is 1 rep, for every age and level', () => {
    for (const who of [{}, { level: 'new' as Level }, { age: 13 }, { age: 17 }, { age: 70 }, { level: 'advanced' as Level }]) {
      const c = tctx(who), s = one(ex('bench-press', 60))
      expect(pickTests(s, 'spotter', c)).toEqual([0])
      expect(buildTest(s.exercises[0], c).test).toMatchObject({ reps: 1, rir: 0 })
    }
    expect(needsAdult(17)).toBe(true); expect(needsAdult(18)).toBe(false)
  })
  it('explosive lifts have a max: few reps on the way up, no spotter, first in a rotation, and never picked by the app', () => {
    for (const id of ['power-clean', 'hang-power-clean', 'power-snatch', 'clean-and-jerk']) {
      const s = one(ex(id, 60))
      expect(MAIN_LIFTS, id).toContain(id); expect(getExercise(id)).toMatchObject({ extra: true, spot: 'none' })
      expect(rangeFor(getExercise(id)), id).toEqual([3, 5])
      expect(pickTests(s, 'neither', tctx()), id).toEqual([0])
      const t = buildTest(s.exercises[0], tctx())
      expect(t.plan.slice(0, 4).map((p) => p.reps), id).toEqual([3, 2, 1, 1]); expect(t.test!.reps).toBe(1)
      expect(effortText(id, 'neither')).toMatch(/fall in front/)
      expect(groupUp(['back-squat', id, 'db-curl'])[0][0], id).toBe(1)
    }
    for (const id of ['deadlift', 'hip-thrust', 'back-squat']) expect(alternatives(id, gp()).some((e) => e.power), id).toBe(false)
  })
  it('machines, cables and bands never have a max', () => {
    for (const e of EXERCISES.filter((x) => ['machines', 'cables', 'bands'].includes(x.equipment))) { expect(isMain(e), e.id).toBe(false); expect(pickTests(one(ex(e.id, 40)), 'spotter', tctx()), e.id).toEqual([]) }
  })
  it('only main lifts have a max, and never one that hits a sore spot', () => {
    for (const id of ['db-curl', 'lat-pulldown', 'seated-cable-row', 'band-row', 'pull-up', 'leg-extension']) expect(pickTests(one(ex(id, 40)), 'spotter', tctx()), id).toEqual([])
    expect(pickTests(one(ex('back-squat', 80)), 'spotter', tctx({ injuries: ['knee'] }))).toEqual([])
    for (const id of MAIN_LIFTS) { expect(getExercise(id).big, id).toBe(true); expect(['barbell', 'dumbbells'], id).toContain(getExercise(id).equipment); expect(countText(getExercise(id), 'imperial'), id).toBeTruthy() }
  })
  it('for dumbbells it says to count one', () => {
    expect(countText(getExercise('db-bench-press'), 'imperial')).toBe('Count one dumbbell. With 40 lb in each hand you lift 80 in total, but you write down 40 lb.')
    expect(countText(getExercise('bench-press'), 'imperial')).toContain('plus all the plates')
  })
  const list = Array.from({ length: 81 }, (_, k) => lb(45 + 5 * k)), ctx = { loadable: list, level: 'intermediate' as Level }
  const atTry = () => {
    let s = one(buildTest(ex('bench-press', lb(135)), tctx({ loadable: () => list, maxes: { 'bench-press': { kg: lb(200), at: '2026-01-01' } } })))
    for (let k = 0; k < 3; k++) s = logSet(s, 0, { reps: s.exercises[0].plan[k].reps, kg: s.exercises[0].plan[k].kg }, k)
    return s
  }
  const lift = (s: SessionLog) => { const e = s.exercises[0], p = e.plan[e.sets.length]; return logSet(s, 0, { reps: p.reps, kg: p.kg }, 9) }
  it('warms up in 3 lighter sets, then tries one rep', () => {
    const e = buildTest(ex('bench-press', lb(135)), tctx())
    expect(e.plan.slice(0, 4).map((p) => p.kind)).toEqual(['ramp', 'ramp', 'ramp', 'test'])
    for (let k = 1; k < 4; k++) expect(e.plan[k].kg).toBeGreaterThan(e.plan[k - 1].kg)
    for (const p of e.plan) expect(isLoadable(loadable('bench-press'), p.kg)).toBe(true)
    expect(restAfter(e, 2, 120)).toBe(180)
  })
  it('goes up a try at a time until they say that was it, then sets use a percentage', () => {
    let s = atTry()
    expect(testQuestion(s)).toEqual({ i: 0, ask: 'felt' })
    expect(pounds(answerFelt(s, 0, 'easy', list).exercises[0].plan[3].kg)).toBeGreaterThan(190)
    expect(pounds(answerFelt(s, 0, 'hard', list).exercises[0].plan[3].kg)).toBeLessThan(190)
    s = lift(answerFelt(s, 0, 'ideal', list))
    expect(testQuestion(s)).toEqual({ i: 0, ask: 'max' })
    s = answerTry(s, 0, 'more', ctx)
    expect(testQuestion(s)).toBeUndefined()
    expect(pounds(s.exercises[0].plan[4].kg)).toBe(195)
    s = answerTry(lift(s), 0, 'max', ctx)
    expect(testQuestion(s)).toBeUndefined()
    const { max } = applyMax(s, 0, undefined, DATE)
    expect(pounds(max!.kg!)).toBe(195); expect(max).toMatchObject({ real: true, tested: DATE })
    expect(pounds(s.exercises[0].next!.kg)).toBe(145) // 75%, rounded down
    expect(s.exercises[0].plan.filter((p) => p.kind === 'back').every((p) => pounds(p.kg) === 145 && p.reps === 6)).toBe(true)
    s = lift(s)
    expect(s.exercises[0].next).toBeDefined()
    // fixing the winning try changes the max and the next weight
    const fixed = fixWorkout(finishSession(s, 9), 0, { set: 4, kg: lb(180) }, ctx, 10)
    expect(pounds(fixed.exercises[0].next!.kg)).toBe(135)
  })
  it('a missed rep does not count, the last clean one does', () => {
    const resting = { ...lift(answerFelt(atTry(), 0, 'ideal', list)), clock: { kind: 'rest' as const, endsAt: 1000, total: 150 } }
    let s = answerTry(resting, 0, 'more', ctx)
    expect(s.clock).toMatchObject({ total: 180, endsAt: 31000 })
    s = answerTry(lift(s), 0, 'miss', ctx)
    expect(pounds(applyMax(s, 0, undefined, DATE).max!.kg!)).toBe(190)
    const h = liftHistory({ [DATE]: { ...s, finishedAt: 9 } })
    expect(pounds(h['bench-press'][0].kg)).toBe(190)
    const first = answerTry(lift(answerFelt(atTry(), 0, 'ideal', list)), 0, 'miss', ctx)
    expect(pounds(applyMax(first, 0, undefined, DATE).max!.kg!)).toBe(170)
  })
  it('stops after 5 tries, or at the heaviest weight they have', () => {
    let s = answerFelt(atTry(), 0, 'ideal', list)
    for (let k = 0; k < 8 && s.exercises[0].test!.left === undefined; k++) s = answerTry(lift(s), 0, 'more', ctx)
    expect(s.exercises[0].plan.filter((p) => p.kind === 'test')).toHaveLength(5)
    expect(s.exercises[0].test!.left).toBe(0)
    const few = answerTry(lift(answerFelt(atTry(), 0, 'ideal', list)), 0, 'easy', { ...ctx, loadable: list.filter((w) => w <= lb(191)) })
    expect(few.exercises[0].test!.left).toBe(0)
  })
  it('undo opens the try again, and skipping a second try asks about the first', () => {
    const second = answerTry(lift(answerFelt(atTry(), 0, 'ideal', list)), 0, 'more', ctx)
    const back = undoSet(second, 0)
    expect(back.exercises[0].plan.filter((p) => p.kind === 'test')).toHaveLength(1)
    expect(back.exercises[0].test).toMatchObject({ at: 3, felt: 'ideal' }); expect(testQuestion(back)).toBeUndefined()
    const skipped = cancelTest(second, 0)
    expect(testQuestion(skipped)).toEqual({ i: 0, ask: 'max' })
    expect(pounds(applyMax(answerTry(skipped, 0, 'max', ctx), 0, undefined, DATE).max!.kg!)).toBe(190)
  })
  it('a tested lift is not tested again, and a missed one comes back later', () => {
    const s: SessionLog = { ...day(), exercises: [ex('bench-press', 60), ex('deadlift', 60)] }
    expect(pickTests(s, 'spotter', tctx({ maxes: { 'bench-press': { kg: 90, at: DATE, tested: DATE } }, date: '2027-01-04' }))).toEqual([1])
  })
  it('skipping cancels the test and keeps the old target', () => {
    const s = cancelTest(one(buildTest(ex('bench-press', 60, 7), tctx())), 0)
    expect(s.exercises[0].test).toBeUndefined()
    expect(s.exercises[0].target).toEqual({ kg: 60, reps: 7 })
  })
  it('no tests on a deload or Spent day, or in their own plan', () => {
    expect(pickTests(day(), 'spotter', tctx({ easyDay: true }))).toEqual([])
    const s = day()
    expect(pickTests({ ...s, exercises: s.exercises.map((e) => ({ ...e, source: 'plan' as const })) }, 'spotter', tctx())).toEqual([])
  })
})

describe('push weeks', () => {
  const progress = { 'bench-press': { kg: 60, reps: 10, offer: { kg: 62.5, reps: 6 } } }
  const c = (over: Partial<PushCtx> = {}): PushCtx => ({ progress, pushes: {}, level: 'intermediate', date: DATE, easyDay: false, ...over })
  const s = one(ex('bench-press', 60, 10))
  it('an earned increase is offered, and the weight stays until they say yes', () => {
    let d = s
    for (let i = 0; i < 3; i++) d = logSet(d, 0, { reps: 10, kg: 60 }, i)
    const r = rateExercise(d, 0, 'easy', { loadable: loadable('bench-press'), level: 'intermediate' }).result
    expect(r.change).toBe('offer'); expect(r.target.kg).toBe(60); expect(r.target.offer!.kg).toBeGreaterThan(60)
    expect(pushOffers(s, c())).toEqual([0])
  })
  it('"Stay" keeps it quiet for 2 weeks', () => {
    const quiet = inTwoWeeks(DATE)
    expect(quiet).toBe('2027-01-05')
    expect(pushOffers(s, c({ pushes: { 'bench-press': { quiet } }, date: '2027-01-04' }))).toEqual([])
    expect(pushOffers(s, c({ pushes: { 'bench-press': { quiet } }, date: '2027-01-05' }))).toEqual([0])
  })
  it('at most one push every 2 weeks, except for new lifters', () => {
    const pushes = { 'bench-press': { last: '2026-12-15' } }
    expect(pushOffers(s, c({ pushes }))).toEqual([])
    expect(pushOffers(s, c({ pushes, level: 'new' }))).toEqual([0])
  })
  it('no more than 2 in one workout, and none on an easy day', () => {
    const ids = ['bench-press', 'barbell-row', 'overhead-press', 'db-curl']
    const all = { ...s, exercises: ids.map((id) => ex(id, 40)) }
    const p = Object.fromEntries(ids.map((id) => [id, { kg: 40, reps: 6, offer: { kg: 42, reps: 6 } }]))
    expect(pushOffers(all, c({ progress: p }))).toEqual([0, 1])
    expect(pushOffers(all, c({ progress: p, easyDay: true }))).toEqual([])
  })
  it('saying yes changes every set, and can be undone', () => {
    const e = acceptPush(s.exercises[0], { kg: 62.5, reps: 6 }, [60, 62.5])
    expect(e.plan.every((x) => x.kg === 62.5 && x.reps === 6)).toBe(true)
    expect(undoPush(e, [60, 62.5]).target).toEqual({ kg: 60, reps: 10 })
  })
  it('a push that goes badly returns to the set weight', () => {
    let d = one(acceptPush(s.exercises[0], { kg: 62.5, reps: 6 }, [60, 62.5]))
    for (const reps of [6, 5, 4]) d = logSet(d, 0, { reps, kg: 62.5 }, reps)
    expect(rateExercise(d, 0, 'ideal', { loadable: [60, 62.5], level: 'intermediate' }).result.target).toEqual({ kg: 60, reps: 10 })
    expect(targetAfter(d.exercises[0])).toEqual({ kg: 60, reps: 10 })
  })
})

describe('the push set', () => {
  const past = [{ ...ex('bench-press', lb(200)), rating: 'easy' as const }]
  const c = (over: Partial<PushSetCtx> = {}): PushSetCtx => ({ spot: 'spotter', level: 'advanced', age: 30, injuries: [], easyDay: false, past, loadable: loadable('bench-press'), ...over })
  const e = ex('bench-press', lb(200))
  it('only with a spotter, never new, under 18, sore, deload or after a Hard day', () => {
    expect(pushSetFor(e, c())).toBeDefined()
    for (const o of [{ spot: 'safety' as const }, { spot: 'neither' as const }, { spot: undefined }, { level: 'new' as Level }, { age: 17 }, { injuries: ['elbow'] }, { easyDay: true }, { past: [{ ...past[0], rating: 'hard' as const }] }, { past: [] }])
      expect(pushSetFor(e, c(o)), JSON.stringify(o)).toBeUndefined()
    expect(pushSetFor(ex('barbell-row', 60), c())).toBeUndefined()
  })
  it('Advanced goes up to 5%, Intermediate one step, Beginner adds reps', () => {
    expect(pounds(pushSetFor(e, c())!.kg)).toBe(210)
    expect(pounds(pushSetFor(e, c({ level: 'intermediate' }))!.kg)).toBe(205)
    expect(pushSetFor(e, c({ level: 'beginner' }))).toEqual({ kg: e.target.kg, reps: 8, heavier: false })
  })
  it('no heavier weight that fits means extra reps', () => {
    expect(pushSetFor(e, c({ loadable: [lb(200), lb(225)] }))).toMatchObject({ kg: e.target.kg, heavier: false })
    expect(pushSetFor(e, c({ level: 'intermediate', loadable: [lb(200), lb(225)] }))).toMatchObject({ heavier: false })
  })
  it('missing reps on it never lowers the next target', () => {
    let s = one(applyPushSet(ex('bench-press', lb(200)), { kg: lb(205), reps: 6, heavier: true }))
    for (const [reps, w] of [[6, 200], [6, 200], [2, 205]]) s = logSet(s, 0, { reps, kg: lb(w) }, 1)
    const r = rateExercise(s, 0, 'ideal', { loadable: loadable('bench-press'), level: 'intermediate' }).result
    expect(r.target).toMatchObject({ reps: 7 }); expect(pounds(r.target.kg)).toBe(200)
  })
})

describe('set suggestions', () => {
  const done = (o: { reps?: number; rating?: 'easy' | 'ideal' | 'hard'; kg?: number; n?: number; target?: number } = {}): ExerciseLog => {
    const n = o.n ?? 3, t = o.target ?? 10, kg = o.kg ?? 60
    return { exId: 'bench-press', range: [6, 10], target: { kg, reps: t }, plan: Array.from({ length: n }, () => ({ reps: t, kg, kind: 'work' as const })), first: false, sets: Array.from({ length: n }, () => ({ reps: o.reps ?? t, kg, at: 0 })), rating: o.rating ?? 'easy' }
  }
  const c = { loadable: [50, 60, 70], easyDay: false, fits: true }
  it('two Hard workouts suggest one set fewer, never below 2', () => {
    const hard = [done({ rating: 'hard' }), done({ rating: 'hard' })]
    expect(suggestSets('bench-press', 3, hard, c)).toMatchObject({ n: 2, from: 3 })
    expect(suggestSets('bench-press', 2, [done({ rating: 'hard', n: 2 }), done({ rating: 'hard', n: 2 })], c).n).toBe(2)
    expect(suggestSets('bench-press', 3, [done({ reps: 7 }), done({ rating: 'hard' })], c).n).toBe(2)
  })
  it('one more set only when progression is stuck', () => {
    expect(suggestSets('bench-press', 3, [done(), done()], c).n).toBe(3)
    expect(suggestSets('bench-press', 3, [done(), done(), done()], c).n).toBe(4)
    expect(suggestSets('bench-press', 3, [done({ kg: 70 }), done({ kg: 70 })], c)).toMatchObject({ n: 4, why: expect.stringMatching(/rated it Easy twice/) })
  })
  it('never over 5 sets, over the time, or on an easy day', () => {
    const p = [done(), done(), done()]
    expect(suggestSets('bench-press', 3, p, { ...c, fits: false }).n).toBe(3)
    expect(suggestSets('bench-press', 3, p, { ...c, easyDay: true }).n).toBe(3)
    const five = [done({ n: 5 }), done({ n: 5 }), done({ n: 5 })]
    expect(suggestSets('bench-press', 5, five, c).n).toBe(5)
  })
  it('a manual change beats the suggestion, and twice the same way becomes the start', () => {
    const p = withSuggestion(plan(getExercise('bench-press'), gp(), { focus: 'Upper', loadout }), { n: 3, from: 3, why: '' })
    const used = (n: number): ExerciseLog => ({ ...toLog(p), plan: Array.from({ length: n }, () => p.sets[0]) })
    expect(rememberSets(used(4), undefined)).toBeUndefined()
    expect(rememberSets(used(4), used(4))).toBe(4)
    expect(rememberSets(used(4), used(2))).toBeUndefined()
    expect(rememberSets(used(3), used(4))).toBeUndefined()
  })
  it('an imported plan keeps its own sets', () => {
    const p = { ...plan(getExercise('bench-press'), gp(), { focus: 'Upper', loadout }), source: 'plan' as const }
    expect(withSuggestion(p, { n: 4, from: 3, why: 'x' }).sets).toHaveLength(3)
  })
})

describe('saved data', () => {
  it('older saves load, and damaged new parts are dropped without losing the workout', () => {
    const old = sanitizeState({ sessions: { [DATE]: one(ex('bench-press', 60), DATE) } })
    expect(old.maxes).toEqual({}); expect(old.strength).toBeUndefined()
    const bad = sanitizeState({
      sessions: { [DATE]: { ...one({ ...ex('bench-press', 60), test: { at: 99 }, base: 5, push: {}, max: 'x' } as unknown as ExerciseLog, DATE) } },
      maxes: { a: { kg: 'x', at: DATE }, b: { kg: 100, at: DATE, tested: DATE } }, pushes: { b: { quiet: 'soon' } }, setsPref: { b: 4, c: 'x' }, strength: { since: DATE },
    })
    const e = (bad.sessions as Record<string, SessionLog>)[DATE].exercises[0]
    expect(e.plan).toHaveLength(3)
    expect([e.test, e.base, e.push, e.max]).toEqual([undefined, undefined, undefined, undefined])
    expect(bad.maxes).toEqual({ b: { kg: 100, at: DATE, tested: DATE } })
    expect(bad.setsPref).toEqual({ b: 4 }); expect(bad.strength).toEqual({ since: DATE })
  })
})
