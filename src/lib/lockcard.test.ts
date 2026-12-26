import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { layoutTimes, type Layout } from './blocks'
import { buildSteps, gymDone, pending } from './gym'
import { cardFrom, withTaps, type LockCard } from './lockcard'
import { startSession, type SessionLog } from './session'

// the service worker file itself, so what is tested is what runs on the phone
const self = { addEventListener: () => undefined }
const sw = runInNewContext(`${readFileSync('public/lock-sw.js', 'utf8')};({ lockStep, lockView })`, { self, setTimeout, Date }) as {
  lockStep: (c: LockCard, action: string, id: string, now: number) => LockCard | undefined
  lockView: (c: LockCard, now: number, rested?: boolean) => { title: string; body: string; actions: { action: string; title: string }[] }
}
const T0 = 1_700_000_000_000
const LIST = [40, 60, 62.5, 65, 67.5, 70, 72.5, 75]
const ctx = { units: 'metric' as const, loadable: () => LIST, sound: true }
const make = (ids: string[], kind: 'circuit' | 'straight' = 'straight', n = 3): SessionLog => {
  const s = startSession('2026-12-22', 'Upper', ids.map((exId) => ({ exId, range: [8, 12] as [number, number], sets: Array.from({ length: n }, () => ({ reps: 10, kg: 60, kind: 'work' })), target: { kg: 60, reps: 10 }, first: false })) as unknown as Parameters<typeof startSession>[2], false, T0)
  const items = ids.map((_, ex) => ({ type: 'lift' as const, ex }))
  const layout: Layout = { blocks: kind === 'circuit' ? [{ id: 'c', part: 'workout', kind, rounds: n, restSec: 90, moveSec: 20, items }] : items.map((it, i) => ({ id: `x${i}`, part: 'workout' as const, kind, restSec: 90, moveSec: 0, items: [it] })) }
  return { ...s, layout, gymOn: true }
}
const card = (s: SessionLog, x: object = {}) => cardFrom(s, s.layout!, { ...ctx, ...x }, T0)!
const tap = (c: LockCard, action: string, now = T0) => sw.lockStep(c, action, c.steps[c.i]?.id, now)!

describe('next set on the lock screen', () => {
  it('shows the set with Done and the next heavier weight', () => {
    const v = sw.lockView(card(make(['bench-press'])), T0)
    expect(v.title).toMatch(/: set 1 of 3$/)
    expect(v.body).toBe('10 reps × 60 kg')
    expect(v.actions.map((a) => a.title)).toEqual(['Done, next', 'Go to 62.5 kg'])
  })
  it('a heavier weight stays for the next sets, and is logged with its own time', () => {
    const s = make(['bench-press'])
    let c = tap(tap(card(s), 'up'), 'done', T0 + 1000)
    expect(sw.lockView(c, T0 + 1000).body).toMatch(/^Logged 10 reps × 62.5 kg. Rest \d:\d\d, then 10 reps × 62.5 kg$/)
    c = tap(c, 'done', T0 + 200_000)
    c = tap(tap(c, 'up'), 'done', T0 + 400_000)
    expect(sw.lockView(c, T0 + 400_000)).toMatchObject({ title: 'All sets done', actions: [] })
    const after = withTaps({ ...s, run: true, away: true, pausedAt: T0 }, c.taps, T0 + 900_000)
    expect(after.exercises[0].sets.map((x) => [x.kg, x.reps, x.at])).toEqual([[62.5, 10, T0 + 1000], [62.5, 10, T0 + 200_000], [65, 10, T0 + 400_000]])
    expect(after).toMatchObject({ away: undefined, clock: undefined })
    expect(pending(after, buildSteps(after.layout!, after))).toHaveLength(0)
  })
  it('the button goes up a few steps and then back to the start, so a wrong tap can be undone', () => {
    let c = card(make(['bench-press']))
    for (let i = 0; i < 4; i++) c = tap(c, 'up')
    expect(sw.lockView(c, T0).body).toBe('10 reps × 70 kg')
    expect(sw.lockView(c, T0).actions[1].title).toBe('Back to 60 kg')
    expect(tap(c, 'up').at).toBe(0)
  })
  it('a second tap on a card that is already behind them does nothing', () => {
    const c = card(make(['bench-press'])), first = c.steps[0].id, next = tap(c, 'done')
    expect(sw.lockStep(next, 'done', first, T0)).toBeUndefined()
    // and the same taps logged twice count once
    const s = make(['bench-press']), once = withTaps(s, next.taps, T0)
    expect(withTaps(once, next.taps, T0)).toBe(once)
  })
  it('follows a rotation in the same order as gym mode', () => {
    const s = make(['bench-press', 'db-curl'], 'circuit', 2)
    let c = card(s), app = s
    for (let i = 0; i < 4; i++) {
      const st = pending(app, buildSteps(app.layout!, app))[0]
      expect(c.steps[c.i].id).toBe(st.id)
      app = gymDone(app, buildSteps(app.layout!, app), st, { reps: 10, kg: 60 }, T0)
      c = tap(c, 'done')
    }
    expect(withTaps(s, c.taps, T0).exercises.map((e) => e.sets.length)).toEqual([2, 2])
  })
  it('starts with what the buttons on the screen say, also when that is lighter', () => {
    const s = make(['bench-press']), id = buildSteps(s.layout!, s)[0].id
    const c = tap(card(s, { draft: { id, reps: 7, kg: 40 } }), 'done')
    expect(c.taps[0]).toMatchObject({ reps: 7, kg: 40 })
    expect(sw.lockView(c, T0 + 1e6).body).toContain('10 reps × 40 kg')
  })
  it('no weight: the second button adds a rep', () => {
    const s = make(['push-up']); s.exercises[0].plan.forEach((p) => { p.kg = 0 }); s.exercises[0].target.kg = 0
    expect(sw.lockView(card(s, { loadable: () => [0, 2.5] }), T0).actions[1].title).toBe('Go to 11 reps')
  })
  it('stops at a try at a max, and is not there with partners or after the workout', () => {
    const s = make(['bench-press']); s.exercises[0].plan[1].kind = 'test'
    const c = tap(card(s), 'done')
    expect(c.steps).toHaveLength(2)
    expect(sw.lockView(c, T0)).toMatchObject({ actions: [] })
    expect(sw.lockView(c, T0).body).toContain('Open the app')
    expect(cardFrom({ ...s, finishedAt: T0 }, s.layout!, ctx, T0)).toBeUndefined()
  })
  it('shows what is left of a rest that is already going', () => {
    const s = make(['bench-press'])
    expect(sw.lockView(card({ ...s, clock: { kind: 'rest', endsAt: T0 + 45_000, total: 90 } }), T0).body).toBe('Rest 0:45, then 10 reps × 60 kg')
  })
  it('leaves the plan alone', () => {
    const s = make(['bench-press']), before = layoutTimes(s.layout!, s).totalSec
    expect(layoutTimes(s.layout!, withTaps(s, tap(card(s), 'done').taps, T0)).totalSec).toBe(before)
  })
})
