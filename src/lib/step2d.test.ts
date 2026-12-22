import { describe, expect, it } from 'vitest'
import { EXERCISES, getExercise, needsOf } from '../data/exercises'
import { ALL_GEAR, EXERCISE_NEEDS, GEAR_GROUPS, MACHINE_IDS, type GearId, type Need } from '../data/gear'
import { COOL_CARDIO, EASY_CARDIO, MOBILITY, STRETCHES } from '../data/warmups'
import { steps } from '../data/quiz'
import { CARDIO, cardioOptions, cardioSession } from './cardio'
import { cardioGear, gearOf, hasGear, startGear } from './equipment'
import { generateSession, type GenProfile } from './program'
import { startSession, logSet, rateExercise } from './session'
import { defaultLayout, layoutTimes, type Item, type Layout } from './blocks'
import { applyStart, choicesFor, gearInUse, lightDefault, totalSeconds, editStart, editSets, acceptWeights, type StartOptions } from './start'
import { fixWorkout, isLatest, targetAfter, targetFromLog, unratedTargets, withLiftLogs } from './fix'
import { blockedFrom, changesPlan, planWeek, previewRest, weeklyKcalAdjust, type ActivityLog } from './week'
import { placeWorkouts, type Group } from './restdays'
import { loadableFor, type Loadout } from './loading'
import { defaultTimes } from './timeset'
import { sanitizeState } from './sanitize'

const loadout: Loadout = { units: 'metric', platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [4, 8, 12, 16, 20, 24, 28, 32], kettlebellsKg: [] }
const flat = (n: Need): GearId[] => (Array.isArray(n) ? n : [n])
const ids = (items: Item[]) => items.filter((i): i is Item & { type: 'move' } => i.type === 'move').map((i) => i.id)
const moveIds = (l: Layout) => l.blocks.flatMap((b) => ids(b.items))
const gp = (gear: GearId[], over: Partial<GenProfile> = {}): GenProfile => ({ sex: 'male', weightKg: 75, level: 'beginner', focus: 'both', equipment: ['barbell', 'dumbbells', 'machines'], gear, injuries: [], sessionMins: 60, ...over })
const session = (p: GenProfile) => startSession('2026-12-21', 'Full body', generateSession(p, { focus: 'Full body', loadout }), false, 1000)
const MACHINE_GYM: GearId[] = ['barbell', 'dumbbells', 'flat-bench', 'rack', ...MACHINE_IDS, 'cables', 'pullup'] // machines, but no bike, rower or treadmill

describe('equipment tags: nothing is planned unless the person said they have it', () => {
  it('every exercise in the library is tagged', () => {
    const missing = EXERCISES.filter((e) => !(e.id in EXERCISE_NEEDS)).map((e) => e.id)
    expect(missing).toEqual([])
  })
  it('every tag names equipment the quiz really asks about', () => {
    const asked = new Set(GEAR_GROUPS.flatMap((g) => g.items.map((i) => i.id)))
    const all: [string, Need[]][] = [
      ...Object.entries(EXERCISE_NEEDS),
      ...[...EASY_CARDIO, ...COOL_CARDIO, ...MOBILITY, ...STRETCHES].map((m) => [m.id, m.needs] as [string, Need[]]),
      ...CARDIO.map((c) => [c.name, c.needs] as [string, Need[]]),
    ]
    for (const [name, needs] of all) {
      expect(Array.isArray(needs), `${name} has no tag`).toBe(true)
      for (const g of needs.flatMap(flat)) expect(asked.has(g), `${name} needs ${g}, which the quiz never asks`).toBe(true)
    }
    expect(ALL_GEAR.length).toBe(asked.size)
  })
  it('a tag for something the quiz never asks about would be caught', () => {
    expect(ALL_GEAR.includes('sled' as GearId)).toBe(false)
  })
  it('the quiz asks in the six groups, with where they train first', () => {
    expect(GEAR_GROUPS.map((g) => g.label)).toEqual(['Free weights', 'Benches and racks', 'Machines', 'Cardio', 'Body and bands', 'Running weights'])
    expect(steps.some((s) => s.id === 'equipment')).toBe(true)
    expect(startGear('gym', []).length).toBeGreaterThan(20)
    expect(startGear('home', ['dumbbells'])).toEqual(['dumbbells'])
  })
  it('a bench press needs a bench and a barbell squat needs a rack', () => {
    expect(hasGear(['barbell'], needsOf(getExercise('bench-press')))).toBe(false)
    expect(hasGear(['barbell', 'flat-bench'], needsOf(getExercise('bench-press')))).toBe(true)
    expect(hasGear(['barbell'], needsOf(getExercise('back-squat')))).toBe(false)
    expect(hasGear(['barbell', 'rack'], needsOf(getExercise('back-squat')))).toBe(true)
  })
  it('without a bench or a rack the plan uses something else', () => {
    const s = session(gp(['barbell', 'dumbbells']))
    for (const e of s.exercises) expect(hasGear(['barbell', 'dumbbells'], needsOf(getExercise(e.exId))), e.exId).toBe(true)
    expect(s.exercises.some((e) => e.exId === 'bench-press' || e.exId === 'back-squat')).toBe(false)
  })
  it('a user with gym machines but no bike never sees a bike, rower or treadmill in a warm-up or cool-down', () => {
    const l = defaultLayout(session(gp(MACHINE_GYM)), { gear: cardioGear({ gear: MACHINE_GYM }), warmupMins: 10, cooldownMins: 5 })
    const used = moveIds(l)
    expect(used.length).toBeGreaterThan(0)
    for (const id of used) expect(id).not.toMatch(/bike|row|treadmill|elliptical|rope/)
    expect(used).toContain('cardio-march')
    expect(used).toContain('cool-walk')
  })
  it('the same for every cardio machine: only the ones they have appear', () => {
    for (const g of ['bike', 'rower', 'treadmill', 'elliptical'] as GearId[]) {
      const l = defaultLayout(session(gp(MACHINE_GYM)), { gear: [g], warmupMins: 10, cooldownMins: 5 })
      const offered = EASY_CARDIO.concat(COOL_CARDIO).filter((m) => moveIds(l).includes(m.id))
      for (const m of offered) expect(hasGear([g], m.needs), `${m.name} with only ${g}`).toBe(true)
    }
  })
  it('cardio plans only name what they have, and fall back to walking', () => {
    for (const kind of ['zone2', 'intervals'] as const) {
      expect(cardioOptions(kind, { gentle: false, gear: MACHINE_GYM }).every((n) => CARDIO.find((c) => c.name === n)!.needs.length === 0)).toBe(true)
      expect(cardioOptions(kind, { gentle: false, gear: ['bike'] })[0]).toBe('Exercise bike')
      expect(cardioOptions(kind, { gentle: false })).not.toHaveLength(0)
    }
    expect(cardioSession('zone2', { gentle: false, week: 1, gear: MACHINE_GYM }).options.join()).not.toMatch(/bike|rowing|treadmill|incline/i)
  })
  it('people who answered the old question keep their answers, and get no cardio machines until they answer', () => {
    const old = { equipment: ['barbell', 'machines'] as string[] }
    expect(gearOf(old)).toEqual(expect.arrayContaining(['barbell', 'rack', 'leg-press', 'flat-bench']))
    expect(cardioGear(old)).toEqual([])
    const l = defaultLayout(session(gp([], { gear: undefined })), { gear: cardioGear(old), warmupMins: 10, cooldownMins: 5 })
    expect(moveIds(l)).toContain('cardio-march')
  })
})

describe('the start screen', () => {
  const g: GearId[] = [...MACHINE_GYM, 'bike']
  const s0 = session(gp(g))
  const l0 = defaultLayout(s0, { gear: g, warmupMins: 10, cooldownMins: 5 })
  const opt = (o: Partial<StartOptions>): StartOptions => ({ choice: 'full', light: false, missing: [], ...o })
  it('"Just the main workout" drops warm-up and cool-down, starts at the first lift, and is shorter', () => {
    const m = applyStart(l0, opt({ choice: 'main' }))
    expect(m.blocks.every((b) => b.part === 'workout')).toBe(true)
    expect(m.blocks[0].items[0]).toMatchObject({ type: 'lift', ex: 0 })
    expect(totalSeconds(l0, s0, opt({ choice: 'main' }))).toBeLessThan(totalSeconds(l0, s0, opt({})))
  })
  it('each choice shows its own total time', () => {
    const t = (c: StartOptions['choice']) => totalSeconds(l0, s0, opt({ choice: c }))
    expect(t('noWarm')).toBeLessThan(t('full'))
    expect(t('noCool')).toBeLessThan(t('full'))
    expect(t('main')).toBeLessThan(t('noWarm'))
    expect(choicesFor(l0)).toEqual(['full', 'noWarm', 'noCool', 'main'])
  })
  it('the choice is for today only: the default times and the saved layout are untouched', () => {
    const before = JSON.stringify(l0)
    applyStart(l0, opt({ choice: 'main' }))
    expect(JSON.stringify(l0)).toBe(before)
    expect(defaultTimes({ warmupMins: 10, workoutMins: 45, cooldownMins: 5, sessionMins: 60 } as never)).toEqual({ warmup: 10, workout: 45, cooldown: 5 })
  })
  it('skipping the warm-up can keep the light sets of the first big lift', () => {
    const keep = applyStart(l0, opt({ choice: 'noWarm', light: true }))
    expect(keep.blocks.filter((b) => b.part === 'warmup').every((b) => b.items.every((i) => i.type === 'light'))).toBe(true)
    expect(keep.blocks.some((b) => b.items.some((i) => i.type === 'light'))).toBe(true)
    expect(applyStart(l0, opt({ choice: 'noWarm' })).blocks.some((b) => b.part === 'warmup')).toBe(false)
    expect(typeof lightDefault(l0, s0)).toBe('boolean')
  })
  it('lists the equipment the parts use, and asks nothing when none is needed', () => {
    expect(gearInUse(l0, 'full').map((x) => x.id)).toContain('bike')
    expect(gearInUse(l0, 'main')).toEqual([])
    const bare = defaultLayout(s0, { gear: [], warmupMins: 10, cooldownMins: 5 })
    expect(gearInUse(bare, 'full')).toEqual([])
  })
  it('marking the bike missing swaps it for no-equipment moves today only', () => {
    const swapped = applyStart(l0, opt({ missing: ['bike'] }))
    expect(moveIds(l0).some((id) => /bike/.test(id))).toBe(true)
    expect(moveIds(swapped).some((id) => /bike/.test(id))).toBe(false)
    expect(moveIds(swapped)).toEqual(expect.arrayContaining(['cardio-march', 'cool-walk']))
    // the saved gear is not changed, and the next workout starts with the bike again
    expect(g).toContain('bike')
    expect(moveIds(defaultLayout(s0, { gear: g, warmupMins: 10, cooldownMins: 5 })).some((id) => /bike/.test(id))).toBe(true)
  })
  it('weights set on the start list are used all the way through', () => {
    const ld = (i: number) => loadableFor(getExercise(s0.exercises[i].exId).equipment, loadout)
    const set = editStart(s0, 0, { kg: ld(0)[ld(0).length - 2], reps: 7 }, ld(0))
    const e = set.exercises[0]
    expect(e.target.kg).toBe(ld(0)[ld(0).length - 2])
    expect(e.plan.every((p) => p.reps === 7)).toBe(true)
    expect(e.plan.filter((p) => p.kind !== 'back').every((p) => p.kg === e.target.kg)).toBe(true)
    expect(e.edited).toBe(true)
    const begun = { ...acceptWeights(set), started: true }
    expect(begun.exercises[0].plan).toEqual(e.plan) // gym mode reads the same plan
    const more = editSets(begun, l0, 1, 1)
    expect(more.session.exercises[1].plan.length).toBe(s0.exercises[1].plan.length + 1)
    expect(layoutTimes(more.layout, more.session).totalSec).toBeGreaterThan(layoutTimes(l0, s0).totalSec)
  })
  it('every weight offered is one they can load', () => {
    for (let i = 0; i < s0.exercises.length; i++) {
      const eq = getExercise(s0.exercises[i].exId).equipment
      if (eq === 'bodyweight' || eq === 'pullup') continue
      const l = loadableFor(eq, loadout)
      for (const p of s0.exercises[i].plan) expect(l.includes(p.kg) || p.kg === 0, `${s0.exercises[i].exId} ${p.kg}`).toBe(true)
    }
  })
})

describe('fixing a finished workout', () => {
  const s0 = session(gp(MACHINE_GYM))
  const ex = s0.exercises.findIndex((e) => e.plan.length >= 3 && getExercise(e.exId).equipment !== 'bodyweight')
  const ctx = (i: number) => ({ loadable: loadableFor(getExercise(s0.exercises[i].exId).equipment, loadout), level: 'beginner' as const })
  const done = (reps: number) => {
    let s = s0
    s0.exercises[ex].plan.forEach((p) => { s = logSet(s, ex, { reps, kg: p.kg }, 2000) })
    return rateExercise(s, ex, 'ideal', ctx(ex)).session
  }
  it('fixing reps updates the next target and never changes the planned numbers', () => {
    const base = done(s0.exercises[ex].range[0])
    const top = s0.exercises[ex].range[1]
    const fixedS = base.exercises[ex].sets.map((_, k) => k)
    let s = base
    for (const k of fixedS) s = fixWorkout(s, ex, { set: k, reps: top }, ctx(ex), 3000)
    expect(s.exercises[ex].plan).toEqual(s0.exercises[ex].plan)
    expect(s.exercises[ex].sets.every((x) => x.reps === top)).toBe(true)
    expect(s.exercises[ex].next).toBeDefined()
    expect(s.exercises[ex].next).not.toEqual(base.exercises[ex].next)
    expect(targetAfter(s.exercises[ex])).toEqual(s.exercises[ex].next)
  })
  it('weight and a set can be fixed too', () => {
    const base = done(8)
    const w = fixWorkout(base, ex, { set: 0, kg: 5 }, ctx(ex), 3000)
    expect(w.exercises[ex].sets[0].kg).toBe(5)
    expect(fixWorkout(base, ex, { add: true }, ctx(ex), 3000).exercises[ex].sets).toHaveLength(base.exercises[ex].sets.length + 1)
    expect(fixWorkout(base, ex, { remove: 0 }, ctx(ex), 3000).exercises[ex].sets).toHaveLength(base.exercises[ex].sets.length - 1)
    expect(fixWorkout(base, ex, { set: 0, reps: Number.NaN }, ctx(ex), 3000).exercises[ex].sets[0].reps).toBe(8)
  })
  it('only the latest workout of an exercise moves the target', () => {
    const a = { ...done(8), date: '2026-12-21' }, b = { ...done(8), date: '2026-12-28' }
    const id = a.exercises[ex].exId
    expect(isLatest({ a, b }, '2026-12-21', id)).toBe(false)
    expect(isLatest({ a, b }, '2026-12-28', id)).toBe(true)
  })
  it('a workout finished without a rating remembers the weights really used', () => {
    let s = s0
    s0.exercises[ex].plan.forEach((p) => { s = logSet(s, ex, { reps: 8, kg: p.kg }, 2000) })
    expect(unratedTargets(s)[s.exercises[ex].exId]).toMatchObject({ kg: s.exercises[ex].sets[0].kg })
    expect(unratedTargets({ ...s, deload: true })).toEqual({})
  })
})

describe('available days (rest days) on Sunday', () => {
  const KEY = '2026-12-21'
  const four = { level: 'intermediate' as const, daysPerWeek: 4, focus: 'both' as const }
  const run = (blocked: number[], extra: Partial<Parameters<typeof planWeek>[0]> = {}, profile = four) =>
    planWeek({ profile, key: KEY, baseKcal: 3000, baseProtein: 150, logs: [], rest: { blocked }, ...extra })
  const lifts = (d: ReturnType<typeof run>['days']) => d.filter((x) => x.focus !== 'Rest').map((x) => x.day)
  it('blocks the days they are not available', () => {
    expect(blockedFrom([0, 2, 3, 5, 6])).toEqual([1, 4])
    expect(blockedFrom([])).toEqual([])
  })
  it('Tuesday and Friday as rest days move those workouts to open days, for that week only', () => {
    const usual = run([])
    expect(lifts(usual.days)).toEqual([0, 1, 3, 4])
    const w = run([1, 4])
    expect(lifts(w.days)).toHaveLength(4)
    expect(lifts(w.days).some((d) => d === 1 || d === 4)).toBe(false)
    expect(w.days.filter((d) => d.off).map((d) => d.day)).toEqual([1, 4])
    expect(w.notes.join(' ')).toMatch(/moved/)
    // next week, with no choice saved, is as usual
    expect(lifts(planWeek({ profile: four, key: '2026-12-28', baseKcal: 3000, baseProtein: 150, logs: [] }).days)).toEqual([0, 1, 3, 4])
  })
  it('works for the person’s own imported or built plan', () => {
    const customDays = [{ day: 0, id: 'a', name: 'Push' }, { day: 1, id: 'b', name: 'Pull' }, { day: 3, id: 'c', name: 'Legs' }, { day: 4, id: 'd', name: 'Arms' }]
    const w = run([1, 4], { customDays })
    expect(lifts(w.days)).toHaveLength(4)
    expect(w.days.filter((d) => d.custom).map((d) => d.label).sort()).toEqual(['Arms', 'Legs', 'Pull', 'Push'])
    expect(w.days[1].custom).toBeUndefined()
    expect(w.days[4].custom).toBeUndefined()
  })
  it('only 2 open days: two workouts that keep the big lifts, nothing is missed', () => {
    const fit = run([0, 1, 2, 4, 5], { rest: { blocked: [0, 1, 2, 4, 5], mode: 'fit' } })
    expect(lifts(fit.days)).toEqual([3, 6])
    expect(fit.days.filter((d) => d.merged).length).toBe(2)
    expect(fit.notes.join(' ')).toMatch(/big lifts of each one stay/)
    const first = run([0, 1, 2, 4, 5], { rest: { blocked: [0, 1, 2, 4, 5], mode: 'first' } })
    expect(lifts(first.days)).toHaveLength(2)
    expect(first.days.some((d) => d.merged)).toBe(false)
    expect(first.notes.join(' ')).toMatch(/not missed/)
  })
  it('the preview says how many workouts fit and whether the same muscles clash', () => {
    const p = previewRest({ profile: four, key: KEY, baseKcal: 3000, baseProtein: 150, logs: [] }, [0, 1, 2, 4, 5], 'fit')
    expect(p).toMatchObject({ n: 4, open: 2, short: 2 })
    expect(p.slots).toHaveLength(2)
    const work: Group[][] = [['push'], ['pull'], ['legs']]
    expect(placeWorkouts({ work, base: [0, 2, 4], blocked: [1, 3, 5, 6] }).clash).toBe(false)
    expect(placeWorkouts({ work: [['push'], ['push']], base: [0, 2], blocked: [2, 3, 4, 5, 6] }).clash).toBe(true)
  })
  it('cardio days move too, onto open days', () => {
    const cut = { level: 'beginner' as const, daysPerWeek: 3, focus: 'both' as const, goal: 'cut' as const, weightKg: 90, heightCm: 175 }
    const w = run([5, 6], {}, cut as never)
    const cardio = w.days.filter((d) => d.cardio).map((d) => d.day)
    expect(cardio.length).toBeGreaterThan(0)
    expect(cardio.every((d) => d !== 5 && d !== 6)).toBe(true)
    expect(w.days.filter((d) => d.cardio).every((d) => d.focus === 'Rest')).toBe(true)
  })
  it('a mid-week change keeps the days already gone', () => {
    const i = { profile: four, key: KEY, baseKcal: 3000, baseProtein: 150, logs: [] }
    const p = previewRest(i, [4], undefined, 3, { blocked: [] })
    expect(p.slots.filter((s) => s.day < 3).map((s) => s.day)).toEqual([0, 1])
    expect(p.slots.some((s) => s.day === 4)).toBe(false)
  })
})

describe('sport never moves workouts unless they tap "I\'m spent today"', () => {
  const KEY = '2026-12-21'
  const profile = { level: 'beginner' as const, daysPerWeek: 3, focus: 'both' as const }
  const plain = planWeek({ profile, key: KEY, baseKcal: 3000, baseProtein: 120, logs: [] })
  const sport = (feel: ActivityLog['feel'], adjust?: boolean): ActivityLog => ({ id: 'x', date: '2026-12-25', activity: 'football', mins: 90, feel, ...(adjust === undefined ? {} : { adjust }) })
  it('a sport or lift logged as Spent from the log card is only a note', () => {
    const w = planWeek({ profile, key: KEY, baseKcal: 3000, baseProtein: 120, logs: [sport('spent', false)] })
    expect(w.days.map((d) => d.focus)).toEqual(plain.days.map((d) => d.focus))
    expect(w.days.every((d) => d.kcal === 3000 && !d.spent)).toBe(true)
    expect(changesPlan({ feel: 'spent', adjust: false })).toBe(false)
  })
  it('tapping "I\'m spent today" moves the workout and adds food', () => {
    const w = planWeek({ profile, key: KEY, baseKcal: 3000, baseProtein: 120, logs: [{ ...sport('spent', true), activity: '' }] })
    expect(w.days[4]).toMatchObject({ focus: 'Rest', spent: true, kcal: 3200, protein: 130 })
    expect(w.days.filter((d) => d.focus !== 'Rest')).toHaveLength(3)
  })
  it('older Spent logs, saved before this change, still count', () => {
    expect(changesPlan({ feel: 'spent' })).toBe(true)
  })
  it('two tapped Spent days still add 150 kcal a day, but notes alone never do', () => {
    const two = [{ ...sport('spent', true), id: 'a', date: '2026-12-21' }, { ...sport('spent', true), id: 'b', date: '2026-12-22' }]
    expect(weeklyKcalAdjust(two).kcal).toBe(150)
    expect(weeklyKcalAdjust(two.map((l) => ({ ...l, adjust: false }))).kcal).toBe(0)
  })
  it('the quiz never asks which days, how long, or about lifting on top', () => {
    const q = steps.map((s) => s.id)
    for (const gone of ['activeDays', 'activeWhich', 'activeMins', 'liftOnTop']) expect(q).not.toContain(gone)
    expect(steps.find((s) => s.id === 'active')!.title).toBe('Do you play a sport or train outside this program?')
    expect(steps.find((s) => s.id === 'activities')).toBeDefined()
  })
})

describe('lifts logged by hand', () => {
  const KEY = '2026-12-21'
  const profile = { level: 'intermediate' as const, daysPerWeek: 4, focus: 'both' as const }
  const lift = (date: string, what: string, groups: Group[], counts?: boolean): ActivityLog => ({ id: date + what, date, activity: 'Lifting', feel: 'okay', adjust: false, lift: { what, groups, ...(counts ? { counts: true } : {}) } })
  const plain = planWeek({ profile, key: KEY, baseKcal: 3000, baseProtein: 150, logs: [] }) // Upper, Lower, rest, Upper, Lower
  it('"counts as today\'s workout" marks that day done, and the day is not counted twice', () => {
    const w = planWeek({ profile, key: KEY, baseKcal: 3000, baseProtein: 150, logs: [lift('2026-12-21', 'Upper', ['push', 'pull'], true)] })
    expect(w.days[0].doneBy).toBe('Upper')
    expect(w.days.filter((d) => d.focus !== 'Rest')).toHaveLength(4)
    expect(w.days[0].busy).toBeFalsy() // a lift is a workout day, not a sports day
    expect(w.days[0].kcal).toBe(3000)
  })
  it('not counting it leaves the planned workout alone, and "keep both" is allowed', () => {
    const w = planWeek({ profile, key: KEY, baseKcal: 3000, baseProtein: 150, logs: [lift('2026-12-21', 'Upper', ['push', 'pull'])] })
    expect(w.days[0].doneBy).toBeUndefined()
    expect(w.days[0].focus).toBe(plain.days[0].focus)
  })
  it('the same muscles are never planned hard the day after, with a note saying why', () => {
    const w = planWeek({ profile, key: KEY, baseKcal: 3000, baseProtein: 150, logs: [lift('2026-12-21', 'Lower', ['legs'])], doneDates: [] })
    // Tuesday is Lower in the usual plan
    expect(plain.days[1].focus).toBe('Lower')
    expect(w.days[1].focus).not.toBe('Lower')
    expect(w.notes.join(' ')).toMatch(/lifted lower the day before/i)
  })
  it('someone who ticked only Lifting can still log a lift', () => {
    const only = { activeNow: true, activities: ['lifting'] }
    expect(only.activities.filter((a) => a !== 'lifting')).toEqual([])
    // the card always offers Lifting first, whatever was ticked
    const src = steps.find((s) => s.id === 'activities')
    expect(src && 'options' in src && src.options.some((o) => o.value === 'lifting')).toBe(true)
  })
  it('exercises typed in become history, and update the next target', () => {
    const logs: ActivityLog[] = [{ ...lift('2026-12-21', 'Upper', ['push', 'pull']), lift: { what: 'Upper', groups: ['push', 'pull'], exercises: [{ exId: 'db-bench-press', sets: [{ reps: 9, kg: 24 }, { reps: 8, kg: 24 }] }] } }]
    const h = withLiftLogs({}, logs)
    const entry = Object.values(h)[0]
    expect(entry.exercises[0]).toMatchObject({ exId: 'db-bench-press' })
    expect(entry.exercises[0].sets).toHaveLength(2)
    expect(targetFromLog('db-bench-press', [{ reps: 9, kg: 24 }, { reps: 8, kg: 24 }], [8, 12])).toEqual({ kg: 24, reps: 9 })
    expect(targetFromLog('nope', [{ reps: 9, kg: 24 }], [8, 12])).toBeUndefined()
    expect(withLiftLogs({}, [])).toEqual({})
  })
})

describe('saved data from before this step', () => {
  const oldProfile = { name: 'Sam', sex: 'male', age: 30, heightCm: 175, weightKg: 85, goal: 'lean', level: 'beginner', daysPerWeek: 4, equipment: ['barbell', 'machines', 'cables'], platesKg: [5, 10], activeNow: true, activities: ['running'], activeDays: 2, activeWhich: [1, 4], liftOnTop: 'yes' }
  it('keeps old equipment answers and the sport they named, and drops the questions we no longer ask', () => {
    const p = sanitizeState({ profile: oldProfile }).profile as Record<string, unknown>
    expect(p.equipment).toEqual(['barbell', 'machines', 'cables'])
    expect(p.gear).toBeUndefined()
    expect(p.activities).toEqual(['running'])
    for (const k of ['activeWhich', 'activeDays', 'activeMins', 'liftOnTop']) expect(p[k]).toBeUndefined()
  })
  it('keeps the new detailed list and the days they are available', () => {
    const p = sanitizeState({ profile: { ...oldProfile, gear: ['barbell', 'rack', 'bike', 'nonsense'], availableDays: [0, 2, 4, 9] } }).profile as Record<string, unknown>
    expect(p.gear).toEqual(['barbell', 'rack', 'bike'])
    expect(p.availableDays).toEqual([0, 2, 4])
  })
  it('older Spent logs still count, older workouts still load, new logs keep their note flag', () => {
    const s = sanitizeState({
      logs: [{ id: 'a', date: '2026-01-05', activity: 'run', feel: 'spent' }, { id: 'b', date: '2026-01-06', activity: 'run', feel: 'spent', adjust: false }, { id: 'c', date: '2026-01-07', activity: '', feel: 'spent', adjust: 'yes' }],
      sessions: { x: { date: '2026-01-05', focus: 'Upper', deload: false, startedAt: 1, exercises: [{ exId: 'push-up', range: [8, 12], target: { kg: 0, reps: 8 }, plan: [{ reps: 8, kg: 0, kind: 'work' }], first: true, sets: [{ reps: 8, kg: 0, at: 2 }] }] } },
    }) as { logs: ActivityLog[]; sessions: Record<string, { exercises: unknown[] }> }
    expect(s.logs.map(changesPlan)).toEqual([true, false, true])
    expect(s.logs[2].adjust).toBeUndefined()
    expect(s.sessions.x.exercises).toHaveLength(1)
  })
})

describe('the week stays put until an unavailable day gets in the way', () => {
  const work: Group[][] = [['push', 'pull'], ['legs'], ['push', 'pull'], ['legs']]
  const base = [0, 1, 3, 4]
  it('available every day keeps the usual days, even two in a row', () => {
    expect(placeWorkouts({ work, base, blocked: [] }).slots.map((s) => s.day)).toEqual(base)
    expect(placeWorkouts({ work, base, blocked: [5, 6] }).slots.map((s) => s.day)).toEqual(base)
  })
  it('a blocked day that has a workout still moves it', () => {
    const p = placeWorkouts({ work, base, blocked: [1] })
    expect(p.slots.some((s) => s.day === 1)).toBe(false)
    expect(p.slots.length).toBe(4)
  })
  it('opening days again after a short week splits joined workouts', () => {
    const p = placeWorkouts({ work, base, blocked: [], from: 1, current: [{ day: 2, src: [0, 1] }, { day: 5, src: [2, 3] }] })
    expect(p.slots.every((s) => s.src.length === 1)).toBe(true)
  })
})
