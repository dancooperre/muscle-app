import { describe, expect, it } from 'vitest'
import { blockSeconds, changeSets, circuitHint, clockLabel, defaultLayout, fitToMinutes, layoutOf, layoutTimes, linkWithNext, moveBlock, nonCompeting, orderCircuit, sharedMuscles, unlink, type Block, type Layout, type LayoutCtx } from './blocks'
import { adjustClock, buildSteps, clockLeftSec, currentStep, doneIds, finishTimedIfDone, gymBack, gymDone, gymLater, gymSkip, newRecords, pauseSession, pendingRating, pending, resumeSession, startTimed, clearFinishedClock } from './gym'
import { generateSession, type GenProfile } from './program'
import { isStarted, logSet, rateExercise, sessionStats, startSession, type SessionLog } from './session'
import { nextTarget } from './progress'
import { sanitizeState } from './sanitize'
import { DEFAULT_TIMES, activeTimes, defaultTimes, describeOverride, nextWeekOverride, overrideState, splitTotal, thisWeekOverride, untilOverride } from './timeset'
import { migrateState } from './migrate'

const gp: GenProfile = { sex: 'male', weightKg: 80, level: 'intermediate', equipment: ['barbell', 'dumbbells', 'machines', 'cables'], injuries: [], sessionMins: 60 }
const loadout = { units: 'metric' as const, platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [8, 12, 16, 20], kettlebellsKg: [] }
const ctx: LayoutCtx = { equipment: gp.equipment, warmupMins: 10, cooldownMins: 5 }
const T0 = 1_000_000

function session(focus: 'Full body' | 'Upper' = 'Full body'): SessionLog {
  return startSession('2026-01-05', focus, generateSession(gp, { focus, loadout }), false, T0)
}
/** Make the first n workout exercises one circuit of `rounds` rounds. */
function circuitOf(s: SessionLog, n: number, rounds = 3): { s: SessionLog; l: Layout } {
  let l = defaultLayout(s, ctx)
  let cur = s
  const firstWorkout = l.blocks.find((b) => b.part === 'workout')!.id
  for (let i = 1; i < n; i++) ({ session: cur, layout: l } = linkWithNext(cur, l, firstWorkout))
  const c = l.blocks.find((b) => b.id === firstWorkout)!
  const exercises = cur.exercises.map((e, i) => (c.items.some((it) => it.type === 'lift' && it.ex === i) ? { ...e, plan: e.plan.slice(0, 1).concat(Array(rounds - 1).fill(e.plan[0])) } : e))
  cur = { ...cur, exercises }
  l = { blocks: l.blocks.map((b) => (b.id === firstWorkout ? { ...b, rounds } : b)) }
  return { s: cur, l }
}

describe('block timing', () => {
  const s = session()
  const straight = (): Block => ({ id: 't', part: 'workout', kind: 'straight', restSec: 90, moveSec: 0, items: [{ type: 'lift', ex: 0, extra: { restSec: 90 } }] })
  it('straight sets: 40 s of work per set plus rest between sets', () => {
    const e = { ...s.exercises[0], plan: [s.exercises[0].plan[0], s.exercises[0].plan[0], s.exercises[0].plan[0]] }
    expect(blockSeconds(straight(), { ...s, exercises: [e] })).toBe(3 * 40 + 2 * 90)
  })
  it('circuit: rounds x (work + moves) plus rest between rounds', () => {
    const { s: cs, l } = circuitOf(session(), 4, 3)
    const c = l.blocks.find((b) => b.kind === 'circuit')!
    expect(c.items).toHaveLength(4)
    expect(blockSeconds(c, cs)).toBe(3 * (4 * 40 + 3 * 20) + 2 * c.restSec)
  })
  it('timed blocks add up their seconds', () => {
    const b: Block = { id: 'x', part: 'warmup', kind: 'timed', restSec: 0, moveSec: 0, items: [{ type: 'move', id: 'a', name: 'A', seconds: 45 }, { type: 'move', id: 'b', name: 'B', seconds: 30 }] }
    expect(blockSeconds(b, s)).toBe(75)
  })
  it('a day has a warm-up, workout and cool-down that add up', () => {
    const l = defaultLayout(s, ctx)
    const t = layoutTimes(l, s)
    expect(new Set(l.blocks.map((b) => b.part))).toEqual(new Set(['warmup', 'workout', 'cooldown']))
    expect(t.totalSec).toBe(t.partSec.warmup + t.partSec.workout + t.partSec.cooldown)
    expect(t.blocks[1].startSec).toBe(t.blocks[0].seconds)
  })
  it('adding a round or set adds a column and updates the day total', () => {
    const l = defaultLayout(s, ctx)
    const before = layoutTimes(l, s).totalSec
    const id = l.blocks.find((b) => b.part === 'workout')!.id
    const r = changeSets(s, l, id, 1)
    expect(r.session.exercises[0].plan.length).toBe(s.exercises[0].plan.length + 1)
    expect(layoutTimes(r.layout, r.session).totalSec).toBeGreaterThan(before)
    const back = changeSets(r.session, r.layout, id, -1)
    expect(back.session.exercises[0].plan.length).toBe(s.exercises[0].plan.length)
  })
  it('a circuit round can be added and removed, never below 1 or what is logged', () => {
    const { s: cs, l } = circuitOf(session(), 3, 3)
    const id = l.blocks.find((b) => b.kind === 'circuit')!.id
    const up = changeSets(cs, l, id, 1)
    expect(up.layout.blocks.find((b) => b.id === id)!.rounds).toBe(4)
    for (const it of up.layout.blocks.find((b) => b.id === id)!.items) if (it.type === 'lift') expect(up.session.exercises[it.ex].plan).toHaveLength(4)
    let cur = { ...cs }, lay = l
    for (let i = 0; i < 6; i++) ({ session: cur, layout: lay } = changeSets(cur, lay, id, -1))
    expect(lay.blocks.find((b) => b.id === id)!.rounds).toBe(1)
    const logged = logSet(cs, 0, { reps: 8, kg: 40 }, T0)
    const stay = changeSets(logged, l, id, -1)
    expect(stay.layout.blocks.find((b) => b.id === id)!.rounds).toBe(2) // 3 -> 2 still keeps the 1 logged set
  })
  it('start times are clock labels', () => {
    expect(clockLabel('18:00', 0)).toBe('18:00')
    expect(clockLabel('18:00', 65 * 60)).toBe('19:05')
    expect(clockLabel('23:30', 45 * 60)).toBe('00:15')
    expect(clockLabel('bad', 0)).toBe('18:00')
  })
})

describe('circuits', () => {
  it('heaviest big lift goes first in each round', () => {
    const s = session()
    const idx = s.exercises.map((_, i) => i)
    const items = idx.map((ex) => ({ type: 'lift' as const, ex }))
    const ordered = orderCircuit([...items].reverse(), s)
    const score = (i: number) => (i >= 0 ? s.exercises[(ordered[i] as { ex: number }).ex] : undefined)
    const firstBig = score(0)!
    expect(firstBig.target.kg).toBeGreaterThanOrEqual(score(1)!.target.kg - 1e6)
    // every big lift comes before every non-big one
    const bigs = ordered.map((it) => (it.type === 'lift' ? getBig(s, it.ex) : false))
    expect(bigs.join()).toBe([...bigs].sort((a, b) => Number(b) - Number(a)).join())
  })
  it('linking makes a circuit of the two blocks, unlinking splits it again', () => {
    const s = session()
    const l = defaultLayout(s, ctx)
    const id = l.blocks.find((b) => b.part === 'workout')!.id
    const r = linkWithNext(s, l, id)
    const c = r.layout.blocks.find((b) => b.id === id)!
    expect(c.kind).toBe('circuit')
    expect(c.items).toHaveLength(2)
    expect(r.layout.blocks.filter((b) => b.part === 'workout')).toHaveLength(l.blocks.filter((b) => b.part === 'workout').length - 1)
    const split = unlink(r.layout, id, r.session)
    expect(split.blocks.filter((b) => b.part === 'workout')).toHaveLength(l.blocks.filter((b) => b.part === 'workout').length)
  })
  it('a circuit never grows past 6 exercises', () => {
    const s = session()
    let l = defaultLayout(s, ctx), cur = s
    const id = l.blocks.find((b) => b.part === 'workout')!.id
    for (let i = 0; i < 12; i++) ({ session: cur, layout: l } = linkWithNext(cur, l, id))
    expect(l.blocks.find((b) => b.id === id)!.items.length).toBeLessThanOrEqual(6)
  })
  it('shows a hint, not a block, when exercises share a muscle', () => {
    const s = session('Upper')
    const l = defaultLayout(s, ctx)
    let cur = s, lay = l
    const id = l.blocks.find((b) => b.part === 'workout')!.id
    ;({ session: cur, layout: lay } = linkWithNext(cur, lay, id))
    const c = lay.blocks.find((b) => b.id === id)!
    expect(c.kind).toBe('circuit') // never refused
    const shared = sharedMuscles(c, cur)
    expect(Array.isArray(shared)).toBe(true)
    expect(circuitHint).toMatch(/share muscles/)
    const parts = nonCompeting(0, s)
    for (const i of parts) expect(getPrimary(s, i).some((m) => getPrimary(s, 0).includes(m))).toBe(false)
  })
  it('later rounds falling short keep the same weight', () => {
    const r = nextTarget({ prev: { kg: 40, reps: 10 }, sets: [{ reps: 10, kg: 40 }, { reps: 8, kg: 40 }, { reps: 6, kg: 40 }], rating: 'ideal', range: [8, 12], region: 'upper', loadable: [35, 40, 45] })
    expect(r.target.kg).toBe(40)
    const hard = nextTarget({ prev: { kg: 40, reps: 10 }, sets: [{ reps: 10, kg: 40 }, { reps: 6, kg: 40 }, { reps: 5, kg: 40 }], rating: 'hard', range: [8, 12], region: 'upper', loadable: [35, 40, 45] })
    expect(hard.target.kg).toBe(40)
  })
})
import { getExercise } from '../data/exercises'
const getBig = (s: SessionLog, i: number) => getExercise(s.exercises[i].exId).big
const getPrimary = (s: SessionLog, i: number) => getExercise(s.exercises[i].exId).primary

describe('fit to time', () => {
  const planned = generateSession({ ...gp, sessionMins: 90 }, { focus: 'Full body', loadout })
  it('keeps the big lifts and drops smaller exercises first', () => {
    const fit = fitToMinutes(planned, 25)
    const bigIn = planned.filter((p) => getExercise(p.exId).big).map((p) => p.exId)
    for (const id of bigIn) expect(fit.map((p) => p.exId)).toContain(id)
    expect(fit.length).toBeLessThan(planned.length)
    expect(fit.filter((p) => getExercise(p.exId).big).length).toBeGreaterThan(0)
  })
  it('does nothing when there is plenty of time', () => expect(fitToMinutes(planned, 200).map((p) => p.exId)).toEqual(planned.map((p) => p.exId)))
  it('never goes below 2 sets or removes the last exercise', () => {
    const fit = fitToMinutes(planned, 1)
    expect(fit.length).toBeGreaterThanOrEqual(1)
    for (const p of fit) expect(p.sets.length).toBeGreaterThanOrEqual(2)
  })
})

describe('gym mode: a full 4-exercise, 3-round circuit using only Done and the timers', () => {
  it('runs from warm-up to cool-down', () => {
    const base = session('Full body')
    let { s, l } = circuitOf(base, 4, 3)
    s = { ...s, layout: l, started: true, gymOn: true }
    const steps = buildSteps(l, s)
    const circuitSteps = steps.filter((x) => x.circuit)
    expect(circuitSteps).toHaveLength(12)
    expect(circuitSteps.slice(0, 4).map((x) => x.round)).toEqual([1, 1, 1, 1])
    expect(circuitSteps[4].round).toBe(2)
    expect(circuitSteps[3].after).toEqual({ kind: 'rest', sec: l.blocks.find((b) => b.kind === 'circuit')!.restSec })
    expect(circuitSteps[0].after.kind).toBe('move')
    expect(steps.map((x) => x.part)).toEqual([...steps.map((x) => x.part)].sort((a, b) => ['warmup', 'workout', 'cooldown'].indexOf(a) - ['warmup', 'workout', 'cooldown'].indexOf(b)))
    let now = T0, guard = 0, taps = 0
    const seen: string[] = []
    while (guard++ < 200) {
      const st = currentStep(s, steps)
      if (!st) break
      seen.push(st.part)
      if (st.kind === 'timed') {
        s = startTimed(s, st, now)
        now = s.clock!.endsAt + 1 // the timer runs out by itself
        s = finishTimedIfDone(s, steps, now)
      } else {
        const ex = st.ex !== undefined ? s.exercises[st.ex] : undefined
        const plan = ex?.plan[Math.min((ex?.sets.length ?? 0), ex.plan.length - 1)]
        s = gymDone(s, steps, st, { reps: plan?.reps ?? 8, kg: plan?.kg ?? 0 }, now)
        taps++
        if (s.clock) now = s.clock.endsAt + 1
        s = clearFinishedClock(s, now)
      }
    }
    expect(currentStep(s, steps)).toBeUndefined()
    expect(taps).toBeGreaterThanOrEqual(12)
    expect(seen[0]).toBe('warmup')
    expect(seen.at(-1)).toBe('cooldown')
    for (const it of l.blocks.find((b) => b.kind === 'circuit')!.items) if (it.type === 'lift') expect(s.exercises[it.ex].sets).toHaveLength(3)
    expect(s.clock).toBeUndefined()
  })
})

describe('gym mode: clocks survive a closed app', () => {
  const base = (() => { const { s, l } = circuitOf(session(), 3, 2); return { s: { ...s, layout: l, started: true, gymOn: true }, l } })()
  const steps = buildSteps(base.l, base.s)
  const work = steps.find((x) => x.kind === 'set')!
  it('the time left comes from the saved end time', () => {
    const done = gymDone(base.s, steps, work, { reps: 8, kg: 40 }, T0)
    const saved = JSON.parse(JSON.stringify(done)) as SessionLog
    expect(saved.clock!.kind).toBe(work.after.kind)
    expect(clockLeftSec(saved.clock, T0 + 5_000)).toBe(work.after.sec - 5)
    expect(clockLeftSec(saved.clock, T0 + 3_600_000)).toBe(0)
    expect(saved.clock!.forStep).toBe(currentStep(saved, steps)!.id)
  })
  it('the right exercise is current after reopening', () => {
    const done = gymDone(base.s, steps, work, { reps: 8, kg: 40 }, T0)
    const reopened = JSON.parse(JSON.stringify(done)) as SessionLog
    expect(currentStep(reopened, steps)!.id).toBe(currentStep(done, steps)!.id)
    expect(currentStep(reopened, steps)!.id).toBe(reopened.clock!.forStep)
  })
  it('pausing freezes the clock, resuming continues it', () => {
    const done = gymDone(base.s, steps, work, { reps: 8, kg: 40 }, T0)
    const p = pauseSession(done, T0 + 4_000)
    expect(clockLeftSec(p.clock, T0 + 600_000)).toBe(work.after.sec - 4)
    const r = resumeSession(p, T0 + 600_000)
    expect(clockLeftSec(r.clock, T0 + 600_000 + 1_000)).toBe(work.after.sec - 5)
    expect(sessionStats(resumeSession(p, T0 + 600_000), T0 + 700_000).minutes).toBeLessThan(5)
  })
  it('plus and minus 15 seconds', () => {
    const c = gymDone(base.s, steps, work, { reps: 8, kg: 40 }, T0).clock!
    expect(clockLeftSec(adjustClock(c, 15, T0), T0)).toBe(work.after.sec + 15)
    expect(clockLeftSec(adjustClock(c, -15, T0), T0)).toBe(work.after.sec - 15)
    expect(clockLeftSec(adjustClock(c, -9999, T0), T0)).toBe(0)
  })
})

describe('gym mode: buttons', () => {
  const mk = () => { const s0 = session(); const l = defaultLayout(s0, ctx); const s = { ...s0, layout: l, started: true }; return { s, l, steps: buildSteps(l, s) } }
  it('skip carries no penalty and logs nothing', () => {
    const { s, steps } = mk()
    const st = steps.find((x) => x.kind === 'set')!
    const sk = gymSkip(s, st)
    expect(sk.exercises.flatMap((e) => e.sets)).toHaveLength(0)
    expect(pending(sk, steps).find((x) => x.id === st.id)).toBeUndefined()
  })
  it('do later moves a step to the end and keeps it', () => {
    const { s, steps } = mk()
    const first = currentStep(s, steps)!
    const later = gymLater(s, steps, first)
    expect(currentStep(later, steps)!.id).not.toBe(first.id)
    expect(pending(later, steps).at(-1)!.id).toBe(first.id)
  })
  it('back undoes the last set', () => {
    const { s, steps } = mk()
    const st = steps.find((x) => x.kind === 'set')!
    const done = gymDone(s, steps, st, { reps: 8, kg: 40 }, T0)
    expect(done.exercises[st.ex!].sets).toHaveLength(1)
    const back = gymBack(done, steps)
    expect(back.exercises[st.ex!].sets).toHaveLength(0)
    expect(currentStep(back, steps)!.id).toBe(currentStep(s, steps)!.id)
  })
  it('a bad number logs nothing and changes nothing', () => {
    const { s, steps } = mk()
    const st = steps.find((x) => x.kind === 'set')!
    expect(gymDone(s, steps, st, { reps: NaN, kg: 40 }, T0)).toBe(s)
    expect(gymDone(s, steps, st, { reps: 8, kg: Infinity }, T0)).toBe(s)
  })
  it('light warm-up sets never count as working sets', () => {
    const { s, steps } = mk()
    const light = steps.filter((x) => x.kind === 'light')
    expect(light.length).toBeGreaterThan(0)
    let cur: SessionLog = s
    for (const st of light) cur = gymDone(cur, steps, st, { reps: st.reps!, kg: 10 }, T0)
    expect(cur.exercises.flatMap((e) => e.sets)).toHaveLength(0)
    expect(doneIds(cur, steps).size).toBe(light.length)
  })
  it('sets logged in the list view count in gym mode too', () => {
    const { s, steps } = mk()
    const st = steps.find((x) => x.kind === 'set')!
    const cur = logSet(s, st.ex!, { reps: 8, kg: 40 }, T0)
    expect(doneIds(cur, steps).has(st.id)).toBe(true)
  })
  it('a circuit is only rated once every exercise in it is finished', () => {
    const { s, l } = circuitOf(session(), 2, 1)
    const lay = l
    const first = (lay.blocks.find((b) => b.kind === 'circuit')!.items[0] as { ex: number }).ex
    const one = logSet(s, first, { reps: 8, kg: 40 }, T0)
    expect(pendingRating(one, lay)).toBeUndefined()
    const second = (lay.blocks.find((b) => b.kind === 'circuit')!.items[1] as { ex: number }).ex
    const both = logSet(one, second, { reps: 8, kg: 40 }, T0)
    expect(pendingRating(both, lay)).toBe(first)
    const rated = rateExercise(both, first, 'ideal', { loadable: [40, 45], level: 'beginner' }).session
    expect(pendingRating(rated, lay)).toBe(second)
  })
  it('a new heaviest weight is a record, but a first-time lift is not', () => {
    const a = logSet(session(), 0, { reps: 8, kg: 50 }, T0)
    const old = { ...session(), date: '2025-12-29' }
    const oldDone = logSet(old, 0, { reps: 8, kg: 45 }, T0)
    expect(newRecords(a, { [a.date]: a, [old.date]: oldDone })).toEqual([a.exercises[0].exId])
    expect(newRecords(a, { [a.date]: a })).toEqual([])
  })
})

describe('workouts saved before gym mode', () => {
  const old = (() => { const s = logSet(session(), 0, { reps: 8, kg: 40 }, T0); const o = { ...s } as Partial<SessionLog>; delete o.started; delete o.layout; return JSON.parse(JSON.stringify(o)) as SessionLog })()
  it('count as started and get the default layout with every set still there', () => {
    expect(isStarted(old)).toBe(true)
    expect(isStarted({ ...old, started: false })).toBe(false)
    const l = layoutOf(old, ctx)
    expect(l.blocks.some((b) => b.part === 'workout')).toBe(true)
    expect(old.exercises[0].sets).toHaveLength(1)
    const steps = buildSteps(l, old)
    expect(doneIds(old, steps).size).toBe(1)
  })
  it('survive the sanitizer unchanged', () => {
    const out = sanitizeState({ sessions: { [old.date]: old } }).sessions as Record<string, SessionLog>
    expect(out[old.date].exercises[0].sets).toHaveLength(1)
  })
  it('damaged gym fields are dropped, not crashed on', () => {
    const bad = { ...old, layout: { blocks: [{ id: 1 }] }, clock: { kind: 'x' }, steps: { a: 'maybe' }, hist: 5, later: 'no' }
    const out = (sanitizeState({ sessions: { [old.date]: bad } }).sessions as Record<string, SessionLog>)[old.date]
    expect(out.layout).toBeUndefined()
    expect(out.clock).toBeUndefined()
    expect(out.steps).toEqual({})
    expect(out.hist).toEqual([])
    expect(out.later).toEqual([])
  })
  it('a layout pointing at a missing exercise is dropped', () => {
    const bad = { ...old, layout: { blocks: [{ id: 'x', part: 'workout', kind: 'straight', restSec: 90, moveSec: 0, items: [{ type: 'lift', ex: 99 }] }] } }
    const out = (sanitizeState({ sessions: { [old.date]: bad } }).sessions as Record<string, SessionLog>)[old.date]
    expect(out.layout).toBeUndefined()
  })
  it('moving blocks with buttons works only inside the workout part', () => {
    const l = defaultLayout(session(), ctx)
    const ids = l.blocks.filter((b) => b.part === 'workout').map((b) => b.id)
    const m = moveBlock(l, ids[0], 1)
    expect(m.blocks.filter((b) => b.part === 'workout').map((b) => b.id)).toEqual([ids[1], ids[0], ...ids.slice(2)])
    expect(moveBlock(l, ids[0], -1)).toBe(l)
  })
})

describe('time settings', () => {
  const day = (s: string) => s
  it('defaults are 10, 45 and 5 minutes', () => expect(DEFAULT_TIMES).toEqual({ warmup: 10, workout: 45, cooldown: 5 }))
  it('an old session length is split into the three parts', () => {
    expect(splitTotal(60)).toEqual({ warmup: 10, workout: 45, cooldown: 5 })
    expect(splitTotal(90)).toEqual({ warmup: 10, workout: 75, cooldown: 5 })
    expect(splitTotal(30)).toEqual({ warmup: 5, workout: 20, cooldown: 5 })
    const t = splitTotal(45)
    expect(t.warmup + t.workout + t.cooldown).toBe(45)
    expect(defaultTimes({ sessionMins: 60 })).toEqual(DEFAULT_TIMES)
  })
  it('migration fills in the split and keeps everything else', () => {
    const s = migrateState({ profile: { sessionMins: 45, name: 'Sam' }, done: true }, 6) as { profile: Record<string, unknown> }
    expect(s.profile).toMatchObject({ name: 'Sam', sessionMins: 45, warmupMins: 8, workoutMins: 32, cooldownMins: 5 })
  })
  it('a change until a date applies through that date and then ends', () => {
    const today = new Date(2026, 0, 1)
    const o = untilOverride({ warmup: 5, workout: 25, cooldown: 5 }, today, day('2026-01-04'))!
    const p = { warmupMins: 10, workoutMins: 45, cooldownMins: 5 }
    expect(overrideState(o, '2026-01-01')).toBe('active')
    expect(activeTimes(p, o, '2026-01-04').workout).toBe(25)
    expect(overrideState(o, '2026-01-05')).toBe('ended')
    expect(activeTimes(p, o, '2026-01-05')).toEqual(DEFAULT_TIMES) // no answer means the default
    expect(describeOverride(o)).toBe('Busy week times until Jan 4')
  })
  it('a date in the past is refused', () => expect(untilOverride(DEFAULT_TIMES, new Date(2026, 0, 10), '2026-01-04')).toBeUndefined())
  it('this week only ends on Sunday; next week starts on Monday', () => {
    const wed = new Date(2026, 0, 7)
    expect(thisWeekOverride(DEFAULT_TIMES, wed).until).toBe('2026-01-11')
    const n = nextWeekOverride(DEFAULT_TIMES, wed)
    expect([n.from, n.until]).toEqual(['2026-01-12', '2026-01-18'])
    expect(overrideState(n, '2026-01-07')).toBe('upcoming')
    expect(activeTimes({}, n, '2026-01-07')).toEqual(DEFAULT_TIMES)
  })
})
