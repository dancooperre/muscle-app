import { describe, expect, it } from 'vitest'
import { finishSession, logSet, startSession } from './session'
import { phoneStorage, slimOld, useRoom } from './slim'
import type { PlannedExercise } from './program'

const planned = [{ exId: 'bench-press', range: [6, 10], target: { kg: 60, reps: 8 }, sets: [{ reps: 8, kg: 60, kind: 'work' }], first: false }] as unknown as PlannedExercise[]
const one = (date: string) => { const s = finishSession(logSet(startSession(date, 'Push', planned, false, 1000), 0, { reps: 8, kg: 60 }, 2000), 3000); return { ...s, layout: { blocks: [] }, exercises: s.exercises.map((e) => ({ ...e, rating: 'easy' as const, why: 'a note', next: { kg: 60, reps: 9 } })) } }

describe('making room on the phone', () => {
  it('an old workout keeps every set, target and rating, and drops only the notes and the blocks', () => {
    const all = { '2026-01-05': one('2026-01-05'), '2026-12-20': one('2026-12-20') }, out = slimOld(all, '2026-12-30'), { why: _w, ...kept } = all['2026-01-05'].exercises[0]
    expect(out['2026-01-05'].exercises[0]).toEqual(kept)
    expect(out['2026-01-05'].layout).toBeUndefined()
    expect(out['2026-12-20']).toBe(all['2026-12-20'])
    expect(slimOld(out, '2026-12-30')).toBe(out) // nothing left to do
  })
  it('one that was ended early keeps its blocks, and one that is not finished is never touched', () => {
    const early = { ...one('2026-01-05'), ended: { rows: ['a'], at: 1 } } as never, open = { ...one('2026-01-06'), finishedAt: undefined }, all = { a: early, b: open }
    expect(slimOld(all, '2026-12-30')).toBe(all)
  })
  it('a full phone does not stop the app, and says so until there is room again', () => {
    let full = true
    const box = phoneStorage({ getItem: () => null, removeItem: () => {}, setItem: () => { if (full) throw new Error('QuotaExceededError') } } as unknown as Storage)
    expect(() => box.setItem('a', 'b')).not.toThrow(); expect(useRoom.getState().full).toBe(true)
    full = false; box.setItem('a', 'b'); expect(useRoom.getState().full).toBe(false)
  })
})
