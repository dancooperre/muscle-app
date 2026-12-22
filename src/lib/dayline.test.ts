import { describe, expect, it } from 'vitest'
import { FOODS } from '../data/foods'
import { SNACKS } from '../data/snacks'
import { ALLERGEN_IDS } from './allergens'
import { dayTalk, hoursOf, paceAt, pointsOf, roomFor, snacksFor, upperFor, type TalkInput } from './dayline'
import { addEntry, cleanFood, dayOf, EMPTY_FOOD, mealsFor, toggleMeal } from './food'
import { DEFAULT_REMIND } from './reminders'
import type { Goal } from './types'

const T = DEFAULT_REMIND, target = { kcal: 3000, protein: 150 }
const talk = (x: Partial<TalkInput>) => dayTalk({ goal: 'hard', had: { kcal: 0, protein: 0 }, target, min: 12 * 60, pace: 0.4, times: T, ...x })
const at = (h: number) => new Date(2026, 11, 22, h).getTime()

describe("the day's line", () => {
  it('puts food at the time it was logged, adds it up, and gives old ticks their usual hour', () => {
    const meals = mealsFor(target, { kcal: 600, protein: 40 }, 3)
    let f = toggleMeal(EMPTY_FOOD, '2026-12-22', meals[1], at(13))
    f = addEntry(f, '2026-12-22', { name: 'Shake', kind: 'shake', kcal: 600, protein: 40 }, at(16))
    f = toggleMeal(f, '2026-12-22', meals[0]) // no time saved
    const p = pointsOf(dayOf(f, '2026-12-22'), meals, T, '2026-12-22')
    expect(p.map((x) => [x.name, x.min])).toEqual([['Breakfast', 480], ['Lunch', 780], ['Shake', 960]])
    expect(p[2].kcal).toBe(meals[0].kcal + meals[1].kcal + 600)
    expect(dayOf(cleanFood(JSON.parse(JSON.stringify(f))), '2026-12-22').meals.lunch.at).toBe(at(13))
    expect(paceAt(0, meals, 600, T)).toBe(0); expect(paceAt(1439, meals, 600, T)).toBe(1)
    expect(hoursOf({ ...T, sleep: '01:00' }).to).toBe(1440)
  })
})

describe('words for the moment', () => {
  it('cheers along the way', () => {
    expect(talk({ min: 480, pace: 0 }).mood).toBe('start')
    expect(talk({ had: { kcal: 400, protein: 20 }, pace: 0.7 }).mood).toBe('behind')
    expect(talk({ had: { kcal: 1300, protein: 70 } }).mood).toBe('going')
    expect(talk({ had: { kcal: 2600, protein: 130 } }).title).toMatch(/almost|close|Nearly/i)
    expect(talk({ had: { kcal: 3000, protein: 150 }, min: 22 * 60 }).mood).toBe('done')
  })
  it('suggests snacks in the evening when they are short, protein first when that is what is missing', () => {
    expect(talk({ had: { kcal: 2000, protein: 60 }, min: 20 * 60, pace: 1 })).toMatchObject({ mood: 'behind', snack: 'protein' })
    expect(talk({ had: { kcal: 1600, protein: 120 }, min: 20 * 60, pace: 1 })).toMatchObject({ mood: 'behind', snack: 'energy' })
    expect(talk({ had: { kcal: 3000, protein: 100 } })).toMatchObject({ mood: 'protein', snack: 'protein' })
  })
  it('done early: a bulk may eat more, the others get light snacks', () => {
    const early = { had: { kcal: 3000, protein: 150 }, min: 15 * 60 }
    for (const goal of ['hard', 'max'] as Goal[]) expect(talk({ ...early, goal }).snack).toBe('protein')
    for (const goal of ['lean', 'same', 'cut'] as Goal[]) expect(talk({ ...early, goal }).snack).toBe('light')
  })
  it('going over follows the goal, and never blames or asks to make up for it', () => {
    expect([roomFor('max'), roomFor('lean'), roomFor('same'), roomFor('cut')]).toEqual(['free', 'close', 'close', 'stay'])
    expect([upperFor('hard', 3000), upperFor('lean', 3000), upperFor('cut', 2000)]).toEqual([3500, 3300, 2100])
    expect(talk({ had: { kcal: 3400, protein: 160 } }).mood).toBe('done')
    for (const goal of ['hard', 'lean', 'cut'] as Goal[]) for (let day = 0; day < 6; day++) {
      const t = talk({ goal, day, had: { kcal: 4000, protein: 160 } })
      expect(t.mood).toBe('past'); expect(`${t.title} ${t.text}`).not.toMatch(/too much|bad|fail|burn it|should not|wrong|skip dinner/i)
    }
    expect(talk({ goal: 'cut', had: { kcal: 4000, protein: 160 } }).text).toMatch(/do not skip meals/)
  })
  it('under 18: no numbers, no light snacks, and always more when hungry', () => {
    for (let min = 420; min < 1440; min += 60) for (let k = 0; k <= 4; k++) for (let day = 0; day < 4; day++) for (const goal of ['hard', 'lean', 'cut'] as Goal[]) {
      const t = talk({ minor: true, quiet: true, goal, day, min, part: k / 4, pace: 0.5 })
      expect(`${t.title} ${t.text}`).not.toMatch(/\d|kcal|calor|lean|over/i); expect(t.snack).not.toBe('light')
    }
    for (const f of snacksFor('light', { age: 15 })) expect(SNACKS.energy).toContain(f.name)
  })
})

describe('snack ideas', () => {
  it('are real foods from our list, and light ones are light', () => {
    for (const x of Object.values(SNACKS).flat()) expect(FOODS.some((f) => f.name === x), x).toBe(true)
    for (const f of snacksFor('light', { age: 30 }, 0, 99)) expect((f.per.kcal * f.grams) / 100, f.name).toBeLessThan(110)
    for (const f of snacksFor('protein', { age: 30 }, 0, 99)) expect((f.per.protein * 4) / f.per.kcal, f.name).toBeGreaterThan(0.3)
  })
  it('there is always one, with any allergy', () => {
    for (const a of ALLERGEN_IDS) for (const k of ['protein', 'energy', 'light'] as const) expect(snacksFor(k, { age: 30, allergies: [a] }).length, `${a} ${k}`).toBeGreaterThan(1)
    for (const k of ['protein', 'energy', 'light'] as const) expect(snacksFor(k, { age: 30, allergies: [...ALLERGEN_IDS] }).length, k).toBeGreaterThan(0)
  })
})
