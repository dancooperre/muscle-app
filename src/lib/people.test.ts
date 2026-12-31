import { writeFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { FOODS } from '../data/foods'
import { getExercise } from '../data/exercises'
import type { GearId } from '../data/gear'
import { shakeById } from '../data/shakes'
import { isComplete, useStore } from '../store'
import { suggestSets, pastWith, pushOffers, acceptPush, withSuggestion } from './coach'
import { isBadDay } from './daycheck'
import { dayTarget, weekDays } from './daytarget'
import { cardioGear, equipmentFrom } from './equipment'
import { fuel } from './fuel'
import { dayOf, eaten, logFood, logMeal, mealsFor, toggleMeal } from './food'
import { entryFor, suits } from './foods'
import { loadableFor, type Loadout } from './loading'
import { generateSession, isDeloadWeek, programWeek, type GenProfile } from './program'
import { bigLiftTrend } from './records'
import { fitRotations, makeRotations } from './rotation'
import { layoutOf } from './blocks'
import { sanitizeState } from './sanitize'
import { volumeFor } from './season'
import { askedSets, finishSession, logSet, rateExercise, startSession, type SessionLog } from './session'
import { drinkShake } from './shakebook'
import { isMinor, personalise, recommend, totals } from './shakes'
import { gainIn, periodAt, SPANS, weightSeries } from './spans'
import { sportFocus, sportWork } from './sportplan'
import { applyMax, estimateMax } from './strength'
import { activeTimes } from './timeset'
import { applyChange, floorFor, targetsFor } from './tuning'
import type { Profile } from './types'
import { addDays, parseYmd, weekKey, ymd } from './week'
import { weeklyCheck } from './weekcheck'

vi.hoisted(() => { globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} } as unknown as Storage })

/** Made-up people who use the app every day for months. It runs the real rules, day after day, and looks for numbers that go wrong.
 *  `PEOPLE_OUT=file.json npx vitest run src/lib/people.test.ts` also writes what they saved, for the test version. */
interface Who { id: string; about: string; months: number; units: 'imperial' | 'metric'; p: Partial<Profile>; /** kg a week when they eat what the plan says */ eats: number; /** how often they skip a workout, a meal, a check */ skip: number; hide?: boolean }
const HOME: GearId[] = ['dumbbells', 'bands', 'flat-bench']
const GYM: GearId[] = ['barbell', 'dumbbells', 'ez-bar', 'flat-bench', 'adj-bench', 'rack', 'safety-bars', 'leg-press', 'leg-curl', 'leg-extension', 'calf-machine', 'chest-press', 'shoulder-press', 'lat-pulldown', 'row-machine', 'cables', 'treadmill', 'bike', 'rower', 'pullup', 'dip-bars']
const LB = (l: number[]) => l.map((x) => x * 0.45359237)
const DBS = LB([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100])
const base: Partial<Profile> = { focus: 'both', sessionMins: 60, warmupMins: 10, workoutMins: 45, cooldownMins: 5, checkTimes: false, activeNow: false, activities: [], activityOther: '', sport: null, trainAt: 'gym', platesKg: LB([2.5, 5, 10, 25, 35, 45]), dumbbellsKg: DBS, kettlebellsKg: [], injuries: [], appetite: 'normal', meals: 3, budget: 'medium', dairyFree: false, dislikes: '', eats: 'all', allergies: [], trainTimes: ['any'], phone: 'iphone', calendar: 'none', remindMethods: ['inapp'], remindCount: 'morning' } as Partial<Profile>
export const PEOPLE: Who[] = [
  { id: 'sam', about: '30, lean bulk, 4 days in a gym, 14 months', months: 14, units: 'imperial', eats: 0.8, skip: 0.1, p: { name: 'Sam', sex: 'male', age: 30, heightCm: 180, weightKg: 74, goal: 'lean', level: 'intermediate', daysPerWeek: 4, gear: GYM } },
  { id: 'maya', about: '24, vegan, peanut allergy, gaining at home, 7 months', months: 7, units: 'metric', eats: 0.6, skip: 0.2, p: { name: 'Maya', sex: 'female', age: 24, heightCm: 163, weightKg: 49, goal: 'hard', level: 'beginner', daysPerWeek: 3, gear: HOME, trainAt: 'home', dumbbellsKg: [4, 6, 8, 10, 12, 16, 20], platesKg: [], eats: 'vegan', dairyFree: true, allergies: ['peanut'], appetite: 'small', budget: 'low', meals: 4 } },
  { id: 'luis', about: '41, losing fat, sore knee, 6 months', months: 6, units: 'imperial', eats: 0.7, skip: 0.2, p: { name: 'Luis', sex: 'male', age: 41, heightCm: 175, weightKg: 118, goal: 'cut', level: 'new', daysPerWeek: 3, gear: GYM, injuries: ['knee'], appetite: 'big', meals: 4 } },
  { id: 'tyler', about: '16, football linebacker, biggest bulk, 8 months', months: 8, units: 'imperial', eats: 1, skip: 0.1, p: { name: 'Tyler', sex: 'male', age: 16, heightCm: 183, weightKg: 77, goal: 'max', level: 'intermediate', daysPerWeek: 5, gear: GYM, meals: 5, activeNow: true, activities: ['sports'], teenPowder: true, sport: { id: 'football', pos: 'lb', on: true, season: 'off' } as Profile['sport'] } },
  { id: 'zoe', about: '12, no equipment, 3 months', months: 3, units: 'imperial', eats: 0.6, skip: 0.3, p: { name: 'Zoe', sex: 'female', age: 12, heightCm: 152, weightKg: 42, goal: 'lean', level: 'new', daysPerWeek: 2, gear: [], trainAt: 'home', platesKg: [], dumbbellsKg: [], sessionMins: 30, warmupMins: 5, workoutMins: 20, cooldownMins: 5 } },
  { id: 'ruth', about: '67, same weight, no gluten, hides numbers, 5 months', months: 5, units: 'imperial', eats: 0, skip: 0.15, hide: true, p: { name: 'Ruth', sex: 'female', age: 67, heightCm: 160, weightKg: 66, goal: 'same', level: 'new', daysPerWeek: 3, gear: ['leg-press', 'chest-press', 'row-machine', 'lat-pulldown', 'cables', 'treadmill', 'dumbbells'], injuries: ['shoulder'], allergies: ['wheat', 'gluten'], appetite: 'small' } },
  { id: 'andre', about: '35, advanced, biggest bulk, 6 days, 2 years', months: 24, units: 'imperial', eats: 1, skip: 0.04, p: { name: 'Andre', sex: 'male', age: 35, heightCm: 188, weightKg: 88, goal: 'max', level: 'advanced', daysPerWeek: 6, gear: GYM, sessionMins: 90, warmupMins: 10, workoutMins: 75, cooldownMins: 5, meals: 6, appetite: 'big', budget: 'high' } },
]
const TODAY = '2026-12-30' // a Wednesday, so the week is half done
const lost: string[] = []
let seed = 1
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32), pick = <T,>(l: T[]): T => l[Math.floor(rnd() * l.length)]
/** The best single a person can do on day one, very roughly, by how heavy the app thinks they should start. */
const START: Record<Profile['level'], number> = { new: 1.25, beginner: 1.35, intermediate: 1.45, advanced: 1.55 }

function live(w: Who) {
  seed = 77; useStore.getState().reset()
  const s = () => useStore.getState(), first = addDays(parseYmd(TODAY), -Math.round(w.months * 30.4)), strong: Record<string, number> = {}
  const at = (d: Date, h: number, m = 0) => { const x = new Date(d); x.setHours(h, m, 0, 0); vi.setSystemTime(x) }
  at(first, 9)
  useStore.setState({ profile: { ...base, ...w.p, equipment: equipmentFrom(w.p.gear ?? []) } as Profile, units: w.units, unitsSet: true })
  s().finish(); s().setHealth({ at: ymd(first), see: false }); s().setStrength({}); s().setHelp({ asked: 'no', tips: ['gym', 'circuit', 'partners', 'import', 'shake'], seen: 999 })
  if (w.hide) s().setFood((f) => ({ ...f, hideNumbers: true }))
  let kg = w.p.weightKg!, taken = 0
  for (let d = first; ymd(d) <= TODAY; d = addDays(d, 1)) {
    const date = ymd(d), last = date === TODAY
    at(d, 7); s().refreshAge()
    const p = s().profile as Profile; expect(isComplete(p)).toBe(true)
    const t = dayTarget(s(), p, date), maint = targetsFor(p, undefined, date).maint
    for (const [k, v] of Object.entries(t)) if (typeof v === 'number') expect(Number.isFinite(v) && v > 0, `${w.id} ${date} ${k} ${v}`).toBe(true)
    if (!isMinor(p)) expect(targetsFor(p, s().tuning, date).kcal, `${w.id} ${date} floor`).toBeGreaterThanOrEqual(floorFor(p) - 1)
    kg += ((t.kcal - maint) / 7700) * (w.eats || 0.1) + (rnd() - 0.5) * 0.03
    if (rnd() > w.skip * 2.5) s().setWeight(date, Math.round((kg + (rnd() - 0.5) * 0.9) * 10) / 10)
    if (rnd() > w.skip * 2) s().setCheck(date, { sleep: pick(['good', 'good', 'okay', 'bad']), sore: pick(['none', 'some', 'some', 'very']), hours: 5.5 + Math.round(rnd() * 7) / 2 })
    // ---- food
    const rec = recommend(p, t.week, s().tuning.stage?.id), am = personalise(shakeById(rec.id)!.amounts, p).amounts, meals = mealsFor(t, totals(am), p.meals)
    meals.forEach((m, k) => { if (rnd() > w.skip + (last ? 0.5 : 0)) s().setFood((f) => (k === 1 && rnd() < 0.2 ? logMeal(f, date, m.id, { what: 'Chicken burrito with rice', kcal: isMinor(p) ? 0 : 720, protein: isMinor(p) ? 0 : 41 }, Date.now()) : toggleMeal(f, date, m, Date.now() + k * 1000))) })
    if (rnd() > w.skip * 1.5) s().setFood((f) => drinkShake(f, p, date, { id: rec.id, name: shakeById(rec.id)!.name, amounts: am }))
    if (!isMinor(p) && rnd() < 0.5) { const f0 = pick(FOODS.filter((f) => suits(f, p) && f.cat !== 'alcohol')); s().setFood((f) => logFood(f, date, entryFor(f0))) }
    const had = eaten(dayOf(s().food, date)); expect(Object.values(had).every(Number.isFinite)).toBe(true); expect(fuel(had, t, false).total).toBeLessThanOrEqual(100)
    // ---- training
    const { days } = weekDays(s(), p, weekKey(d), date), day = days.find((x) => x.date === date)!
    expect(days.map((x) => x.date).join()).toBe([0, 1, 2, 3, 4, 5, 6].map((n) => ymd(addDays(parseYmd(weekKey(d)), n))).join())
    if (day.focus !== 'Rest' && !last && rnd() > w.skip) { train(p, date, day.focus as SessionLog['focus'], days); at(d, 20) }
    if (p.activities.includes('sports') && d.getDay() === 6) s().addLog({ date, activity: 'Football', mins: 90, feel: pick(['okay', 'hard']) as 'okay', adjust: false } as never)
    if (d.getDate() === 1) { s().setWaist(date, Math.round((70 + kg * 0.15 + rnd()) * 10) / 10); for (const id of ['arm', 'chest', 'thigh'] as const) s().setMeasure(id as never, date, Math.round(({ arm: 28, chest: 88, thigh: 50 }[id] + (kg - w.p.weightKg!) * 0.5 + d.getFullYear() * 0) * 10) / 10) }
    // ---- Sunday
    if (d.getDay() === 0) {
      const input = { p: s().profile as Profile, tuning: s().tuning, weights: s().weights, waists: s().waists, lifts: bigLiftTrend(s().sessions, date), programStart: s().programStart, week: programWeek(s().programStart ?? weekKey(d), weekKey(d)), date }, c = weeklyCheck(input)
      expect(Number.isNaN(c.trend.change)).toBe(false)
      // a break from gaining that came up in the last weeks waits for an answer, so the test version shows the question
      const wait = c.offer?.kind === 'break' && date > ymd(addDays(parseYmd(TODAY), -40))
      if (c.offer?.choices.length && !c.offer.ask && !wait) { taken++; const r = applyChange(input.p, input.tuning, c.offer.choices[0].change, { date, kind: c.offer.kind, title: c.offer.choices[0].label, stage: c.offer.stage }); s().setTuning(r.tuning, r.profile) }
    }
  }
  at(parseYmd(TODAY), 12); s().slim()
  return { state: s(), taken }

  function train(p: Profile, date: string, focus: string, days: ReturnType<typeof weekDays>['days']) {
    const key = weekKey(parseYmd(date)), weekNo = programWeek(s().programStart ?? key, key), deload = isDeloadWeek(weekNo), times = activeTimes(p, s().timeOverride, date)
    const gp: GenProfile = { sex: p.sex, weightKg: p.weightKg, level: p.level, focus: sportFocus(p), equipment: p.equipment ?? [], gear: p.gear, injuries: p.injuries ?? [], sessionMins: times.workout, work: sportWork(p), volume: volumeFor(p, date) }
    const loadout: Loadout = { units: w.units, platesKg: p.platesKg, dumbbellsKg: p.dumbbellsKg, kettlebellsKg: p.kettlebellsKg }, able = (id: string) => loadableFor(getExercise(id).equipment, loadout)
    const easyDay = deload || isBadDay(s().checks[date], p.age), index = days.filter((x) => x.focus === focus && x.date < date).length
    const planned = fitRotations(generateSession(gp, { focus: focus as never, sessionIndex: index, deload, swaps: s().swaps, progress: s().progress, loadout }), times.workout)
      .map((x) => (easyDay ? x : withSuggestion(x, suggestSets(x.exId, x.sets.length, pastWith(x.exId, s().sessions, date), { loadable: able(x.exId), easyDay, fits: false }))))
    expect(planned.length, `${w.id} ${date} ${focus}`).toBeGreaterThan(0)
    let now = Date.now() + 10 * 3600e3, x = startSession(date, focus, planned, deload, now)
    const r = makeRotations(x, layoutOf(x, { gear: cardioGear(p), warmupMins: times.warmup, cooldownMins: times.cooldown })); x = { ...r.session, layout: r.layout }
    for (const i of pushOffers(x, { progress: s().progress, pushes: s().pushes, level: p.level, date, easyDay })) {
      const e = x.exercises[i], o = s().progress[e.exId]?.offer; if (!o) continue
      x = { ...x, exercises: x.exercises.map((y, k) => (k === i ? acceptPush(y, o, able(y.exId)) : y)) }; s().setPush(e.exId, { last: date })
    }
    s().putSession(x)
    x.exercises.forEach((e, i) => {
      const ex = getExercise(e.exId)
      e.plan.forEach((q, k) => {
        now += 150e3
        if (q.kg > 0 && ex.equipment !== 'bodyweight') expect(able(e.exId).some((v) => Math.abs(v - q.kg) < 0.02), `${w.id} ${e.exId} ${q.kg} cannot be loaded`).toBe(true)
        const max = (strong[e.exId] ??= Math.max(1, estimateMax(Math.max(q.kg, 1), 8) * START[p.level])), can = q.kg > 0 && !['bodyweight', 'pullup'].includes(ex.equipment) ? Math.max(1, Math.floor((max / q.kg - 1) * 30 - k * 0.7)) : q.reps + Math.round(rnd() * 2)
        x = logSet(x, i, { reps: Math.max(1, Math.min(can, q.reps + (rnd() < 0.2 ? 1 : 0))), kg: q.kg }, now)
      })
      strong[e.exId] *= 1 + { new: 0.007, beginner: 0.005, intermediate: 0.0025, advanced: 0.0012 }[p.level]
      const made = askedSets(x.exercises[i]).every((q, k) => q.reps >= (x.exercises[i].plan[k]?.reps ?? 0)), res = rateExercise(x, i, made ? (rnd() < 0.5 ? 'easy' : 'ideal') : 'hard', { loadable: able(e.exId), level: p.level })
      const m = applyMax(res.session, i, s().maxes[e.exId], date); x = m.session; if (m.max) s().setMax(e.exId, m.max)
      if (!deload) s().setProgress(e.exId, res.result.target)
    })
    s().updateSession(date, () => finishSession(x, now))
  }
}

describe('made-up people use the app for months', () => {
  const out: Record<string, unknown> = {}
  beforeAll(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); vi.useFakeTimers({ toFake: ['Date'] }) })
  afterAll(() => {
    vi.useRealTimers(); useStore.getState().reset()
    if (process.env.PEOPLE_OUT) writeFileSync(process.env.PEOPLE_OUT, JSON.stringify({ today: TODAY, people: PEOPLE.map((w) => ({ id: w.id, name: w.p.name, about: w.about, state: out[w.id] })) }))
  })
  it.each(PEOPLE.map((w) => [w.id, w] as const))('%s', (_, w) => {
    const { state, taken } = live(w), saved = JSON.parse(JSON.stringify(state)), back = JSON.parse(JSON.stringify(sanitizeState(saved)))
    out[w.id] = saved
    // opening the app again loses nothing
    for (const k of ['profile', 'sessions', 'food', 'weights', 'waists', 'measures', 'checks', 'progress', 'maxes', 'tuning', 'logs', 'pushes']) expect(back[k], `${w.id}: ${k} after a reload`).toEqual(saved[k])
    const p = state.profile as Profile, done = Object.values(state.sessions).filter((x) => x.finishedAt)
    expect(JSON.stringify(saved)).not.toMatch(/NaN|Infinity/)
    expect(done.length).toBeGreaterThan(w.months * 4)
    for (const k of SPANS) { const g = gainIn(weightSeries(state.weights), periodAt(k, TODAY, Object.keys(state.weights).sort()[0]), TODAY); expect(g === undefined || Number.isFinite(g)).toBe(true) }
    lost.push(`${w.id}: ${done.length} workouts, ${Object.keys(state.weights).length} weigh-ins, ${w.p.weightKg} -> ${p.weightKg} (${Object.entries(state.weights).sort().at(-1)![1]}) kg, ${taken} changes, goal ${p.goal}, kcal ${dayTarget(state, p, TODAY).kcal}, ${Math.round(JSON.stringify(saved).length / 1024)} KB`)
  }, 120_000)
  it('says what happened', () => { if (process.env.PEOPLE_OUT) console.log(lost.join('\n')); expect(lost).toHaveLength(PEOPLE.length) })
})
