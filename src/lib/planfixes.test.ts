import { describe, expect, it } from 'vitest'
import { getExercise, isHold, registerCustomExercises } from '../data/exercises'
import { matchExercise } from './exmatch'
import { extract, headerRole, parsePlanCsv, parsePlanSheets, parsePlanText } from './planparse'
import { defaultLeft, finalizePlan, matchPlan, questions, toSession, type ToSessionCtx } from './plandraft'
import { rateExercise, swapExercise, logSet, type SessionLog } from './session'
import { plan as planOne, rangeFor } from './program'
import { targetAfter, unratedTargets } from './fix'

const ctx: ToSessionCtx = {
  loadout: { units: 'imperial', platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [4, 8, 12, 16, 20, 24, 28, 32, 36, 40], kettlebellsKg: [] },
  progress: {}, deload: false, startKg: () => 20, refKg: () => undefined,
}
const lb = (kg: number) => Math.round(kg * 2.20462)
const sheet = (name: string, rows: (string | null)[][]) => ({ name, rows })
const fin = (days: ReturnType<typeof matchPlan>) => finalizePlan(days, {}, {}, 5)

describe('Step 2C fixes: reading a plan', () => {
  it('1. headers with extra words, and logging columns that are ignored', () => {
    expect(headerRole('Target Sets × Reps')).toBe('setsreps')
    expect(headerRole('Target Weight')).toBe('weight')
    expect(headerRole('Planned Reps')).toBe('reps')
    expect(headerRole('Form Notes')).toBe('notes')
    for (const h of ['My Weight', 'Actual Weight', 'Actual Reps', 'Set 1', 'Set 2', 'Done']) expect(headerRole(h), h).toBe('ignore')
    const p = parsePlanSheets([sheet('Mon', [
      ['Exercise', 'Target Sets × Reps', 'Target Weight', 'My Weight', 'Set 1', 'Set 2', 'Done', 'Form Notes'],
      ['Bench press', '3 × 8–10', '135 lbs', '140', '☐', '☐', '☐', 'Pause on chest'],
      ['Row', '3 × 10', '100 lbs', null, '☑', null, null, null],
    ])])
    const [a, b] = p.days[0].items
    expect([a.sets, a.repsMin, a.repsMax, a.weight]).toEqual([3, 8, 10, { kind: 'fixed', kg: 61.23 }])
    expect(a.notes).toEqual(['Pause on chest'])
    expect(b.weight).toEqual({ kind: 'fixed', kg: 45.36 }) // a blank or filled "My Weight" never replaces the target
  })
  it('2. only rows under the Exercise header are exercises', () => {
    const p = parsePlanSheets([sheet('Week 1 Mon', [
      ['STRENGTH PLAN 2026'], ['Tempo: 3-1-1'], ['Progress: 0 / 12'], ['Upper body day'],
      ['Exercise', 'Sets', 'Reps', 'Weight'],
      ['Upper body block'], // a title under the header
      ['Bench press', '3', '8', '100 lb'],
      ['Items', '12'], ['Total', '3'], ['☐'],
    ])])
    expect(p.days[0].items.map((i) => i.names[0])).toEqual(['Bench press'])
    expect(p.days[0].items[0].sets).toBe(3)
  })
  it('3. a tab with no exercise table is left out by default, and can be included', () => {
    const p = parsePlanSheets([
      sheet('Overview', [['Welcome to the plan'], ['Train 4 days a week'], ['Rest 60 to 90 seconds between sets'], ['Eat enough protein']]),
      sheet('Mon', [['Exercise', 'Sets', 'Reps'], ['Squat', '3', '5']]),
    ])
    expect(p.days.map((d) => [d.name, !!d.skipped])).toEqual([['Overview', true], ['Mon', false]])
    const days = matchPlan(p)
    expect(defaultLeft(days)).toEqual({ d0: true })
    expect(fin(days).plan.days.map((d) => d.name)).toEqual(['Mon'])
    // every row and every day can be left out, and a skipped tab can be put back
    expect(finalizePlan(days, {}, {}, 5, { d0: true, d1: true }).plan.days).toHaveLength(0)
    expect(finalizePlan(days, {}, {}, 5, { 'd0': false, '1.0': true }).plan.days.map((d) => d.name)).toEqual(['Overview'])
  })
  it('4. more ways to write sets and reps', () => {
    const t = (s: string) => extract(s)
    expect(t('Press 3–4 × 15–20')).toMatchObject({ sets: 3, repsMin: 15, repsMax: 20 })
    const per = parsePlanText('Mon\nSplit squat 3 × 10 / arm\nWindmill 3 x 8 / side\nAround the world 3 × 10 / dir')
    expect(per.days[0].items.map((i) => [i.names[0], i.sets, i.repsMin, i.notes])).toEqual([
      ['Split squat', 3, 10, ['Each arm']], ['Windmill', 3, 8, ['Each side']], ['Around the world', 3, 10, ['Each direction']],
    ])
    expect(t('Curl 2 light × 12–15')).toMatchObject({ sets: 2, repsMin: 12, repsMax: 15, light: true })
    expect(t('Swing 3–4 rounds')).toMatchObject({ sets: 3 })
    const am = parsePlanText('Mon\nPush-up 3 x AMRAP\nPull-up 3 sets to failure')
    expect(am.days[0].items.map((i) => [i.names[0], i.sets, !!i.amrap])).toEqual([['Push-up', 3, true], ['Pull-up', 3, true]])
    const f = fin(matchPlan(am))
    const lift = f.plan.days[0].blocks[0].items[0]
    expect(lift).toMatchObject({ type: 'lift', amrap: true })
    expect((lift as { note?: string }).note).toMatch(/as many clean reps/i)
  })
  it('4b. a circuit with a sets range uses the number of Rd columns', () => {
    const p = parsePlanSheets([sheet('Wed', [['Exercise', 'Sets × Reps', 'Rd 1', 'Rd 2', 'Rd 3'], ['Goblet squat', '3–4 × 10', '10', '10', '8'], ['Push-up', '3–4 × 10', '10', '9', '8']])])
    expect(p.days[0].items.map((i) => i.rounds)).toEqual([3, 3])
  })
  it('5. more ways to write weights', () => {
    expect(extract('80–85 lbs/hand').weight).toEqual({ kind: 'fixed', kg: 36.29, perHand: true })
    const up = extract('Up to 85 lbs')
    expect(up.weight).toEqual({ kind: 'none' })
    expect(up.maxKg).toBe(38.56)
    expect(extract('Moderate KB').weight).toEqual({ kind: 'ask', reps: 10 })
    expect(extract('Normal KB wt').weight).toEqual({ kind: 'ask', reps: 10 })
    const p = parsePlanText('Mon\nBent over rows 4x8 135')
    expect(p.days[0].items[0]).toMatchObject({ names: ['Bent over rows'], sets: 4, repsMin: 8, weight: { kind: 'fixed', kg: 61.23 } })
    const cell = parsePlanSheets([sheet('Mon', [['Exercise', 'Sets × Reps', 'Weight'], ['Curl', '3 × 10', 'Moderate'], ['Press', '3 × 10', 'Up to 50 lbs']])])
    expect(cell.days[0].items[0].weight).toEqual({ kind: 'ask', reps: 10 })
    expect(cell.days[0].items[1]).toMatchObject({ weight: { kind: 'none' }, maxKg: 22.68 })
    // an "up to" limit is never exceeded when the starting weight is picked
    const f = fin(matchPlan(cell))
    const s = toSession(f.plan.days[0], { ...ctx, startKg: () => 40 }, '2026-01-05')
    expect(s.planned[1].sets[0].kg).toBeLessThanOrEqual(22.68)
  })
  it('6. speed and incline ranges in a weight column belong to the cardio block', () => {
    const p = parsePlanSheets([sheet('Fri', [['Exercise', 'Time', 'Weight'], ['Treadmill', '20 min', '3.0–3.5 mph, 10–11%']])])
    expect(p.days[0].items[0]).toMatchObject({ speed: '3.0–3.5 mph', incline: '10–11%', seconds: 1200, weight: { kind: 'none' } })
    const f = fin(matchPlan(p))
    expect(f.plan.days[0].blocks[0]).toMatchObject({ kind: 'timed', items: [{ type: 'move', speed: '3.0–3.5 mph', incline: '10–11%' }] })
  })
  it('7. a Day column splits the rows into days', () => {
    const csv = 'Day,Exercise,Sets,Reps,Weight\nMonday,Bench press,3,8,100 lb\nMonday,Row,3,10,80 lb\nWednesday,Squat,4,5,135 lb\n'
    const p = parsePlanCsv(csv, { units: 'imperial' })
    expect(p.days.map((d) => [d.name, d.weekday, d.items.map((i) => i.names[0])])).toEqual([['Monday', 0, ['Bench press', 'Row']], ['Wednesday', 2, ['Squat']]])
  })
})

describe('Step 2C fixes: running a plan', () => {
  const lighterPlan = () => {
    const p = parsePlanSheets([
      sheet('Mon', [['Exercise', 'Sets × Reps', 'Weight'], ['DB Bench Press', '3 × 8–10', '60 lb']]),
      sheet('Thu', [['Exercise', 'Sets × Reps', 'Weight'], ['DB Bench Press', '3 × 8–10', '15–20% lighter than Mon']]),
    ])
    return fin(matchPlan(p)).plan
  }
  it('8. a lighter day stays lighter after Monday is rated, and never changes the heavy day target', () => {
    const plan = lighterPlan()
    const monKg = 27.2 // Monday's logged weight, 60 lb
    const thu = plan.days[1]
    const c: ToSessionCtx = { ...ctx, progress: { 'db-bench-press': { kg: 28, reps: 8 } }, refKg: (d, id) => (d === 0 && id === 'db-bench-press' ? monKg : undefined) }
    const s = toSession(thu, c, '2026-01-08')
    // 60 lb less 17.5% is about 49.5 lb: the nearest dumbbell owned is 22 kg-class, and certainly not the saved 28 kg
    expect(s.planned[0].sets[0].kg).toBeLessThan(28)
    expect(lb(s.planned[0].sets[0].kg)).toBeGreaterThanOrEqual(44)
    expect(lb(s.planned[0].sets[0].kg)).toBeLessThanOrEqual(53)
    expect(s.session.exercises[0].lighter).toBe(true)
    // the 135 lb case from the report
    const heavy = toSession(thu, { ...c, progress: { 'db-bench-press': { kg: 61.2, reps: 8 } }, refKg: () => 61.2, loadout: { ...c.loadout, dumbbellsKg: [20, 24, 28, 32, 36, 40, 45, 50, 55, 61.2] } }, '2026-01-08')
    expect(lb(heavy.planned[0].sets[0].kg)).toBeGreaterThanOrEqual(105)
    expect(lb(heavy.planned[0].sets[0].kg)).toBeLessThanOrEqual(115)
    // Monday itself still uses the saved target
    expect(toSession(plan.days[0], c, '2026-01-05').planned[0].sets[0].kg).toBe(28)
  })
  it('8b. a lighter day never saves a target, rated or not, and a fix to it changes nothing either', () => {
    const f = fin(matchPlan(parsePlanText('Mon\nDB curl 3 × 8–12 20 lb')))
    const base = toSession(f.plan.days[0], ctx, '2026-01-05').session
    const lighter: SessionLog = { ...base, exercises: base.exercises.map((e) => ({ ...e, lighter: true, rating: 'easy' as const, next: { kg: 30, reps: 8 }, sets: [{ reps: 12, kg: 9, at: 1 }] })) }
    expect(targetAfter(lighter.exercises[0])).toBeUndefined()
    expect(unratedTargets({ ...lighter, exercises: lighter.exercises.map((e) => ({ ...e, rating: undefined })) })).toEqual({})
    const heavy: SessionLog = { ...lighter, exercises: lighter.exercises.map((e) => ({ ...e, lighter: undefined })) }
    expect(targetAfter(heavy.exercises[0])).toEqual({ kg: 30, reps: 8 })
  })
  it('9. swapping away and back restores the plan\'s sets, reps and weight', () => {
    const p = parsePlanText('Mon\nBarbell bench press 4 × 6 135 lb')
    const f = fin(matchPlan(p))
    const { session, planned } = toSession(f.plan.days[0], { ...ctx, loadout: { ...ctx.loadout, platesKg: [2.5, 5, 10, 20] } }, '2026-01-05')
    const home = session.exercises[0]
    expect(lb(home.plan[0].kg)).toBeGreaterThan(130)
    const away = swapExercise(session, 0, { exId: 'db-bench-press', range: [6, 10], target: { kg: 36, reps: 6 }, first: true, sets: [{ reps: 6, kg: 36, kind: 'work' }, { reps: 6, kg: 36, kind: 'work' }, { reps: 6, kg: 36, kind: 'work' }] })
    expect(away.exercises[0].exId).toBe('db-bench-press')
    const back = swapExercise(away, 0, { ...planned[0], exId: home.exId, sets: [{ reps: 8, kg: 36, kind: 'work' }], target: { kg: 36, reps: 8 }, first: true, source: undefined })
    expect(back.exercises[0].exId).toBe(home.exId)
    expect(back.exercises[0].plan).toEqual(home.plan)
    expect(back.exercises[0].plan).toHaveLength(4)
    expect(back.exercises[0].swappedFrom).toBeUndefined()
  })
  it('10. a plan weight for equipment that is not ticked is kept, and asked once', () => {
    const p = parsePlanText('Mon\nKB swing 3 × 15 35 lb')
    const plan = fin(matchPlan(p)).plan
    const s = toSession(plan.days[0], ctx, '2026-01-05')
    expect(lb(s.planned[0].sets[0].kg)).toBe(35)
    expect(s.planned[0].need).toEqual({ kg: expect.closeTo(15.88, 1), eq: 'kettlebells' })
    // once answered, it is not asked again
    const again = toSession(plan.days[0], { ...ctx, asked: () => true }, '2026-01-05')
    expect(again.planned[0].need).toBeUndefined()
    expect(lb(again.planned[0].sets[0].kg)).toBe(35)
    // saying yes adds it to their kettlebells, and the weight stays
    const yes = toSession(plan.days[0], { ...ctx, loadout: { ...ctx.loadout, kettlebellsKg: [15.88] } }, '2026-01-05')
    expect(lb(yes.planned[0].sets[0].kg)).toBe(35)
    expect(yes.planned[0].need).toBeUndefined()
  })
  it('12. holds are timed: seconds in the review, and a new plank starts at 20 to 30 seconds', () => {
    expect(isHold(getExercise('plank'))).toBe(true)
    expect(rangeFor(getExercise('plank'))).toEqual([20, 30])
    expect(rangeFor(getExercise('db-curl'))).toEqual([8, 12])
    const generated = planOne(getExercise('plank'), { sex: 'male', weightKg: 80, level: 'beginner', equipment: [], injuries: [] } as never, { focus: 'Full body', deload: false, progress: {}, loadout: ctx.loadout })
    expect(generated.sets[0].reps).toBe(20)
    const p = parsePlanText('Mon\nPlank 3 × 40 sec\nSide plank')
    const f = fin(matchPlan(p))
    const [a, b] = f.plan.days[0].blocks.map((x) => x.items[0])
    expect(a).toMatchObject({ repsMin: 40, workSec: 40 })
    expect(b).toMatchObject({ repsMin: 20, repsMax: 30 }) // no numbers written: the timed default
    const s = toSession(f.plan.days[0], ctx, '2026-01-05')
    expect(s.session.exercises[0].plan[0].reps).toBe(40)
  })
})

describe('Step 2C fixes: fewer questions', () => {
  it('11. plural, word order and describing words are exact matches', () => {
    for (const [name, id] of [
      ['Cable Crunches', 'cable-crunch'], ['Triceps Overhead Extension', 'overhead-triceps-extension'], ['Flat DB Bench Press', 'db-bench-press'],
      ['Seated DB Military Press', 'db-shoulder-press'], ['Heavy DB Shrugs', 'db-shrug'], ['Wide-Grip Lat Pulldowns', 'lat-pulldown'],
    ] as const) expect(matchExercise(name), name).toMatchObject({ kind: 'exact', id })
  })
  it('11b. it still asks when it could be a different exercise, and suggests the same equipment first', () => {
    expect(matchExercise('Incline Cable Press').kind).not.toBe('exact')
    expect(matchExercise('Snatch-grip Deadlift').kind).toBe('close')
    expect(matchExercise('Battle rope waves').kind).toBe('none')
    const m = matchExercise('Cable Front Raise')
    if (m.kind === 'close') expect(getExercise(m.id).equipment === 'cables' || getExercise(m.others[0] ?? m.id).equipment === 'cables').toBe(true)
  })
})

describe('Step 2C fixes: the made-up real-world spreadsheet', () => {
  const names = ['Barbell Back Squats', 'Flat DB Bench Press', 'Wide-Grip Lat Pulldowns', 'Seated DB Military Press', 'Cable Crunches', 'Heavy DB Shrugs', 'Triceps Overhead Extension', 'Romanian Deadlifts', 'Leg Press',
    'Face Pulls', 'Hammer Curls', 'Walking Lunges', 'Hip Thrusts', 'Lateral Raises', 'Seated Cable Row', 'Leg Extensions', 'Push-ups', 'Pull-ups', 'Plank', 'Goblet Squat',
    'Dips', 'Back Extension', 'Barbell Row', 'Incline DB Bench Press', 'Skull Crushers', 'Standing Calf Raises', 'Chin-ups', 'Cable Fly', 'Triceps Pushdowns', 'Dumbbell Curls',
    'Machine Chest Press', 'Machine Shoulder Press', 'Bulgarian Split Squats', 'KB Swing', 'Hanging Leg Raise', 'Overhead Press', 'Rear Delt Fly', 'Dumbbell Row', 'Side Plank', "Farmer's Carry"]
  it('imports with the right sets, reps and weights and asks at most 5 questions for 40 exercises', () => {
    const per = 8
    const tabs = [sheet('Overview', [['Welcome'], ['How to use this plan'], ['Rest 90 seconds'], ['Log your weights in the My Weight column']])]
    for (let d = 0; d < 5; d++) {
      const rows: (string | null)[][] = [['5-DAY PLAN'], [`Day ${d + 1} subtitle`], ['Tempo: 2-0-1'], ['Progress counter: 0 / 8'], ['Exercise', 'Target Sets × Reps', 'Target Weight', 'My Weight', 'Set 1', 'Set 2', 'Set 3', 'Form Notes']]
      names.slice(d * per, d * per + per).forEach((n, i) => rows.push([n, i % 2 ? '3–4 × 10–12' : '3 × 8–10', i % 3 === 0 ? '80–85 lbs/hand' : i % 3 === 1 ? 'Normal 10-rep wt' : '95 lbs', null, '☐', '☐', '☐', i === 0 ? 'Slow lowering' : null]))
      rows.push(['Total', null], ['Items', '8'])
      tabs.push(sheet(`Day ${d + 1}`, rows))
    }
    tabs[2].rows.splice(5, 0, ['Rd 1'])
    const p = parsePlanSheets(tabs, { units: 'imperial' })
    const days = matchPlan(p, ['barbell', 'dumbbells', 'machines', 'cables', 'kettlebells'])
    expect(days).toHaveLength(6)
    expect(days[0].skipped).toBe(true)
    expect(days.slice(1).every((d) => d.items.length === 8 && !d.skipped)).toBe(true)
    expect(questions(days, defaultLeft(days)).length).toBeLessThanOrEqual(5)
    const f = fin(days)
    expect(f.plan.days).toHaveLength(5)
    const first = f.plan.days[0].blocks[0].items[0]
    expect(first).toMatchObject({ exId: 'back-squat', sets: 3, repsMin: 8, repsMax: 10, weight: { kind: 'fixed' } })
    expect((first as { weight: { kg: number; perHand?: boolean } }).weight.perHand).toBe(true)
    expect(f.plan.days[0].blocks[1].items[0]).toMatchObject({ sets: 3, repsMin: 10, repsMax: 12, weight: { kind: 'ask', reps: 10 } })
    registerCustomExercises(Object.fromEntries(f.own.map((o) => [o.id, o])))
  })
  it('a circuit tab with Rd 1 to Rd 4 and checkbox columns', () => {
    const p = parsePlanSheets([sheet('Circuit', [['Title row'], ['Exercise', 'Rd 1', 'Rd 2', 'Rd 3', 'Rd 4', 'Done'], ['Goblet squat', '12', '12', '10', '10', '☐'], ['Push-up', '10', '10', '8', '8', '☐']])])
    expect(p.days[0].items.map((i) => [i.rounds, i.roundReps])).toEqual([[4, [12, 12, 10, 10]], [4, [10, 10, 8, 8]]])
  })
})

describe('rating helpers still work for plan lifts', () => {
  it('rateExercise runs on a plan lift', () => {
    const f = fin(matchPlan(parsePlanText('Mon\nDB curl 3 × 8–12 20 lb')))
    let s: SessionLog = { ...toSession(f.plan.days[0], ctx, '2026-01-05').session, started: true }
    for (let i = 0; i < 3; i++) s = logSet(s, 0, { reps: 12, kg: s.exercises[0].plan[0].kg }, 1000 + i)
    const r = rateExercise(s, 0, 'easy', { loadable: ctx.loadout.dumbbellsKg, level: 'beginner' })
    expect(r.result.target.kg).toBeGreaterThanOrEqual(s.exercises[0].plan[0].kg)
  })
})

describe('fewer questions for common ways to write a name', () => {
  it.each([
    ['1-Arm Rev-Grip Pushdown', 'one-arm-reverse-pushdown'], ['Close-Grip V-Bar Pulldown', 'neutral-grip-pulldown'], ['Chest-Supported DB Row', 'db-chest-row'], ['Russian Twists', 'russian-twist'], ['Incline DB Curl', 'incline-db-curl'],
    ['KB Oblique Side Bends', 'kb-side-bend'], ['Seated Side-to-Side Kettlebell Passes', 'kb-seated-pass'], ['Kettlebell Toss Variations', 'kb-toss'],
    ['Rear Delt Pec Deck', 'reverse-pec-deck'], ['Opt. Finisher: Reverse Cable Curls', 'reverse-cable-curl'], ['Finisher - Cable Crunches', 'cable-crunch'],
  ])('%s', (name, id) => expect(matchExercise(name)).toMatchObject({ kind: 'exact', id }))
  it('a twist is never suggested as a swing', () => {
    const m = matchExercise('Russian Side Twists')
    expect(m.kind === 'close' && [m.id, ...m.others].includes('kb-swing')).toBe(false)
  })
  it('asks once for a name used on two days, and uses the answer on both', () => {
    const days = matchPlan(parsePlanText('Mon\nZottman DB Curl 3x10\n\nThu\nZottman DB Curls 3x12'))
    const qs = questions(days)
    expect(qs).toHaveLength(1)
    const f = finalizePlan(days, { [qs[0].key]: 'db-curl' })
    expect(f.plan.days.map((d) => d.blocks[0].items[0])).toMatchObject([{ exId: 'db-curl' }, { exId: 'db-curl' }])
  })
})
