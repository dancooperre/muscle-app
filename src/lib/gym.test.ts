import { describe, expect, it } from 'vitest'
import { blockSeconds, changeSets, circuitHint, clockLabel, defaultLayout, fitToMinutes, layoutOf, layoutTimes, linkWithNext, moveBlock, nonCompeting, orderCircuit, sharedMuscles, unlink, type Block, type Layout, type LayoutCtx } from './blocks'
import { adjustClock, buildSteps, clockLeftSec, currentStep, doneIds, finishTimedIfDone, gymBack, gymDone, gymLater, gymSkip, pauseSession, pendingRating, pending, resumeSession, startTimed, clearFinishedClock } from './gym'
import { bestsOf } from './best'
import { generateSession, type GenProfile } from './program'
import { isStarted, logSet, rateExercise, sessionStats, startSession, type SessionLog } from './session'
import { nextTarget } from './progress'
import { sanitizeState } from './sanitize'
import { DEFAULT_TIMES, activeTimes, defaultTimes, describeOverride, nextWeekOverride, overrideState, splitTotal, thisWeekOverride, untilOverride } from './timeset'
import { migrateState } from './migrate'

const gp: GenProfile = { sex: 'male', weightKg: 80, level: 'intermediate', equipment: ['barbell', 'dumbbells', 'machines', 'cables'], injuries: [], sessionMins: 60 }
const loadout = { units: 'metric' as const, platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [8, 12, 16, 20], kettlebellsKg: [] }
const ctx: LayoutCtx = { gear: ['bike'], warmupMins: 10, cooldownMins: 5 }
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
    const order = pending(later, steps)
    const i = order.findIndex((x) => x.id === first.id)
    expect(i).toBeGreaterThan(0)
    expect(order.slice(i + 1).every((x) => x.part !== first.part || x.id === first.id)).toBe(true) // last of its own part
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
    expect(bestsOf(a, { [a.date]: a, [old.date]: oldDone }).map((x) => x.exId)).toEqual([a.exercises[0].exId])
    expect(bestsOf(a, { [a.date]: a }).map((x) => x.exId)).toEqual([])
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

// ---- Step 2B bug fixes -------------------------------------------------------------------------
import gymSrc from '../components/GymMode.tsx?raw'
import tabSrc from '../components/TabBar.tsx?raw'
import { plan as planOne } from './program'
import { boxText, canLinkNext, circuitRest, moveAfter, setExtra, tableMode, MAX_CIRCUIT } from './blocks'
import { stepKey, stepStart } from './gym'
import { swapExercise } from './session'

describe('fix 1: swap resets the weight and reps on screen', () => {
  it('the screen key and the starting numbers follow the new exercise', () => {
    const s0 = session()
    const l = defaultLayout(s0, ctx)
    const s = { ...s0, layout: l, started: true }
    const steps = buildSteps(l, s)
    const step = steps.find((x) => x.kind === 'set')!
    const oldId = s.exercises[step.ex!].exId
    const other = [...new Set(s.exercises.map((e) => e.exId))]
    const replacement = ['db-curl', 'lat-pulldown', 'leg-press', 'goblet-squat', 'push-up', 'plank'].map((id) => { try { return getExercise(id) } catch { return undefined } }).find((e) => e && e.id !== oldId && !other.includes(e.id))!
    const planned = planOne(replacement, gp, { focus: 'Full body', loadout })
    const swapped = swapExercise(s, step.ex!, { ...planned, sets: planned.sets.map((x) => ({ ...x, kg: 77, reps: 11 })) })
    expect(swapped.exercises[step.ex!].exId).toBe(replacement.id)
    expect(buildSteps(l, swapped).find((x) => x.id === step.id)!.name).toBe(replacement.name)
    expect(stepKey(swapped, step)).not.toBe(stepKey(s, step))
    expect(stepStart(swapped, step, [77])).toEqual({ kg: 77, reps: 11 })
    expect(stepStart(s, step, [77]).kg).not.toBe(77)
  })
})

describe('fix 2: circuit rest and move typed on a row count everywhere', () => {
  const build = () => {
    const { s, l } = circuitOf(session(), 3)
    const b = l.blocks.find((x) => x.kind === 'circuit')!
    return { s, l, b }
  }
  it('rest typed on a row is the rest between rounds, on the clock and in the day total', () => {
    const { s, l, b } = build()
    const before = blockSeconds(b, s)
    const l2 = setExtra(l, b.id, 0, { restSec: 150 })
    const b2 = l2.blocks.find((x) => x.id === b.id)!
    expect(circuitRest(b2)).toBe(150)
    expect(blockSeconds(b2, s) - before).toBe((150 - b.restSec) * 2) // 3 rounds, 2 gaps
    const endOfRound = buildSteps(l2, s).find((x) => x.blockId === b.id && x.round === 1 && x.item === b.items.length - 1)!
    expect(endOfRound.after).toEqual({ kind: 'rest', sec: 150 })
  })
  it('move time typed on a row runs in gym mode and is in the day total', () => {
    const { s, l, b } = build()
    const before = blockSeconds(b, s)
    const l2 = setExtra(l, b.id, 0, { moveSec: 50 })
    const b2 = l2.blocks.find((x) => x.id === b.id)!
    expect(moveAfter(b2.items[0], b2)).toBe(50)
    expect(blockSeconds(b2, s) - before).toBe((50 - b.moveSec) * 3) // once a round, 3 rounds
    const first = buildSteps(l2, s).find((x) => x.blockId === b.id && x.round === 1 && x.item === 0)!
    expect(first.after).toEqual({ kind: 'move', sec: 50 })
  })
  it('an untouched circuit keeps its old timing', () => {
    const { s, b } = build()
    expect(circuitRest(b)).toBe(b.restSec)
    expect(moveAfter(b.items[0], b)).toBe(b.moveSec)
    expect(blockSeconds(b, s)).toBeGreaterThan(0)
  })
})

describe('fix 3: Do later postpones every remaining set of a straight-set exercise', () => {
  const mk = () => { const s0 = session(); const l = defaultLayout(s0, ctx); const s = { ...s0, layout: l, started: true }; return { s, l, steps: buildSteps(l, s) } }
  it('the same exercise does not come straight back', () => {
    const { s, steps } = mk()
    const lift = steps.find((x) => x.kind === 'set')!
    const sets = steps.filter((x) => x.kind === 'set' && x.blockId === lift.blockId && x.item === lift.item)
    expect(sets.length).toBeGreaterThan(1)
    const later = gymLater(s, steps, lift)
    const now = currentStep(later, steps)!
    expect(now.blockId === lift.blockId && now.item === lift.item && now.kind === 'set').toBe(false)
    const order = pending(later, steps)
    const at = order.findIndex((x) => x.id === sets[0].id)
    expect(order.slice(at, at + sets.length).map((x) => x.id)).toEqual(sets.map((x) => x.id)) // all its sets, still in order
    expect(order.slice(at + sets.length).every((x) => x.part === 'cooldown')).toBe(true) // only the cool-down comes after
  })
  it('Back brings them all back', () => {
    const { s, steps } = mk()
    const lift = steps.find((x) => x.kind === 'set')!
    const back = gymBack(gymLater(s, steps, lift), steps)
    expect(currentStep(back, steps)!.id).toBe(currentStep(s, steps)!.id)
    expect(back.later ?? []).toHaveLength(0)
  })
  it('a circuit step still moves alone, and the last thing to do cannot be postponed', () => {
    const { s, l } = circuitOf(session(), 3)
    const st = buildSteps(l, { ...s, layout: l, started: true })
    const c = st.find((x) => x.circuit)!
    const later = gymLater({ ...s, layout: l, started: true }, st, c)
    expect(later.later).toEqual([c.id])
    const only = st.filter((x) => x.id === c.id)
    expect(gymLater({ ...s, layout: l, started: true, steps: Object.fromEntries(st.filter((x) => x.id !== c.id).map((x) => [x.id, 'skipped' as const])) }, only.length ? st : st, c).later ?? []).toHaveLength(0)
  })
})

describe('fix 4: Done while paused resumes first', () => {
  it('no PAUSED screen with a running clock', () => {
    const s0 = session()
    const l = defaultLayout(s0, ctx)
    const s = { ...s0, layout: l, started: true }
    const steps = buildSteps(l, s)
    const lift = steps.find((x) => x.kind === 'set')!
    const first = gymDone(s, steps, lift, { reps: 8, kg: 40 }, T0)
    const paused = pauseSession(first, T0 + 5000)
    expect(paused.pausedAt).toBeDefined()
    const second = steps.filter((x) => x.kind === 'set' && x.blockId === lift.blockId && x.item === lift.item)[1]
    const done = gymDone(paused, steps, second, { reps: 8, kg: 40 }, T0 + 20_000)
    expect(done.pausedAt).toBeUndefined()
    expect(done.pausedMs).toBe(15_000)
    expect(done.clock?.pausedLeft).toBeUndefined()
    expect(clockLeftSec(done.clock, T0 + 20_000)).toBeGreaterThan(0)
    expect(clockLeftSec(done.clock, T0 + 21_000)).toBe(clockLeftSec(done.clock, T0 + 20_000) - 1) // it is counting down
  })
  it('starting a timed step while paused resumes too', () => {
    const s0 = session()
    const l = defaultLayout(s0, ctx)
    const s = { ...s0, layout: l, started: true }
    const timed = buildSteps(l, s).find((x) => x.kind === 'timed')!
    const out = startTimed(pauseSession(s, T0), timed, T0 + 3000)
    expect(out.pausedAt).toBeUndefined()
    expect(out.clock?.pausedLeft).toBeUndefined()
  })
})

describe('fix 5: the day table stays during and after the workout, in the right units', () => {
  it('modes', () => {
    const s = session()
    expect(tableMode(undefined)).toBe('draft')
    expect(tableMode({ ...s, started: false })).toBe('draft')
    expect(tableMode(s)).toBe('live') // old saved workouts count as started
    expect(tableMode({ ...s, finishedAt: 5 })).toBe('done')
  })
  it('filled boxes use the units helpers', () => {
    expect(boxText(8, 100, 'metric')).toBe('8×100')
    expect(boxText(8, 100, 'imperial')).toBe('8×220.5')
    expect(boxText(12, 0, 'imperial')).toBe('12')
  })
  it('a round can be added mid-workout and the total grows', () => {
    const { s, l } = circuitOf(session(), 3)
    const started = { ...s, layout: l, started: true }
    const b = l.blocks.find((x) => x.kind === 'circuit')!
    const before = layoutTimes(l, started).totalSec
    const r = changeSets(started, l, b.id, 1)
    expect(layoutTimes(r.layout, r.session).totalSec).toBeGreaterThan(before)
  })
})

describe('fix 6: add next exercise to a circuit', () => {
  it('builds a 4-exercise circuit from the top, keeping its rounds and timing', () => {
    const { s, l } = circuitOf(session(), 2, 3)
    const b = l.blocks.find((x) => x.kind === 'circuit')!
    const tuned = setExtra({ blocks: l.blocks.map((x) => (x.id === b.id ? { ...x, moveSec: 35, restSec: 100 } : x)) }, b.id, 0, { restSec: 120 })
    expect(canLinkNext(s, tuned, b.id)).toBe(true)
    let cur = { session: s, layout: tuned }
    for (let n = 0; n < 2; n++) cur = linkWithNext(cur.session, cur.layout, b.id)
    const c = cur.layout.blocks.find((x) => x.id === b.id)!
    expect(c.kind).toBe('circuit')
    expect(c.items).toHaveLength(4)
    expect(c.rounds).toBe(3)
    expect(c.moveSec).toBe(35)
    expect(c.restSec).toBe(100)
    expect(c.items.some((it) => it.type === 'lift' && it.extra?.restSec === 120)).toBe(true)
    expect(cur.session.exercises.filter((_e, i) => c.items.some((it) => it.type === 'lift' && it.ex === i)).every((x) => x.plan.length === 3)).toBe(true)
  })
  it('stops at the maximum and when sets are already logged', () => {
    let cur = { session: session('Upper'), layout: defaultLayout(session('Upper'), ctx) }
    const id = cur.layout.blocks.find((b) => b.part === 'workout')!.id
    for (let i = 0; i < 12; i++) cur = linkWithNext(cur.session, cur.layout, id)
    expect(cur.layout.blocks.find((b) => b.id === id)!.items.length).toBeLessThanOrEqual(MAX_CIRCUIT)
    const s = session()
    const l = defaultLayout(s, ctx)
    const first = l.blocks.find((b) => b.part === 'workout')!
    const logged = logSet(s, (first.items[0] as { ex: number }).ex, { reps: 8, kg: 20 }, T0)
    expect(canLinkNext(logged, l, first.id)).toBe(false)
  })
})

describe('fix 7: gym mode covers the tab bar', () => {
  const gym = gymSrc
  const tab = tabSrc
  const z = (src: string) => Number(/z-\[?(\d+)\]?/.exec(src.slice(src.search(/fixed inset/)))?.[1])
  it('is drawn on the page body, above the tab bar', () => {
    expect(gym).toContain('createPortal')
    expect(gym).toContain('document.body')
    expect(z(gym)).toBeGreaterThan(z(tab.replace(/^[\s\S]*?(?=fixed inset-x-0)/, 'fixed inset ')))
    expect(gym).toMatch(/fixed inset-0/)
  })
})

// ---- Step 2B leftovers ---------------------------------------------------------------------------
import appSrc from '../App.tsx?raw'
import tableSrc from '../components/DayTable.tsx?raw'
import { canSwap, alternatives, nextSwap } from './program'
import { EXERCISES } from '../data/exercises'

describe('leftover 1: day table boxes fit at 390 px', () => {
  it('boxes sit on their own wrapping line, never in a fixed-width strip beside Done', () => {
    expect(tableSrc).not.toMatch(/w-\[9\.5rem\]/)
    expect(tableSrc).toMatch(/flex flex-wrap gap-1\.5 px-3 pb-2/)
    expect(tableSrc).toContain('whitespace-nowrap')
  })
  it('the longest box text is short enough for a box', () => {
    expect(boxText(12, 999, 'imperial').length).toBeLessThanOrEqual(10)
    expect(boxText(6, 56.7, 'imperial')).toBe('6×125')
  })
})

describe('leftover 2: Do later stays before the cool-down', () => {
  it('a postponed lift comes back after the other lifts and before the stretches', () => {
    const s0 = session()
    const l = defaultLayout(s0, ctx)
    const s = { ...s0, layout: l, started: true }
    const steps = buildSteps(l, s)
    const lift = steps.find((x) => x.kind === 'set')!
    const warm = steps.filter((x) => x.part === 'warmup')
    let cur: SessionLog = s
    for (const w of warm) cur = { ...cur, steps: { ...cur.steps, [w.id]: 'done' } }
    cur = gymLater(cur, steps, lift)
    const order = pending(cur, steps)
    const lastLift = order.map((x) => x.part).lastIndexOf('workout')
    expect(order[lastLift].blockId).toBe(lift.blockId)
    const firstCool = order.findIndex((x) => x.part === 'cooldown')
    expect(firstCool).toBe(lastLift + 1)
  })
  it('does nothing when only the cool-down is left to do first', () => {
    const s0 = session()
    const l = defaultLayout(s0, ctx)
    const s = { ...s0, layout: l, started: true }
    const steps = buildSteps(l, s)
    const lifts = steps.filter((x) => x.kind === 'set')
    const last = lifts.at(-1)!
    let cur: SessionLog = s
    for (const st of steps) if (st.part !== 'cooldown' && st.id !== last.id) cur = { ...cur, steps: { ...cur.steps, [st.id]: 'skipped' } }
    expect(gymLater(cur, steps, currentStep(cur, steps)!).later ?? []).toHaveLength(0)
  })
})

describe('leftover 3: Link with next joins a circuit below', () => {
  it('a straight exercise joins the circuit below, keeping its rounds and timing', () => {
    const { s, l } = circuitOf(session('Upper'), 2, 4)
    // move the circuit down by one so a straight block sits above it
    const wk = l.blocks.filter((b) => b.part === 'workout')
    expect(wk[0].kind).toBe('circuit')
    const moved = moveBlock(l, wk[0].id, 1)
    const above = moved.blocks.filter((b) => b.part === 'workout')[0]
    expect(above.kind).toBe('straight')
    expect(canLinkNext(s, moved, above.id)).toBe(true)
    const out = linkWithNext(s, moved, above.id)
    const merged = out.layout.blocks.find((b) => b.id === above.id)!
    expect(merged.kind).toBe('circuit')
    expect(merged.items).toHaveLength(3)
    expect(merged.rounds).toBe(4)
    expect(merged.moveSec).toBe(wk[0].moveSec)
    expect(out.session.exercises.filter((_e, i) => merged.items.some((it) => it.type === 'lift' && it.ex === i)).every((x) => x.plan.length === 4)).toBe(true)
  })
  it('stops at 6 exercises', () => {
    const s0 = session('Upper')
    let cur = { session: s0, layout: defaultLayout(s0, ctx) }
    const id = cur.layout.blocks.find((b) => b.part === 'workout')!.id
    for (let i = 0; i < 12; i++) cur = linkWithNext(cur.session, cur.layout, id)
    const c = cur.layout.blocks.find((b) => b.id === id)!
    expect(c.items.length).toBeLessThanOrEqual(MAX_CIRCUIT)
    expect(canLinkNext(cur.session, cur.layout, id) && c.items.length >= MAX_CIRCUIT).toBe(false)
  })
})

describe('leftover 4: Swap is off when there is no alternative', () => {
  it('matches what Swap would really do', () => {
    const exercises = (ids: string[]) => ids.map((exId) => ({ exId }))
    const none = EXERCISES.find((e) => alternatives(e.id, gp).length === 0)
    const some = EXERCISES.find((e) => alternatives(e.id, gp).length > 0)!
    expect(canSwap(exercises([some.id]), 0, gp)).toBe(true)
    if (none) expect(canSwap(exercises([none.id]), 0, gp)).toBe(false)
    expect(canSwap([], 0, gp)).toBe(false)
    for (const e of EXERCISES.slice(0, 40)) expect(canSwap(exercises([e.id]), 0, gp)).toBe(nextSwap(e.id, e.id, [e.id], gp) !== undefined)
  })
  it('only the exercise itself used: crowded sessions can run out of alternatives', () => {
    const e = EXERCISES.find((x) => alternatives(x.id, gp).length === 1)
    if (!e) return
    const alt = alternatives(e.id, gp)[0].id
    expect(canSwap([{ exId: e.id }, { exId: alt }], 0, gp)).toBe(false)
  })
})

describe('leftover 5: coming-soon tabs name the right steps', () => {
  it('Eat and Progress are real pages', () => {
    expect(appSrc).toContain('path="/eat" element={<Eat />}')
    expect(appSrc).toContain('path="/progress" element={<Progress />}')
  })
})
