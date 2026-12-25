import { describe, expect, it } from 'vitest'
import readXlsx from 'read-excel-file/node'
import writeExcelFile from 'write-excel-file/node'
import { EXERCISES, getExercise } from '../data/exercises'
import { matchExercise, tidyName, similarity, makeOwnExercise } from './exmatch'
import { parsePlanCsv, parsePlanSheets, parsePlanText, parseCsvRows, extract, type ParsedPlan } from './planparse'
import { finalizePlan, matchPlan, questions, unanswered, toSession, type MDay, type ToSessionCtx } from './plandraft'
import { buildSteps, gymDone, pending, currentStep } from './gym'
import { blockSeconds, layoutTimes } from './blocks'
import { logSet, type SessionLog } from './session'
import { registerCustomExercises } from '../data/exercises'

// A made-up 5-day plan. Not a real person's plan: every name, weight and note below is invented for tests.
const S = (v: string) => ({ value: v, type: String })
const row = (...c: (string | null)[]) => c.map((x) => (x === null ? null : S(x)))
const sheets = [
  { sheet: 'Mon - Upper', data: [
    row('Exercise', 'Sets x Reps', 'Weight', 'Notes'),
    row('Warm-up', null, null, null),
    row('Arm circles', '2 × 10', null, null),
    row('Treadmill walk', '5 min', null, null),
    row('Workout', null, null, null),
    row('DB Bench Press (flat)', '3 × 8–10', '85 lbs/hand', 'Slow lowering'),
    row('Lat Pull Down', '3 × 10–12', 'Normal 10-rep wt', null),
    row('Barbell row or Seated cable row', '3x8-10', '100 lbs', 'Pick one'),
  ] },
  { sheet: 'Tue - Lower', data: [
    row('Exercise', 'Sets x Reps', 'Weight', 'Notes'),
    row('Back squat', '4 × 5–6', '135 lb', null),
    row('RDL', '3 × 8', '95 lb', 'Hips back'),
    row("Battle rope waves", '3 × 40 sec', null, 'Heavy but tidy'),
  ] },
  { sheet: 'Wed - Circuit', data: [
    row('Exercise', 'Rd 1', 'Rd 2', 'Rd 3', 'Rd 4', 'Notes'),
    row('Goblet squat', '12', '12', '10', '10', null),
    row('KB Swing', '15', '15', '15', '15', null),
    row('Push-up', '10', '10', '8', '8', 'Chest to floor'),
  ] },
  { sheet: 'Thu - Push', data: [
    row('Exercise', 'Sets x Reps', 'Weight', 'Notes'),
    row('DB Bench Press', '3 × 8–10', '15–20% lighter than Mon', null),
    row('Lateral raize', '3 × 12–15', '15 lb', null),
  ] },
  { sheet: 'Fri - Cardio', data: [
    row('Exercise', 'Time', 'Speed', 'Incline', 'Notes'),
    row('Treadmill', '25–30 min', '3.5 mph', '8%', 'Keep it steady'),
    row('Plank', '3 × 30 sec', null, null, null),
  ] },
]

async function parseXlsx(): Promise<ParsedPlan> {
  const buf = await writeExcelFile(sheets).toBuffer()
  const read = await readXlsx(buf)
  return parsePlanSheets(read.map((s) => ({ name: s.sheet, rows: s.data })), { units: 'imperial' })
}

describe('reading a plan: a made-up 5-day spreadsheet', () => {
  it('one tab per day gives one workout per day', async () => {
    const p = await parseXlsx()
    expect(p.days.map((d) => d.name)).toEqual(['Mon - Upper', 'Tue - Lower', 'Wed - Circuit', 'Thu - Push', 'Fri - Cardio'])
    expect(p.days.map((d) => d.weekday)).toEqual([0, 1, 2, 3, 4])
    expect(p.warnings).toEqual([])
  })
  it('"3 × 8–10" is 3 sets of 8 to 10 reps, and "3x8-10" too', async () => {
    const p = await parseXlsx()
    const bench = p.days[0].items.find((i) => /bench/i.test(i.names[0]))!
    expect([bench.sets, bench.repsMin, bench.repsMax]).toEqual([3, 8, 10])
    const row = p.days[0].items.find((i) => /barbell row/i.test(i.names[0]))!
    expect([row.sets, row.repsMin, row.repsMax]).toEqual([3, 8, 10])
  })
  it('"85 lbs/hand" is 85 lb in each hand', async () => {
    const p = await parseXlsx()
    const bench = p.days[0].items[2]
    expect(bench.weight).toEqual({ kind: 'fixed', kg: 38.56, perHand: true })
  })
  it('"Normal 10-rep wt" is left blank and asked at the first set', async () => {
    const p = await parseXlsx()
    expect(p.days[0].items.find((i) => /pull/i.test(i.names[0]))!.weight).toEqual({ kind: 'ask', reps: 10 })
  })
  it('"15–20% lighter than Mon" is worked out from Monday', async () => {
    const p = await parseXlsx()
    expect(p.days[3].items[0].weight).toEqual({ kind: 'relative', refDay: 0, lo: 15, hi: 20, dir: 'lighter' })
  })
  it('"A or B" gives two names', async () => {
    const p = await parseXlsx()
    expect(p.days[0].items.find((i) => i.names.length === 2)!.names).toEqual(['Barbell row', 'Seated cable row'])
  })
  it('"Warm-up" rows go to the warm-up part', async () => {
    const p = await parseXlsx()
    expect(p.days[0].items.filter((i) => i.part === 'warmup').map((i) => i.names[0])).toEqual(['Arm circles', 'Treadmill walk'])
    expect(p.days[0].items.filter((i) => i.part === 'workout')).toHaveLength(3)
  })
  it('"Rd 1" to "Rd 4" columns are a circuit of four rounds', async () => {
    const p = await parseXlsx()
    const items = p.days[2].items
    expect(items).toHaveLength(3)
    expect(items.every((i) => i.rounds === 4)).toBe(true)
    expect(items[0].roundReps).toEqual([12, 12, 10, 10])
    expect(items[2].roundReps).toEqual([10, 10, 8, 8])
  })
  it('"25–30 min", speed and incline are a timed cardio block', async () => {
    const p = await parseXlsx()
    const t = p.days[4].items[0]
    expect(t.seconds).toBe(1650)
    expect(t.speed).toBe('3.5 mph')
    expect(t.incline).toBe('8%')
    expect(t.sets).toBeUndefined()
  })
  it('notes are kept, and bracketed notes are set aside from the name', async () => {
    const p = await parseXlsx()
    expect(p.days[0].items[2].notes).toEqual(['flat', 'Slow lowering'])
    expect(p.days[0].items[2].names).toEqual(['DB Bench Press'])
  })
  it('a hold "3 × 30 sec" keeps 30 seconds a set', async () => {
    const p = await parseXlsx()
    const plank = p.days[4].items[1]
    expect([plank.sets, plank.setSeconds]).toEqual([3, 30])
  })
})

describe('reading a plan: pasted text and csv', () => {
  const text = `Monday - Upper
Warm-up
Arm circles 2 x 10
Bench press 3 × 8–10 85 lbs/hand
Cable row 3 sets of 10-12 Normal 10-rep wt
Tuesday
Treadmill 25–30 min 3.5 mph 6% incline
Wed:
Squat 4x5 135 lb`
  it('splits days on headings and reads inline numbers', () => {
    const p = parsePlanText(text)
    expect(p.days.map((d) => d.name)).toEqual(['Monday - Upper', 'Tuesday', 'Wed'])
    expect(p.days[0].items[0].part).toBe('warmup')
    expect(p.days[0].items[1]).toMatchObject({ names: ['Bench press'], sets: 3, repsMin: 8, repsMax: 10, weight: { kind: 'fixed', perHand: true } })
    expect(p.days[0].items[2]).toMatchObject({ names: ['Cable row'], sets: 3, repsMin: 10, repsMax: 12, weight: { kind: 'ask', reps: 10 } })
    expect(p.days[1].items[0]).toMatchObject({ seconds: 1650, speed: '3.5 mph', incline: '6%' })
    expect(p.days[2].items[0]).toMatchObject({ names: ['Squat'], sets: 4, repsMin: 5, repsMax: 5 })
  })
  it('csv with quotes and commas inside cells', () => {
    const csv = 'Monday\nExercise,Sets x Reps,Weight,Notes\n"Press, overhead",3 × 8–10,40 kg,"Brace, then press"\n'
    expect(parseCsvRows(csv)[2]).toEqual(['Press, overhead', '3 × 8–10', '40 kg', 'Brace, then press'])
    const p = parsePlanCsv(csv, { units: 'metric' })
    expect(p.days[0].items[0]).toMatchObject({ names: ['Press, overhead'], sets: 3, weight: { kind: 'fixed', kg: 40 }, notes: ['Brace, then press'] })
  })
  it('bare numbers in a weight column use the person\'s units', () => {
    const csv = 'Mon\nExercise,Sets,Reps,Weight\nCurl,3,10,20\n'
    expect(parsePlanCsv(csv, { units: 'metric' }).days[0].items[0].weight).toEqual({ kind: 'fixed', kg: 20 })
    expect(parsePlanCsv(csv, { units: 'imperial' }).days[0].items[0].weight).toEqual({ kind: 'fixed', kg: 9.07 })
  })
  it('never throws on rubbish', () => {
    for (const t of ['', '\n\n', '\t\t', '3 × 8', '%%%', 'Mon\nMon\nMon', 'x'.repeat(5000), '1\t2\t3\n4\t5\t6', 'Day 1\n' + 'Curl 3x\n'.repeat(500), '\u0000\u0001', '"""', 'Rd 1 Rd 2\n1\t2']) {
      expect(() => parsePlanText(t)).not.toThrow()
      expect(() => parsePlanCsv(t)).not.toThrow()
    }
  })
  it('extract reads weights in lb, kg and #', () => {
    expect(extract('50 kg each').weight).toEqual({ kind: 'fixed', kg: 50, perHand: true })
    expect(extract('135#').weight).toEqual({ kind: 'fixed', kg: 61.23 })
    expect(extract('bodyweight').weight).toEqual({ kind: 'none' })
  })
})

describe('matching exercise names', () => {
  it('tidies names: DB, KB, brackets', () => {
    expect(tidyName('DB Bench Press (flat)')).toEqual({ core: ['bench', 'press'], loose: ['bench', 'press'], equip: 'dumbbells', notes: ['flat'] })
    expect(tidyName('KB Swings').equip).toBe('kettlebells')
  })
  it('matches on name or nickname with the same equipment', () => {
    expect(matchExercise('DB Bench Press (flat)')).toMatchObject({ kind: 'exact', id: 'db-bench-press' })
    expect(matchExercise('Bench press')).toMatchObject({ kind: 'exact', id: 'bench-press' })
    expect(matchExercise('RDL')).toMatchObject({ kind: 'exact', id: 'romanian-deadlift' })
    expect(matchExercise('Lat Pull Down')).toMatchObject({ kind: 'exact', id: 'lat-pulldown' })
    expect(matchExercise('KB goblet squat')).toMatchObject({ kind: 'exact', id: 'kb-goblet-squat' })
    expect(matchExercise('Goblet squat')).toMatchObject({ kind: 'exact', id: 'goblet-squat' })
    expect(matchExercise('Cable lateral raise')).toMatchObject({ kind: 'exact', id: 'cable-lateral-raise' })
  })
  it('the same name with other equipment is not an exact match', () => {
    const m = matchExercise('Barbell goblet squat')
    expect(m.kind).not.toBe('exact')
  })
  it('a close match only: asks, never swaps silently', () => {
    const m = matchExercise('Lateral raize')
    expect(m.kind).toBe('close')
    if (m.kind === 'close') expect(['lateral-raise', 'cable-lateral-raise']).toContain(m.id)
    expect(matchExercise('Incline benchpress').kind).not.toBe('exact')
  })
  it('no match: the caller keeps it as the person\'s own exercise', () => {
    expect(matchExercise("Battle rope waves").kind).toBe('none')
    expect(matchExercise('Tire flip').kind).toBe('none')
    expect(matchExercise('').kind).toBe('none')
    expect(matchExercise('(note only)').kind).toBe('none')
  })
  it('every nickname points at a real exercise, and the 13 new moves are in the library', async () => {
    const { NICKNAMES } = await import('../data/exercises')
    for (const id of Object.keys(NICKNAMES)) expect(EXERCISES.some((e) => e.id === id), id).toBe(true)
    for (const name of ['Machine row', 'Kettlebell around-the-world', 'Kettlebell side swing', 'Kettlebell side bend', 'Seated kettlebell pass', 'Kettlebell toss', 'Incline front raise', 'One-arm reverse-grip pushdown', 'Single-arm pushdown', 'Weighted plank', 'Neutral-grip pulldown', 'Reverse cable curl', 'Reverse cable fly']) {
      const m = matchExercise(name)
      expect(m.kind, name).toBe('exact')
      if (m.kind === 'exact') { const e = getExercise(m.id); expect(e.steps.length).toBeGreaterThan(1); expect(e.tips.length).toBeGreaterThan(0) }
    }
  })
  it('similarity is forgiving of one-letter typos', () => {
    expect(similarity(['lateral', 'raise'], ['lateral', 'raize'])).toBe(1)
    expect(similarity(['squat'], ['curl'])).toBeLessThan(0.4)
  })
  it('own exercises get a stable id and a readable name', () => {
    const e = makeOwnExercise("Battle rope waves (heavy)")
    expect(e.id).toBe(makeOwnExercise("Battle rope waves").id)
    expect(e.name).toBe("Battle rope waves")
    expect(e.custom).toBe(true)
  })
})

// ---- review and save ------------------------------------------------------------------------------
const ctx: ToSessionCtx = {
  loadout: { units: 'imperial', platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [4, 8, 12, 16, 20, 24, 28, 32, 36, 40], kettlebellsKg: [8, 12, 16] },
  progress: {}, deload: false, startKg: () => 20, refKg: () => undefined,
}

describe('review and save', () => {
  it('asks about close matches and saves nothing until every one is answered', async () => {
    const p = await parseXlsx()
    const days: MDay[] = matchPlan(p, ['barbell', 'dumbbells', 'machines', 'cables'])
    const qs = questions(days)
    expect(qs.map((q) => q.name)).toEqual(['Lateral raize'])
    expect(unanswered(days, {})).toHaveLength(1)
    expect(unanswered(days, { [qs[0].key]: 'own' })).toHaveLength(0)
  })
  it('imports the whole spreadsheet after review', async () => {
    const p = await parseXlsx()
    const days = matchPlan(p, ['barbell', 'dumbbells', 'machines', 'cables'])
    const q = questions(days)[0]
    const f = finalizePlan(days, { [q.key]: q.id }, {}, 5)
    const plan = f.plan
    expect(plan.days).toHaveLength(5)
    expect(plan.days.map((d) => d.weekday)).toEqual([0, 1, 2, 3, 4])
    const mon = plan.days[0]
    expect(mon.blocks.map((b) => b.part)).toEqual(['warmup', 'workout', 'workout', 'workout'])
    const bench = mon.blocks[1].items[0]
    expect(bench).toMatchObject({ type: 'lift', exId: 'db-bench-press', sets: 3, repsMin: 8, repsMax: 10, note: 'flat · Slow lowering' })
    expect(mon.blocks[2].items[0]).toMatchObject({ exId: 'lat-pulldown', weight: { kind: 'ask', reps: 10 } })
    const aOrB = mon.blocks[3].items[0]
    expect(aOrB).toMatchObject({ exId: 'barbell-row', alts: ['seated-cable-row'] })
    const circuit = plan.days[2].blocks[0]
    expect(circuit.kind).toBe('circuit')
    expect(circuit.rounds).toBe(4)
    expect(circuit.items).toHaveLength(3)
    expect(plan.days[4].blocks[0]).toMatchObject({ kind: 'timed', items: [{ type: 'move', name: 'Treadmill', seconds: 1650, speed: '3.5 mph', incline: '8%' }] })
    expect(plan.days[3].blocks[1].items[0]).toMatchObject({ exId: q.id })
    expect(f.own.map((o) => o.name)).toEqual(["Battle rope waves"])
  })
  it('the swap picks which of "A or B" leads, and the other is the one-tap swap', async () => {
    const p = await parseXlsx()
    const days = matchPlan(p)
    const row = days[0].items.findIndex((m) => m.item.names.length === 2)
    const f = finalizePlan(days, { [questions(days)[0].key]: 'own' }, { [`0.${row}`]: 1 }, 5)
    const lift = f.plan.days[0].blocks.flatMap((b) => b.items).find((i) => i.type === 'lift' && i.alts)!
    expect(lift).toMatchObject({ exId: 'seated-cable-row', alts: ['barbell-row'] })
  })
  it('Monday\'s logged weight becomes Thursday\'s lighter weight, from weights the person owns', async () => {
    const p = await parseXlsx()
    const days = matchPlan(p)
    const f = finalizePlan(days, { [questions(days)[0].key]: 'own' }, {}, 5)
    const thu = f.plan.days[3]
    const withRef = toSession(thu, { ...ctx, refKg: (d, id) => (d === 0 && id === 'db-bench-press' ? 36.29 : undefined) }, '2026-01-08')
    const kg = withRef.planned[0].sets[0].kg
    expect(kg).toBe(28) // 80 lb less 17.5% = 66 lb (29.9 kg); the nearest dumbbell owned is 28 kg
    expect(ctx.loadout.dumbbellsKg.some((x) => Math.abs(x - kg) < 0.01)).toBe(true)
    expect(withRef.planned[0].ask).toBeUndefined()
    const noRef = toSession(thu, ctx, '2026-01-08')
    expect(noRef.planned[0].ask).toEqual({ reps: 10 }) // Monday not logged yet: asked
  })
  it('a plan weight is snapped to what the person can load', async () => {
    const p = await parseXlsx()
    const days = matchPlan(p)
    const f = finalizePlan(days, { [questions(days)[0].key]: 'own' }, {}, 5)
    const s = toSession(f.plan.days[0], ctx, '2026-01-05')
    const bench = s.planned.find((x) => x.exId === 'db-bench-press')!
    expect(ctx.loadout.dumbbellsKg.some((x) => Math.abs(x - bench.sets[0].kg) < 0.01)).toBe(true)
    const ask = s.planned.find((x) => x.exId === 'lat-pulldown')!
    expect(ask.ask).toEqual({ reps: 10 })
  })
})

describe('imported plans run in gym mode', () => {
  it('a whole imported day runs from warm-up to cool-down using only Done', async () => {
    const p = await parseXlsx()
    const days = matchPlan(p)
    const f = finalizePlan(days, { [questions(days)[0].key]: 'own' }, {}, 5)
    for (const d of f.plan.days) {
      const { session, layout } = toSession(d, ctx, '2026-01-05')
      let s: SessionLog = { ...session, layout, started: true }
      const steps = buildSteps(layout, s)
      expect(steps.length).toBeGreaterThan(0)
      let guard = 0, t = 1_000_000
      while (currentStep(s, steps) && guard++ < 400) { const st = currentStep(s, steps)!; const e = st.ex !== undefined ? s.exercises[st.ex] : undefined; s = gymDone(s, steps, st, { reps: e?.plan[0].reps ?? 1, kg: e?.plan[0].kg ?? 0 }, (t += 1000)); s = { ...s, clock: undefined } }
      expect(pending(s, steps)).toHaveLength(0)
      expect(layoutTimes(layout, s).totalSec).toBeGreaterThan(0)
    }
  })
  it('an unknown exercise is kept, logged and timed', async () => {
    const p = await parseXlsx()
    const days = matchPlan(p)
    const f = finalizePlan(days, { [questions(days)[0].key]: 'own' }, {}, 5)
    registerCustomExercises(Object.fromEntries(f.own.map((o) => [o.id, o])))
    const tue = f.plan.days[1]
    const { session, layout } = toSession(tue, ctx, '2026-01-06')
    const idx = session.exercises.findIndex((e) => e.exId.startsWith('own:'))
    expect(idx).toBeGreaterThanOrEqual(0) // kept
    expect(getExercise(session.exercises[idx].exId).name).toBe("Battle rope waves")
    const logged = logSet({ ...session, started: true }, idx, { reps: 40, kg: 20 }, 1)
    expect(logged.exercises[idx].sets).toHaveLength(1) // logged
    const block = layout.blocks.find((b) => b.items.some((i) => i.type === 'lift' && i.ex === idx))!
    expect(blockSeconds(block, session)).toBeGreaterThan(3 * 40) // timed: 40 s a set plus rests
    expect(block.items[0]).toMatchObject({ extra: { workSec: 40 } })
  })
  it('a plan row that is only a time stays a timed block', async () => {
    const p = parsePlanText('Mon\nSled push 5 min\nBike 20 min 12 mph')
    const f = finalizePlan(matchPlan(p), {}, {}, 3)
    const { layout } = toSession(f.plan.days[0], ctx, '2026-01-05')
    expect(layout.blocks.every((b) => b.kind === 'timed')).toBe(true)
  })
  it('the deload week keeps the exercises and trims sets to 2', async () => {
    const p = await parseXlsx()
    const days = matchPlan(p)
    const f = finalizePlan(days, { [questions(days)[0].key]: 'own' }, {}, 5)
    const s = toSession(f.plan.days[1], { ...ctx, deload: true }, '2026-01-06')
    expect(s.planned.every((x) => x.sets.length <= 2)).toBe(true)
  })
})
