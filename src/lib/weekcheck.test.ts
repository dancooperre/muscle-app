import { describe, expect, it } from 'vitest'
import { makeBackup, parseBackup, backupDue } from './backup'
import { bmr, calorieFloor } from './nutrition'
import { bigLiftTrend, liftHistory, personalRecords } from './records'
import { sanitizeState } from './sanitize'
import { recommend, stageRecipe, totals } from './shakes'
import { trendPoints, waistTrend, weekAvg, weekTrend, type Daily } from './trend'
import { NO_TUNING, applyChange, floorFor, keepPlan, resetForGoal, targetsFor, undoChange, type Tuning } from './tuning'
import type { SessionLog } from './session'
import type { Profile } from './types'
import { addDays, parseYmd, planWeek, ymd } from './week'
import { stallFix, weeklyCheck, type CheckInput } from './weekcheck'
import { resultLine } from '../components/WeightCheck'
import { shakeById } from '../data/shakes'

const D = '2026-03-29' // a Sunday
const day = (n: number, from = D) => ymd(addDays(parseYmd(from), n))
/** a weight for each of the last n days; f gets days before the date */
const daily = (n: number, f: (ago: number) => number, date = D): Daily => Object.fromEntries(Array.from({ length: n }, (_, k) => [day(-k, date), f(k)]))
const P = { name: 'Sam', sex: 'male', age: 30, heightCm: 180, weightKg: 80, goal: 'hard', level: 'intermediate', daysPerWeek: 4, workoutMins: 45, equipment: [], injuries: [] } as unknown as Profile
const input = (o: Partial<CheckInput> & { p?: Profile } = {}): CheckInput => ({ p: P, tuning: NO_TUNING, weights: daily(14, () => 80), waists: {}, programStart: '2026-01-05', week: 12, date: D, ...o })
const rateWeights = (pct: number, weeks = 3, date = D) => daily(weeks * 7, (ago) => 80 * (1 + (pct / 100) * (-ago / 7)), date)

describe('weight trend', () => {
  it('averages 7 days and compares with the week before', () => {
    const w = daily(14, (ago) => (ago < 7 ? 80.4 : 80))
    expect(weekAvg(w, D)).toEqual({ kg: expect.closeTo(80.4, 5), n: 7 })
    expect(weekTrend(w, D)).toMatchObject({ rough: false, rate: 0.5 })
  })
  it('calls one weigh-in a week a rough guess, and one odd day does not decide', () => {
    expect(weekTrend({ [D]: 81, [day(-7)]: 80 }, D).rough).toBe(true)
    const w = { ...daily(14, () => 80), [D]: 82 }
    expect(weekTrend(w, D).rate).toBeLessThan(0.5)
  })
  it('builds chart points with the target range', () => {
    const pts = trendPoints(daily(8, () => 80), day(-7), D, { min: 0.25, max: 0.5 })
    expect(pts).toHaveLength(8)
    expect(pts[7].band![0]).toBeCloseTo(80.2, 5)
    expect(pts[7].band![1]).toBeCloseTo(80.4, 5)
  })
  it('reads the waist only when two measurements are 3 weeks apart', () => {
    expect(waistTrend({ [day(-30)]: 85, [D]: 87 }, D)).toBe('up')
    expect(waistTrend({ [day(-10)]: 85, [D]: 87 }, D)).toBeUndefined()
  })
})

describe('the Sunday check', () => {
  it('14 flat days offer +150 kcal and the Stalled shake', () => {
    const c = weeklyCheck(input())
    expect(c.status).toBe('offer')
    expect(c.offer).toMatchObject({ kind: 'slow', stage: 'stalled' })
    const r = applyChange(P, NO_TUNING, c.offer!.choices[0].change, { date: D, kind: 'slow', title: 'More', stage: c.offer!.stage })
    expect(r.tuning.kcal).toBe(150)
    expect(r.tuning.stage).toEqual({ id: 'stalled', since: D })
    expect(targetsFor(P, r.tuning, D).kcal - targetsFor(P, NO_TUNING, D).kcal).toBe(150)
  })
  it('says this week against the target, in the person\'s units', () => {
    expect(resultLine(weeklyCheck(input({ weights: daily(14, (a) => (a < 7 ? 80.3 : 80)) })), 'imperial')).toBe('Up 0.7 lb this week. Your target is 0.4 to 0.9 lb.')
    expect(resultLine(weeklyCheck(input({ p: { ...P, goal: 'cut' }, weights: daily(14, (a) => (a < 7 ? 79.5 : 80)) })), 'metric')).toBe('Down 0.5 kg this week. Your target is to lose 0.4 to 0.8 kg.')
  })
  it('waits 2 weeks after a start or a change', () => {
    expect(weeklyCheck(input({ programStart: day(-6) })).status).toBe('early')
    expect(weeklyCheck(input({ programStart: day(-13) })).status).toBe('offer')
  })
  it('offers less food after 2 fast weeks, and the leaner plan 2 weeks later', () => {
    const one = weeklyCheck(input({ weights: rateWeights(1) }))
    expect(one.offer).toMatchObject({ kind: 'fast', again: false, stage: 'fast' })
    expect(one.offer!.choices[0].change.kcal).toBe(-150)
    const r = applyChange(P, NO_TUNING, one.offer!.choices[0].change, { date: D, kind: 'fast', title: 'Less' })
    const next = day(14)
    expect(weeklyCheck(input({ tuning: r.tuning, weights: rateWeights(1, 5, day(7)), date: day(7) })).status).toBe('early')
    const two = weeklyCheck(input({ tuning: r.tuning, weights: rateWeights(1, 6, next), date: next }))
    expect(two.offer!.choices[0]).toMatchObject({ id: 'lean', change: { goal: 'lean' } })
    const s = applyChange(P, r.tuning, two.offer!.choices[0].change, { date: next, kind: 'fast', title: 'Lean' })
    const before = targetsFor(P, r.tuning, next).kcal, after = targetsFor({ ...P, ...s.profile }, s.tuning, next).kcal
    expect(after).toBeLessThanOrEqual(before - 50)
  })
  it('sends Max bulk to the leaner plan first, adults and teens', () => {
    for (const age of [30, 16]) expect(weeklyCheck(input({ p: { ...P, goal: 'max', age }, weights: rateWeights(1) })).offer!.choices[0].change.goal).toBe('lean')
  })
  it('offers maintenance only when the waist grows and the lifts do not', () => {
    const t: Tuning = { ...NO_TUNING, kcal: -150, changes: [{ date: day(-20), kind: 'fast', title: 'x', before: { ...NO_TUNING, goal: 'hard', daysPerWeek: 4 } }] }
    const waists = { [day(-28)]: 85, [D]: 88 }
    expect(weeklyCheck(input({ tuning: t, waists, lifts: 'same', weights: rateWeights(1) })).offer!.choices.map((c) => c.id)).toEqual(['lean', 'maint'])
    expect(weeklyCheck(input({ tuning: t, waists, lifts: 'up', weights: rateWeights(1) })).offer!.choices.map((c) => c.id)).toEqual(['lean'])
  })
  it('stays quiet for 2 weeks after "Keep my plan"', () => {
    const t = keepPlan(NO_TUNING, 'slow', D)
    expect(targetsFor(P, t, D).kcal).toBe(targetsFor(P, NO_TUNING, D).kcal)
    expect(weeklyCheck(input({ tuning: t, date: day(7), weights: daily(21, () => 80, day(7)) })).status).toBe('quiet')
    expect(weeklyCheck(input({ tuning: t, date: day(14), weights: daily(21, () => 80, day(14)) })).status).toBe('offer')
  })
  it('never judges from almost no data, and never changes anything under 14', () => {
    expect(weeklyCheck(input({ weights: {} })).status).toBe('nodata')
    expect(weeklyCheck(input({ weights: { [D]: 80, [day(-7)]: 80 } })).status).toBe('rough')
    expect(weeklyCheck(input({ p: { ...P, age: 13, goal: 'lean' } })).offer).toBeUndefined()
  })
  it('offers the new weight for the plan when it has really changed', () => {
    const c = weeklyCheck(input({ weights: daily(21, (a) => 84 - (a / 7) * 0.3) }))
    expect(c.offer).toMatchObject({ kind: 'weight' })
    expect(c.offer!.choices[0].change.weightKg).toBeCloseTo(83.9, 1)
  })
  it('suggests a doctor after 3 weeks of losing over 1% without trying', () => {
    expect(weeklyCheck(input({ weights: rateWeights(-1.3, 5) })).doctor).toBe(true)
    expect(weeklyCheck(input({ p: { ...P, goal: 'cut' }, weights: rateWeights(-1.3, 5) })).doctor).toBe(false)
  })
})

describe('fat loss checks', () => {
  const cut = { ...P, goal: 'cut' } as Profile
  it('asks what was hard before offering anything', () => {
    const c = weeklyCheck(input({ p: cut }))
    expect(c.offer).toMatchObject({ kind: 'stall', ask: true, choices: [] })
    const i = input({ p: cut })
    expect(stallFix(i, [])).toBeUndefined()
    expect(stallFix(i, ['hungry'])!.choices.every((x) => Object.keys(x.change).length === 0)).toBe(true)
    expect(stallFix(i, ['hungry', 'missed'])!.id).toBe('missed')
    expect(stallFix(i, ['nothing'])!.choices.map((x) => x.id)).toEqual(['kcal', 'steps', 'cardio'])
  })
  it('never goes below the calorie floor, however often they say yes', () => {
    for (const p of [cut, { ...cut, sex: 'female', weightKg: 50, heightCm: 155, age: 45 } as Profile]) {
      let t = NO_TUNING
      for (let k = 0; k < 8; k++) { const c = stallFix(input({ p, tuning: t }), ['nothing'])!.choices.find((x) => x.id === 'kcal'); if (!c) break; t = applyChange(p, t, c.change, { date: D, kind: 'stall', title: '' }).tuning }
      const kcal = targetsFor(p, t, D).kcal
      expect(kcal).toBeGreaterThanOrEqual(floorFor(p))
      expect(kcal).toBeGreaterThanOrEqual(calorieFloor(p.sex))
      expect(kcal).toBeGreaterThanOrEqual(bmr(p.sex, p.weightKg, p.heightCm, p.age) - 10)
    }
  })
  it('offers maintenance as well when it stalls again', () => {
    const t = applyChange(cut, NO_TUNING, { steps: 1000 }, { date: day(-14), kind: 'stall', title: 'Steps' }).tuning
    expect(weeklyCheck(input({ p: cut, tuning: t })).offer!.choices[0].id).toBe('maint')
  })
  it('gives food back when losing too fast, or when the big lifts drop', () => {
    expect(weeklyCheck(input({ p: cut, weights: rateWeights(-1.4) })).offer!.choices[0].change.kcal).toBeGreaterThan(0)
    const w = weeklyCheck(input({ p: cut, weights: rateWeights(-0.7), lifts: 'down' })).offer!
    expect(w).toMatchObject({ kind: 'weaker' })
    expect(w.choices[0].change).toEqual({ kcal: 150, cardio: -1 })
  })
  it('puts the extra steps and cardio days in the week', () => {
    const base = { profile: { ...cut, level: 'intermediate' as const }, key: '2026-03-23', baseKcal: 2000, baseProtein: 150, logs: [], weekNo: 1 }
    const n = (o: object) => planWeek({ ...base, ...o }).days.filter((d) => d.cardio).length
    expect(n({ cardioAdj: -1 })).toBe(n({}) - 1)
    expect(planWeek({ ...base, stepsAdj: 1000 }).days[0].steps).toBe(8000)
  })
  it('eats at maintenance until the day, then goes back by itself', () => {
    const t = { ...NO_TUNING, maintUntil: day(14) }, x = targetsFor(cut, t, day(14))
    expect(x.kcal).toBe(x.maint)
    expect(targetsFor(cut, t, day(15)).kcal).toBe(targetsFor(cut, NO_TUNING, D).kcal)
  })
})

describe('changing and undoing the plan', () => {
  it('brings the old plan back in one tap', () => {
    const r = applyChange(P, { ...NO_TUNING, kcal: -150 }, { goal: 'lean', kcal: 0 }, { date: D, kind: 'fast', title: 'Lean' })
    const u = undoChange(r.tuning, D)!
    expect(u.profile.goal).toBe('hard')
    expect(u.tuning).toMatchObject({ kcal: -150, changes: [] })
    expect(u.tuning.quiet.fast).toBe(day(14))
    expect(undoChange(NO_TUNING, D)).toBeUndefined()
  })
  it('clears old corrections when they pick another goal', () => {
    const t = resetForGoal(P, { ...NO_TUNING, kcal: 300, steps: 1000 }, D)
    expect(t).toMatchObject({ kcal: 0, steps: 0 })
    expect(t.changes[0].before.kcal).toBe(300)
  })
  it('never puts someone who is gaining, or a teen, under maintenance', () => {
    for (const age of [30, 15]) { const x = targetsFor({ ...P, goal: 'lean', age }, { ...NO_TUNING, kcal: -600 }, D); expect(x.kcal).toBeGreaterThanOrEqual(x.maint) }
  })
  it('keeps good saved data and drops damaged data', () => {
    const s = sanitizeState({ weights: { [D]: 80, bad: 80, [day(-1)]: 9999, [day(-2)]: 'x' }, waists: 5, tuning: { kcal: 'a', steps: 1000, quiet: { slow: D, x: 1 }, stage: { id: 'nope', since: D }, changes: [{ date: D, kind: 'slow', title: 'ok', before: { goal: 'hard', daysPerWeek: 4, kcal: 0 } }, 7, { date: 'x' }] } })
    expect(s.weights).toEqual({ [D]: 80 })
    expect(s.waists).toEqual({})
    expect(s.tuning).toMatchObject({ kcal: 0, steps: 1000, quiet: { slow: D } })
    expect((s.tuning as Tuning).changes).toHaveLength(1)
    expect((s.tuning as Tuning).stage).toBeUndefined()
  })
  it('restores weights, waist and plan changes from a backup', () => {
    const state = { profile: P, weights: daily(5, () => 80), waists: { [D]: 85 }, tuning: applyChange(P, NO_TUNING, { kcal: 150 }, { date: D, kind: 'slow', title: 'More' }).tuning }
    const r = parseBackup(JSON.stringify(makeBackup(JSON.stringify({ state, version: 7 }), null)), 7)
    expect(r.ok && JSON.parse(r.storeJson).state).toMatchObject(JSON.parse(JSON.stringify({ weights: state.weights, waists: state.waists, tuning: state.tuning })))
  })
  it('reminds about a backup after 2 weeks, then every 30 days', () => {
    expect(backupDue({ programStart: day(-5), entries: 9, today: D })).toBe(false)
    expect(backupDue({ programStart: day(-20), entries: 9, today: D })).toBe(true)
    expect(backupDue({ programStart: day(-90), backupAt: day(-10), entries: 9, today: D })).toBe(false)
    expect(backupDue({ programStart: day(-90), backupAt: day(-30), entries: 9, today: D })).toBe(true)
  })
})

describe('shake stages', () => {
  const add = (p: Partial<Profile>, id = 'hard') => { const a = shakeById(id)!.amounts, r = stageRecipe(a, 'stalled', p); return totals(r.amounts).kcal - totals(a).kcal }
  it('adds about 250 kcal when stalled, without foods they cannot have', () => {
    expect(add(P)).toBeGreaterThan(200); expect(add(P)).toBeLessThan(330)
    const r = stageRecipe(shakeById('dairy-free')!.amounts, 'stalled', { dairyFree: true, dislikes: 'peanut butter' })
    expect(r.amounts['peanut-butter']).toBeUndefined()
  })
  it('cuts honey and oil when gaining too fast, and adds protein when heavier', () => {
    const f = stageRecipe(shakeById('hard')!.amounts, 'fast', P).amounts
    expect(f.honey).toBeUndefined(); expect(f['olive-oil']).toBeUndefined()
    expect(totals(stageRecipe(shakeById('hard')!.amounts, 'heavier', P).amounts).protein).toBeGreaterThan(totals(shakeById('hard')!.amounts).protein)
    expect(stageRecipe(shakeById('budget')!.amounts, 'heavier', { age: 15 }).amounts.whey).toBeUndefined()
  })
  it('never moves a dairy-free person or a teen to a shake they cannot have', () => {
    for (const st of ['stalled', 'fast', 'heavier'] as const) { expect(recommend({ ...P, dairyFree: true }, 9, st).id).toBe('dairy-free'); expect(recommend({ ...P, age: 15 }, 9, st).id).toBe('budget') }
    expect(recommend(P, 9, 'fast').id).toBe('lean')
  })
})

describe('records', () => {
  const sess = (date: string, kg: number, o: Partial<SessionLog['exercises'][number]> = {}, more: Partial<SessionLog> = {}): SessionLog => ({ date, focus: 'Upper', deload: false, startedAt: 0, finishedAt: 1, exercises: [{ exId: 'bench-press', range: [6, 10], target: { kg, reps: 8 }, plan: [{ reps: 8, kg, kind: 'work' }], first: false, sets: [{ reps: 8, kg, at: 1 }], ...o }], ...more })
  it('finds the best set and the estimated max, without test ramps', () => {
    const h = liftHistory({ a: sess(day(-7), 80), b: { ...sess(D, 85) } })
    expect(personalRecords(h)[0]).toMatchObject({ exId: 'bench-press', times: 2, best: { kg: 85, reps: 8 } })
    expect(h['bench-press'][1].max).toBeCloseTo(85 / 0.8, 3)
    expect(liftHistory({ a: sess(D, 80, { plan: [{ reps: 8, kg: 80, kind: 'ramp' }] }) })['bench-press']).toBeUndefined()
  })
  it('compares the big lifts over 2 weeks and ignores deload and lighter days', () => {
    expect(bigLiftTrend({ a: sess(day(-20), 80), b: sess(day(-3), 85) }, D)).toBe('up')
    expect(bigLiftTrend({ a: sess(day(-20), 80), b: sess(day(-3), 72) }, D)).toBe('down')
    expect(bigLiftTrend({ a: sess(day(-20), 80), b: sess(day(-3), 60, {}, { deload: true }) }, D)).toBeUndefined()
  })
})

describe('a break after months of gaining', () => {
  // 0.3% a week, inside the target
  const gaining = (days: number, pct = 0.3) => daily(days, (ago) => 80 * (1 - (pct / 100) * (ago / 7)))
  const at = (o: Parameters<typeof input>[0] = {}) => weeklyCheck(input({ weights: gaining(200), programStart: '2025-09-10', week: 28, ...o }))
  it('asks an adult after 6 months of gaining, not before', () => {
    expect(at().offer?.kind).toBe('break')
    expect(at({ weights: gaining(150) }).offer?.kind).not.toBe('break')
  })
  it('asks sooner at 10% heavier', () => expect(at({ weights: gaining(170, 0.49) }).offer?.kind).toBe('break'))
  it('never asks under 18, on another goal, when still too light, or without a real gain', () => {
    expect(at({ p: { ...P, age: 17 } }).offer?.kind).not.toBe('break')
    for (const goal of ['cut', 'same'] as const) expect(at({ p: { ...P, goal } }).offer?.kind).not.toBe('break')
    expect(at({ p: { ...P, heightCm: 215 } }).offer?.kind).not.toBe('break')
    expect(at({ weights: daily(200, () => 80) }).offer?.kind).toBe('slow')
  })
  it('keeps a no for 12 weeks, and the other offers go on after that day', () => {
    const t = keepPlan(NO_TUNING, 'break', D)
    expect(t.quiet.break).toBe(day(84))
    expect(at({ tuning: t }).status).toBe('quiet')
    expect(at({ tuning: keepPlan(NO_TUNING, 'break', day(-7)) }).status).toBe('ok')
    expect(at({ tuning: keepPlan(NO_TUNING, 'break', day(-7)), weights: daily(200, (ago) => 80 - Math.max(0, ago - 21) * 0.03) }).offer?.kind).toBe('slow')
    expect(at({ tuning: keepPlan(NO_TUNING, 'break', day(-84)) }).offer?.kind).toBe('break')
  })
  it('a break eats what they burn at the weight of today, then the plan goes on and it counts from new', () => {
    const p = { ...P, weightKg: 73 }, c = at({ p }).offer!.choices[0]
    const r = applyChange(p, NO_TUNING, c.change, { date: D, kind: 'break', title: c.label })
    const q = { ...p, ...r.profile }, now = targetsFor(q, r.tuning, D)
    expect(q.weightKg).toBeCloseTo(80, 0)
    expect(now.atMaint).toBe(true)
    expect(now.kcal).toBe(targetsFor(q, undefined, D).maint)
    expect(targetsFor(q, r.tuning, day(29)).atMaint).toBe(false)
    // flat on purpose: not judged right after it, and no new question about a break
    const flat = { ...gaining(200), ...daily(35, () => 80, day(35)) }
    expect(weeklyCheck(input({ p: q, tuning: r.tuning, weights: flat, date: day(21) })).status).toBe('maint')
    expect(weeklyCheck(input({ p: q, tuning: r.tuning, weights: flat, date: day(35) })).status).toBe('early')
    expect(weeklyCheck(input({ p: q, tuning: r.tuning, weights: { ...gaining(200), ...daily(90, (ago) => 81 - ago * 0.03, day(90)) }, date: day(90) })).offer?.kind).not.toBe('break')
    // and one tap brings everything back
    const u = undoChange(r.tuning, D)!
    expect(u.profile.weightKg).toBe(73)
    expect(u.tuning.quiet.break).toBe(day(84))
  })
  it('can also stay at this weight for good', () => {
    const c = at().offer!.choices[1]
    expect(c.change).toMatchObject({ goal: 'same', kcal: 0 })
  })
})
