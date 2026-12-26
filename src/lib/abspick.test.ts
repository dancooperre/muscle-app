import { describe, expect, it } from 'vitest'
import { ABS, ABS_MOVES, type AbsHard } from '../data/abs'
import { SPORTS } from '../data/sports'
import { absLevel, absPool, movesOf } from './abs'
import { LEAST_PICKS, MOST_PICKS, absCounts, absPicks, type AbsDay } from './abspick'
import type { Goal, Level } from './types'

const body = { equipment: [], gear: [], injuries: [] as string[] }
const p = { age: 30, level: 'intermediate' as Level, goal: 'lean' as Goal, sport: null }
const day: AbsDay = { groups: [], title: 'Rest', done: false, spent: false, had: 0, week: 0, hour: 14 }
const legs: AbsDay = { ...day, groups: ['legs'], title: 'Legs' }, push: AbsDay = { ...day, groups: ['push'], title: 'Push' }
const why = (x: ReturnType<typeof absPicks>) => x.map((k) => k.why).join(' | ')

describe('recommended ab workouts', () => {
  it('are always 3 or 4 different ones of ours, never above their level, whatever the person and the day', () => {
    const bad: string[] = []
    const days = [day, legs, push, { ...legs, done: true }, { ...push, done: true }, { ...day, groups: ['push', 'pull', 'legs'] as const, title: 'Full body', done: true }, { ...day, other: true }, { ...day, spent: true }, { ...day, had: 1 }, { ...day, check: { sore: 'very' as const } }]
    for (const age of [9, 13, 16, 30, 70]) for (const level of ['new', 'beginner', 'advanced'] as Level[]) for (const goal of ['max', 'same', 'cut'] as Goal[])
      for (const injuries of [[], ['wrist'], ['lower back', 'shoulder', 'knee', 'wrist', 'elbow']]) for (const d of days) for (const hour of [7, 14, 22]) for (const seed of [0, 1, 5]) {
        const who = { ...p, age, level, goal }, hard = absLevel(who), x = absPicks(who, { ...d, hour }, seed, hard, { ...body, injuries })
        // thousands of cases: plain checks, and one expect at the end, or this takes too long on a slow computer
        const say = `${age} ${level} ${goal} ${injuries.join()} ${hour} ${seed} ${JSON.stringify(d)}`, must = (ok: boolean, what: string) => { if (!ok) bad.push(`${what}: ${say}`) }
        must(x.length >= LEAST_PICKS && x.length <= MOST_PICKS, 'number of picks'); must(new Set(x.map((k) => k.w.id)).size === x.length, 'the same one twice')
        for (const k of x) {
          const top = k.pace ?? hard
          must(ABS.includes(k.w), 'not one of ours'); must(/^[A-Z].*\.$/.test(k.why) && !/belly/.test(k.why), k.why)
          must(movesOf(k.w, top, { ...body, injuries }).every((id) => ABS_MOVES[id].hard <= top), 'a move that is too hard')
          if (k.push) continue
          must(k.w.hard <= top, 'too hard'); must((age >= 14 && level !== 'new') || k.w.level <= 2, 'above their level')
        }
      }
    expect(bad.slice(0, 5)).toEqual([])
  })
  it('go with the workout of today: calm before it, and other muscles after it', () => {
    expect(absPicks(p, legs, 0, 3, body)[0].why).toMatch(/Legs is still to come/)
    expect(absPicks(p, { ...legs, done: true }, 0, 3, body)[0]).toMatchObject({ w: { id: 'planks' } })
    expect(absPicks(p, day, 0, 3, body)[0].why).toMatch(/No lifting today/)
    // after an upper body day nothing rests on the hands or arms
    for (const hard of [1, 2, 3] as AbsHard[]) for (let seed = 0; seed < 6; seed++) for (const id of movesOf(absPicks(p, { ...push, done: true }, seed, hard, body)[0].w, hard, body)) expect(id).not.toMatch(/plank|climber|bear|walkout|push-up/)
  })
  it('are easy, at the easy pace, on a rough day, and say why', () => {
    for (const [d, say] of [[{ ...day, check: { sore: 'very' } }, /very sore/], [{ ...day, check: { hours: 4 } }, /You slept/], [{ ...legs, spent: true }, /spent/], [{ ...day, had: 1 }, /already did abs/]] as [AbsDay, RegExp][]) {
      const x = absPicks(p, d, 0, 3, body)
      expect(x[0].why).toMatch(say)
      expect(x.every((k) => k.pace === 1 && k.w.hard === 1)).toBe(true)
    }
    expect(absPicks(p, { ...day, check: { sore: 'very', full: true } }, 0, 3, body)[0].pace).toBeUndefined()
  })
  it('follow the goal, the sport and sore spots, and name no goal under 14', () => {
    expect(why(absPicks({ ...p, goal: 'cut' }, day, 0, 3, body))).toMatch(/food takes care of the fat/)
    expect(why(absPicks({ ...p, age: 12 }, day, 0, 1, body))).not.toMatch(/your goal/)
    const soccer = SPORTS.find((s) => s.id === 'soccer')!
    expect(why(absPicks({ ...p, sport: { id: 'soccer', pos: soccer.positions[3].id, on: false } }, day, 0, 3, body))).toMatch(/For Soccer/)
    const sore = { ...body, injuries: ['wrist'] }, k = absPicks(p, day, 0, 3, sore).find((x) => /sore wrist/.test(x.why))!
    expect(k.w.moves.every((m) => absPool(3, sore).includes(m))).toBe(true)
  })
  it('go up with the level, up to Challenge', () => {
    const max = (level: Level, age = 30) => Math.max(...Array.from({ length: 12 }, (_, n) => absPicks({ ...p, level, age }, day, n, absLevel({ level, age }), body)).flat().filter((k) => !k.push).map((k) => k.w.level))
    expect([max('new'), max('beginner'), max('intermediate'), max('advanced'), max('advanced', 16)]).toEqual([2, 3, 4, 6, 6])
  })
  it('always have a Challenge under 18, never as the first one, and not on a rough day or after plenty', () => {
    for (const age of [10, 13, 15, 17]) for (const level of ['new', 'advanced'] as Level[]) for (const d of [day, legs, { ...push, done: true }]) for (let seed = 0; seed < 8; seed++) {
      const who = { ...p, age, level }, x = absPicks(who, d, seed, absLevel(who), body), k = x.filter((o) => o.push)
      expect(k).toHaveLength(1); expect(k[0].w.level).toBe(6); expect(x[0].push).toBeUndefined(); expect(k[0].why).toMatch(/Challenge/)
      if (d === legs) expect(k[0].why).toMatch(/Do it after Legs/)
    }
    for (const d of [{ ...day, had: 1 }, { ...day, spent: true }, { ...day, check: { sore: 'very' as const } }, { ...day, week: 4 }]) expect(absPicks({ ...p, age: 15 }, d, 0, 3, body).some((k) => k.push || (d.week < 4 && k.w.level > 2))).toBe(false)
    expect(absPicks(p, day, 0, 3, body).some((k) => k.push)).toBe(false)
  })
  it('are other ones next time', () => { expect(new Set([0, 1, 2, 3].map((n) => absPicks(p, day, n, 3, body)[0].w.id)).size).toBeGreaterThan(2) })
  it('count the last 7 days', () => {
    const log = (date: string) => ({ id: date, date, activity: 'Quick abs', mins: 9, feel: 'okay' as const, adjust: false })
    expect(absCounts([log('2026-12-19'), log('2026-12-20'), log('2026-12-26')], '2026-12-26')).toEqual({ had: 1, week: 2, spent: false })
  })
})
