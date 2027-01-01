import { describe, expect, it } from 'vitest'
import { artFor } from '../data/badgeart'
import { badgeBook } from './badgebook'
import { HOLIDAY_IDS } from './holidays'
import { earned, type Source } from './milestones'
import { addDays, parseYmd, ymd } from './week'

const START = '2026-01-05', on = (n: number) => ymd(addDays(parseYmd(START), n))
/** `n` logged workouts, one every `gap` days. */
const src = (n: number, gap = 3): Source => ({ sessions: {}, logs: Array.from({ length: n }, (_, k) => ({ id: String(k), date: on(k * gap), activity: 'Lifting', mins: 45, feel: 'okay', workout: true })) as unknown as Source['logs'], weights: {}, planner: { since: START } })
const ids = (s: Source, today: string) => badgeBook(s, today).ahead.flatMap((g) => g.list.map((b) => b.id))

describe('all badges in one place', () => {
  it('has every earned badge, newest first, and none of them again below', () => {
    const s = src(120), today = on(400), book = badgeBook(s, today)
    expect(book.have.map((b) => b.id).sort()).toEqual(earned(s, today).map((b) => b.id).sort())
    expect(book.have.map((b) => b.date)).toEqual(book.have.map((b) => b.date).sort().reverse())
    const ahead = ids(s, today)
    expect(ahead.filter((id) => book.have.some((b) => b.id === id))).toEqual([])
    expect(new Set(ahead).size).toBe(ahead.length)
    expect(book.toGo).toBe(ahead.length)
  })
  it('someone new sees everything there is to earn, each with how and a picture', () => {
    const book = badgeBook({ sessions: {}, logs: [], weights: {}, planner: {} }, START), all = book.ahead.flatMap((g) => g.list)
    expect(book.have).toEqual([])
    for (const id of ['workouts:1', 'workouts:1000', 'time:1', 'time:240', 'best', 'bests:100', 'gain:200', 'bigday:5', 'break', 'weeks:52', ...HOLIDAY_IDS.map((h) => `holiday:${h}`)]) expect(all.map((b) => b.id)).toContain(id)
    for (const b of all) { expect(b.how, b.id).toMatch(/\.$/); expect(artFor(b.id), b.id).toBeTruthy() }
  })
  it('says how close the next one is', () => {
    expect(badgeBook(src(8), on(40)).ahead[0].list[0]).toMatchObject({ id: 'workouts:10', how: 'Finish 10 workouts in all.', left: '2 more to go' })
  })
  it('never runs out', () => {
    expect(badgeBook(src(3200, 1), on(3300)).ahead.find((g) => g.id === 'workouts')!.list.map((b) => b.id)).toEqual(['workouts:3500'])
  })
})
