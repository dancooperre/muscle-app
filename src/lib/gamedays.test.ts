import { describe, expect, it } from 'vitest'
import { ALLERGEN_IDS } from './allergens'
import { weekDays } from './daytarget'
import { EMPTY_FOOD } from './food'
import { gameFood, gameOffer, gamesAhead, looksLikeGame, mineKey, moveKey, notMineKey } from './gamedays'
import type { MyEvent } from './mycal'
import { EMPTY_PLANNER, withMoves, type CatchSource } from './planner'
import type { Profile } from './types'
import { addDays, parseYmd, ymd } from './week'

const p = { name: 'Zed', sex: 'male', age: 16, heightCm: 180, weightKg: 70, goal: 'lean', level: 'beginner', daysPerWeek: 3, meals: 3 } as Profile
const MON = '2026-11-02' // a week without holidays
const src = (mine: MyEvent[], asked: Record<string, string> = {}): CatchSource => ({ logs: [], weeks: {}, moves: {}, sessions: {}, programStart: '2026-10-26', planner: { ...EMPTY_PLANNER, since: '2026-10-26', holidays: { off: [] }, mine, asked }, food: EMPTY_FOOD, weights: {} })
const at = (n: number) => ymd(addDays(parseYmd(MON), n))
const game = (date: string, title = 'Football game'): MyEvent => ({ id: 'g', title, date, start: '19:00' })

describe('games in the calendar', () => {
  it('knows a game from other things', () => {
    for (const t of ['Football game', 'Hudson vs. Eagles', 'Swim meet', 'Soccer tournament', 'JV Scrimmage', 'Turkey trot 5K', 'Tennis match', 'Track invitational', 'Wrestling dual']) expect(looksLikeGame(t), t).toBe(true)
    for (const t of ['Meet Alex', 'Meeting', 'Game night', 'Football practice', 'Watch the game', 'Dentist', 'Match the paint', 'Super Bowl party', 'Hudson PT', 'Finals week', 'Race to the airport', 'Choir', 'Football banquet', 'Video games']) expect(looksLikeGame(t), t).toBe(false)
  })
  it('asks first, and a no is for every event with that name', () => {
    expect(gamesAhead(src([game(at(4))]), MON)).toEqual([{ date: at(4), title: 'Football game', start: '19:00', mine: false }])
    expect(gameOffer(src([game(at(4))]), p, gamesAhead(src([game(at(4))]), MON)[0], MON)).toBeUndefined()
    expect(gamesAhead(src([game(at(4), 'football  GAME')], { [notMineKey('Football game')]: MON }), MON)).toEqual([])
    expect(gamesAhead(src([game(at(9))]), MON)).toEqual([]) // too far away
  })
  it('offers a free day away from the game, for every plan and every day, and loses no workout', () => {
    let offers = 0
    for (const level of ['new', 'beginner', 'intermediate', 'advanced'] as const) for (const daysPerWeek of [2, 3, 4, 5, 6]) for (let n = 0; n < 7; n++) {
      const q = { ...p, level, daysPerWeek } as Profile, s = src([game(at(n))], { [mineKey('Football game')]: MON }), g = gamesAhead(s, MON)[0], o = gameOffer(s, q, g, MON)
      const before = weekDays(s, q, MON, MON).days, after = weekDays({ ...s, moves: withMoves({}, o?.moves ?? []) }, q, MON, MON).days
      const lifts = (d: typeof before) => d.filter((x) => x.focus !== 'Rest').map((x) => x.label ?? x.focus).sort()
      expect(lifts(after), `${level} ${daysPerWeek} ${n}`).toEqual(lifts(before))
      const near = [at(n - 1), at(n)], stuck = new Set(o?.stuck.map((d) => d.date))
      for (const d of after) if (near.includes(d.date) && d.focus !== 'Rest') expect(stuck.has(d.date), `${level} ${daysPerWeek} ${n} ${d.date}`).toBe(true)
      for (const m of o?.moves ?? []) { offers++; expect(near).not.toContain(m.to); expect(m.to >= MON).toBe(true) }
    }
    expect(offers).toBeGreaterThan(20)
  })
  it('is quiet after an answer', () => {
    const s = src([game(at(4))], { [mineKey('Football game')]: MON }), g = gamesAhead(s, MON)[0]
    expect(gameOffer(s, p, g, MON)).toBeDefined()
    expect(gameOffer(src([game(at(4))], { ...s.planner.asked, [moveKey(at(4))]: MON }), p, g, MON)).toBeUndefined()
  })
  it('counts a game from the sleep schedule without asking', () => {
    const s = src([])
    s.planner = { ...s.planner, starts: [{ id: 'a', kind: 'sport', when: 'game', days: [], date: at(2), start: '18:00', ready: 60, home: 60 }] }
    expect(gamesAhead(s, MON)).toEqual([{ date: at(2), title: 'Game', start: '18:00', mine: true }])
  })
  it('gives food tips by the clock, with something for every allergy and no amounts', () => {
    const g = { date: MON, title: 'Game', start: '19:00', mine: true }
    expect(gameFood(p, g, MON).join(' ')).toContain('3:30 PM')
    expect(gameFood(p, { ...g, start: '08:00' }, MON).join(' ')).toContain('light breakfast')
    for (const a of ALLERGEN_IDS) for (const d of [MON, at(1)]) { const l = gameFood({ ...p, allergies: [a] }, { ...g, date: d }, MON); expect(l.length).toBeGreaterThan(1); expect(l.join(' ')).not.toMatch(/kcal|calor|\d ?g\b/) }
  })
})
