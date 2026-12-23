import { describe, expect, it } from 'vitest'
import { defaultLayout, type Layout } from './blocks'
import { pastWith, suggestSets } from './coach'
import { currentTurn, finishTurn, newCrew } from './crew'
import { buildSteps, currentStep, gymBack, gymDone, pending, pendingRating } from './gym'
import { loopTick, startLoop } from './loop'
import { MORE_MINUTES, addMoves, droppedSeconds, endEarly, endPlan, extend, extraMoves, keepGoing, leftSeconds, moreFor, type MoreCtx } from './midway'
import { plan, type GenProfile } from './program'
import { makeRotations } from './rotation'
import { finishSession, rateExercise, startSession, type SessionLog } from './session'
import { sanitizeState } from './sanitize'
import { getExercise } from '../data/exercises'

const gp: GenProfile = { sex: 'male', weightKg: 80, level: 'intermediate', equipment: ['dumbbells', 'barbell', 'cables', 'machines'], injuries: [], sessionMins: 45 }
const loadout = { units: 'metric' as const, platesKg: [20, 10, 5, 2.5], dumbbellsKg: [5, 10, 15, 20], kettlebellsKg: [] }
const c: MoreCtx = { gp, loadout, progress: {}, deload: false, easy: false, rotate: true }
const IDS = ['bench-press', 'seated-cable-row', 'lateral-raise', 'dumbbell-ohp', 'lat-pulldown', 'db-curl', 'triceps-pushdown', 'cable-fly'].filter((id) => { try { return !!getExercise(id).name && !getExercise(id).custom } catch { return false } })
type D = { s: SessionLog; l: Layout }
const make = (rotate = true, ids = IDS): D => {
  const s = startSession('2026-12-23', 'Upper', ids.map((id) => plan(getExercise(id), gp, { focus: 'Upper', deload: false, progress: {}, loadout })), false, 0)
  const l = defaultLayout(s, { gear: [], warmupMins: 0, cooldownMins: 5 })
  if (!rotate) return { s: { ...s, layout: l }, l }
  const r = makeRotations(s, l)
  return { s: { ...r.session, layout: r.layout }, l: r.layout }
}
/** Tap Done n times, resting never. */
const go = ({ s, l }: D, n: number): D => {
  for (let i = 0; i < n; i++) { const steps = buildSteps(l, s), st = currentStep(s, steps); if (!st) break; s = { ...gymDone(s, steps, st, { reps: st.ex === undefined ? 1 : s.exercises[st.ex].target.reps, kg: 20 }, 1000 + i), clock: undefined } }
  return { s, l }
}
const now = ({ s, l }: D) => currentStep(s, buildSteps(l, s))
const rows = (l: Layout) => l.blocks.filter((b) => b.part === 'workout')

describe('ending a workout early', () => {
  it('goes to the cool-down, keeps every set and the whole plan', () => {
    const d = go(make(), 5), p = endPlan(d.s, d.l)
    expect(p.sets).toBe(5)
    expect(p.cool!.sec).toBeGreaterThan(120)
    expect(p.row!.sec).toBeGreaterThan(p.cool!.sec)
    const s = endEarly(d.s, d.l, 'all')
    expect(now({ s, l: d.l })!.part).toBe('cooldown')
    expect(s.exercises).toEqual(d.s.exercises)
    const end = go({ s, l: d.l }, 50)
    expect(pending(end.s, buildSteps(d.l, end.s))).toEqual([])
  })
  it('finishes the rotation first when they want that', () => {
    const d = go(make(), 5), here = now(d)!.blockId, s = endEarly(d.s, d.l, 'row')
    expect(rows(d.l).length).toBeGreaterThan(1)
    const parts = pending(s, buildSteps(d.l, s))
    expect(new Set(parts.filter((x) => x.part === 'workout').map((x) => x.blockId))).toEqual(new Set([here]))
    expect(parts.at(-1)!.part).toBe('cooldown')
    // and from there the cool-down is still one choice away
    expect(endPlan(s, d.l).row).toBeUndefined()
    expect(now({ s: endEarly(s, d.l, 'all'), l: d.l })!.part).toBe('cooldown')
  })
  it('can be undone, with Back or from the cool-down', () => {
    const d = go(make(), 5), s = endEarly(d.s, d.l, 'all')
    expect(droppedSeconds(s, d.l)).toBeGreaterThan(300)
    for (const back of [keepGoing(s), gymBack(s, buildSteps(d.l, s))]) { expect(now({ s: back, l: d.l })!.id).toBe(now(d)!.id); expect(back.exercises).toEqual(d.s.exercises) }
    const one = go({ s, l: d.l }, 1)
    expect(gymBack(one.s, buildSteps(d.l, one.s)).ended).toBeTruthy() // Back first takes back the cool-down step
  })
  it('offers nothing to skip to before the first set', () => { const d = make(); expect(endPlan(d.s, d.l)).toEqual({ sets: 0, planned: d.s.exercises.reduce((n, e) => n + e.plan.length, 0) }) })
  it('still asks how a finished exercise felt when its rotation was cut short', () => {
    const d = make(false), one = go(d, d.s.exercises[0].plan.length + 1)
    expect(pendingRating(endEarly(one.s, d.l, 'all'), d.l)).toBe(0)
  })
  it('never counts as missing sets when we suggest sets for next time', () => {
    const run = (date: string, cut: boolean): SessionLog => { const d = go(make(false), 1); return { ...finishSession(cut ? endEarly(d.s, d.l, 'all') : d.s, 9), date } }
    const id = IDS[0], n = make(false).s.exercises[0].plan.length
    const sug = (cut: boolean) => suggestSets(id, n, pastWith(id, { a: run('2026-12-10', cut), b: run('2026-12-14', cut) }, '2026-12-23'), { loadable: [20, 40], easyDay: false, fits: true }).n
    expect(sug(true)).toBe(n)
    expect(sug(false)).toBe(n - 1)
  })
  it('works for a group: nobody gets another turn', () => {
    const d = make()
    let s: SessionLog = { ...d.s, crew: newCrew('Dan', ['Sam'], true, {}) }
    for (let i = 0; i < 3; i++) s = { ...finishTurn(s, d.l, buildSteps(d.l, s), currentTurn(s, d.l, buildSteps(d.l, s), i)!, i + 1), clock: undefined }
    expect(leftSeconds(s, d.l)).toBeGreaterThan(leftSeconds(d.s, d.l))
    const e = endEarly(s, d.l, 'all')
    expect(currentTurn(e, d.l, buildSteps(d.l, e), 99)).toBeUndefined()
    expect(now({ s: e, l: d.l })!.part).toBe('cooldown')
  })
  it('lets the start loop go on with the cool-down', () => {
    const d = go(make(), 5), s = endEarly(startLoop(d.s, 0), d.l, 'all'), steps = buildSteps(d.l, s)
    const ready = loopTick(s, steps, d.l, 100), work = loopTick(ready, steps, d.l, ready.clock!.endsAt)
    expect(work.clock!.forStep).toBe(now({ s, l: d.l })!.id)
  })
})

describe('adding time', () => {
  it('comes close to the minutes they have, whatever they did so far', () => {
    for (const rotate of [true, false]) for (const done of [0, 5, 200]) for (const mins of MORE_MINUTES) {
      const d = go(make(rotate, IDS.slice(0, 5)), done), ctx = { ...c, rotate }, list = moreFor(d.s, d.l, mins, ctx)
      expect(list.length).toBeGreaterThan(0)
      expect(Math.abs(list[0].sec - mins * 60), `${rotate} ${done} ${mins}: ${list[0].sec}`).toBeLessThanOrEqual(150)
      for (const m of list) {
        const s = extend(d.s, d.l, m.day), steps = buildSteps(s.layout!, s)
        expect(leftSeconds(s, s.layout!) - leftSeconds(d.s, d.l)).toBe(m.sec)
        expect(s.exercises.map((e) => e.sets).slice(0, d.s.exercises.length)).toEqual(d.s.exercises.map((e) => e.sets)) // nothing logged is lost
        expect(currentStep(s, steps)!.part).toBe('workout')
        expect(new Set(steps.map((x) => x.id)).size).toBe(steps.length)
        for (const e of s.exercises) expect(e.plan.length).toBeLessThanOrEqual(5)
        for (const b of rows(s.layout!)) if (b.kind === 'circuit') for (const it of b.items) if (it.type === 'lift') expect(s.exercises[it.ex].plan.length).toBe(b.rounds)
        const kept = sanitizeState(JSON.parse(JSON.stringify({ sessions: { x: s } }))).sessions as Record<string, SessionLog>
        expect(kept.x).toEqual(JSON.parse(JSON.stringify(s)))
      }
    }
  })
  it('picks small exercises for the muscles of the day that they can do', () => {
    const ids = extraMoves(make().s, c)
    expect(ids.length).toBe(4)
    for (const id of ids) { const e = getExercise(id); expect(e.extra).toBeFalsy(); expect(e.big).toBeFalsy(); expect(e.region).not.toBe('lower'); expect(IDS).not.toContain(id) }
    expect(extraMoves(make().s, { ...c, gp: { ...gp, equipment: [], gear: [] } }).every((id) => getExercise(id).equipment === 'bodyweight')).toBe(true)
  })
  it('comes back from the cool-down to what was added, then on with the cool-down', () => {
    const d = go(make(), 200), only = { ...d.s, steps: {}, hist: [] }, first = go({ s: only, l: d.l }, 1)
    const day = addMoves(first.s, d.l, ['hammer-curl'], c), s = extend({ ...first.s, clock: { kind: 'work', endsAt: 9, total: 9, forStep: 'c' } }, d.l, day)
    expect(now({ s, l: s.layout! })!.part).toBe('workout')
    expect(s.clock).toBeUndefined()
    expect(s.layout!.blocks.at(-1)!.part).toBe('cooldown')
  })
  it('never judges the extra sets', () => {
    const d = make(false), m = moreFor(d.s, d.l, 5, { ...c, rotate: false }).find((x) => x.id === 'rounds')!
    const s = extend(d.s, d.l, m.day), i = s.exercises.findIndex((e) => e.more), e = s.exercises[i], n = e.plan.length - e.more!
    const top = (reps: number[]) => rateExercise({ ...s, exercises: s.exercises.map((x, k) => (k === i ? { ...x, sets: reps.map((r) => ({ reps: r, kg: e.target.kg, at: 1 })) } : x)) }, i, 'easy', { loadable: [20, 40], level: 'intermediate' }).result.target
    const full = Array.from({ length: n }, () => e.target.reps)
    expect(top([...full, 2])).toEqual(top(full))
  })
  it('never adds to a try at a max, or to something they left out', () => {
    const d = go(make(), 1), s = { ...d.s, exercises: d.s.exercises.map((e, k) => (k === 0 ? { ...e, test: { at: 9, reps: 1, rir: 0, was: e.target } } : e)) } as SessionLog
    const m = moreFor(s, d.l, 5, c).find((x) => x.id === 'rounds')
    if (m) expect(m.day.session.exercises[0].plan.length).toBe(s.exercises[0].plan.length)
    const e = endEarly(d.s, d.l, 'row')
    for (const x of moreFor(e, d.l, 10, c)) expect(x.sec).toBeGreaterThan(0)
  })
  it('drops saved nonsense and keeps the workout', () => {
    const d = make(), bad = sanitizeState({ sessions: { x: { ...d.s, ended: { rows: 'x' }, exercises: d.s.exercises.map((e) => ({ ...e, more: -2 })) } } }).sessions as Record<string, SessionLog>
    expect(bad.x.ended).toBeUndefined()
    expect(bad.x.exercises[0].more).toBeUndefined()
  })
})
