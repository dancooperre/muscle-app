import { existsSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import data from '../data/library.json'
import { picOf, type Library } from '../data/library'
import { cleanFood, EMPTY_FOOD, toggleHidden, toggleLike } from './food'
import { cuisinesIn, effortOf, goalTip, ideaHelp, itemText, match, mealFits, mealsOfTheDay, pickMeals, qtyText, shakeFits, sizeOf, stepText, swapText, swapsFor, toShop } from './library'

const { meals, shakes } = data as unknown as Library
const none = { likes: [], hidden: [], ideas: [] }, adult = { age: 30, goal: 'hard' as const }, teen = { age: 16, goal: 'lean' as const }

describe('the recipe library', () => {
  it('has everything a card and a recipe need, and every picture is there', () => {
    expect(meals.length).toBeGreaterThan(180)
    for (const d of [...meals, ...shakes]) {
      expect(d.name && d.steps.length && d.kcal > 0 && d.protein > 0 && (d.items ?? d.lines)!.length, d.id).toBeTruthy()
      if (d.pic) expect(existsSync(`public/meals/${d.id}.webp`), d.id).toBe(true)
    }
    expect(readdirSync('public/meals').length).toBe([...meals, ...shakes].filter((d) => d.pic).length)
    for (const m of meals) expect(m.mins, m.id).toBeGreaterThan(0)
  })
  it('has a picture for every dessert, and a new address for a picture that was replaced', () => {
    expect(meals.filter((m) => /^d\d/.test(m.id) && !m.pic).map((m) => m.id)).toEqual([])
    expect(picOf({ id: 'r144', pic: true })).toMatch(/r144\.webp\?v=2$/)
    expect(picOf({ id: 'd001', pic: true })).toMatch(/d001\.webp$/)
    expect(picOf({ id: 'x001' })).toBeUndefined()
  })
  it('sorts by effort and by size, and together they cover every meal', () => {
    for (const e of ['premade', 'easy', 'medium', 'hard'] as const) for (const s of ['snack', 'regular', 'large'] as const) for (const m of pickMeals(meals, adult, none, { effort: e, size: s })) expect([effortOf(m), sizeOf(m)]).toEqual([e, s])
    expect((['premade', 'easy', 'medium', 'hard'] as const).reduce((n, effort) => n + pickMeals(meals, adult, none, { effort }).length, 0)).toBe(meals.length)
    for (const size of ['snack', 'regular', 'large'] as const) expect(pickMeals(meals, adult, none, { size }).length).toBeGreaterThan(10)
  })
  it('keeps out what they can not have or typed as a food they avoid', () => {
    for (const m of pickMeals(meals, { ...adult, dislikes: 'shellfish, nuts' }, none)) { expect(m.contains, m.id).not.toContain('shellfish'); expect(m.contains, m.id).not.toContain('peanut'); expect(m.contains, m.id).not.toContain('treenut') }
    for (const m of pickMeals(meals, { ...adult, dislikes: 'gluten' }, none)) expect(m.contains).not.toContain('wheat')
    for (const m of meals.filter((x) => mealFits(x, { dairyFree: true }) && x.contains.includes('dairy'))) expect(m.diet!.dairy.swaps.length).toBeGreaterThan(0)
    expect(pickMeals(meals, { ...adult, dislikes: 'peanut butter' }, none).some((m) => /peanut butter/i.test(m.name))).toBe(false)
  })
  it('gives under 18 no powder, creatine or caffeine, also not as a swap', () => {
    for (const age of [13, 14, 16, 17]) for (const s of shakes.filter((x) => shakeFits(x, { age }))) {
      expect(s.powder || s.creatine || s.caffeine, s.id).toBe(false)
      expect([s.name, ...s.items!.map((i) => i[0]), ...swapsFor([...s.dairyFree, ...s.vegan], { age })].join(' '), s.id).not.toMatch(/whey|protein powder|creatine|coffee|espresso/i)
    }
    for (const age of [13, 16, 18, 30, 50, 60, 70]) expect(shakes.filter((x) => shakeFits(x, { age })).length, String(age)).toBeGreaterThan(1)
    expect(swapsFor(['milk powder → 1 scoop pea protein powder', 'milk → soy milk'], teen)).toEqual(['milk → soy milk'])
    for (const m of meals) expect((m.items?.map((i) => i[0]) ?? m.lines!).join(' '), m.id).not.toMatch(/whey|casein|protein powder|creatine/i)
  })
  it('finds food by theme, name and ingredient', () => {
    expect(cuisinesIn('taco night')).toContain('Tex-Mex')
    for (const m of pickMeals(meals, adult, none, { q: 'thai food' })) expect(match(m, 'thai food')).toBeGreaterThan(0)
    expect(pickMeals(meals, adult, none, { q: 'salmon' })[0].name).toMatch(/salmon/i)
    expect(pickMeals(meals, adult, none, { q: 'qqqq' })).toEqual([])
  })
  it('learns from what they made, star and hide', () => {
    const top = (t: Parameters<typeof pickMeals>[2]) => pickMeals(meals, adult, t).slice(0, 10)
    const korean = (l: typeof meals) => l.filter((m) => m.cuisine === 'Korean').length
    expect(korean(top({ ...none, ideas: [{ id: 'a', text: 'korean bulgogi bowl', at: 1 }] }))).toBeGreaterThan(korean(top(none)))
    let f = toggleLike(EMPTY_FOOD, 'r050'); expect(top(f)[0].id).toBe('r050')
    f = toggleHidden(f, 'r050'); expect(f.likes).toEqual([]); expect(pickMeals(meals, adult, f).some((m) => m.id === 'r050')).toBe(false)
    expect(cleanFood(JSON.parse(JSON.stringify({ ...f, ideas: [{ id: 'a', text: 'pho', at: 1 }] })))).toMatchObject({ hidden: ['r050'], ideas: [{ text: 'pho' }] })
    expect(ideaHelp('eggs with salsa')).toMatch(/eggs? gives you protein|protein, which/)
    expect(ideaHelp('rice and salsa')).toMatch(/Add a protein food/)
    expect(ideaHelp('grandma special')).toMatch(/Got it/)
  })
  it('shows other meals every day', () => {
    const l = pickMeals(meals, adult, none), a = mealsOfTheDay(l, 3), b = mealsOfTheDay(l, 4)
    expect(new Set(a).size).toBe(4); expect(a).not.toEqual(b)
  })
  it('writes amounts for both kinds of units', () => {
    expect([0.5, 1.5, 1 / 3, 2, 0.75].map(qtyText)).toEqual(['½', '1½', '⅓', '2', '¾'])
    expect(itemText(['rice, cooked', 1.5, 'cup', 240], 'imperial')).toBe('1½ cups rice, cooked')
    expect(itemText(['rice', 1, 'cup', 160], 'metric', 2)).toBe('320 g rice')
    expect(itemText(['bananas', 2, 'each', 236], 'metric')).toBe('2 bananas')
    expect(stepText('Bake at 425 F to 165 F.', 'metric')).toBe('Bake at 220 °C to 74 °C.')
    expect(itemText(['tomatoes, diced', 1, 'each', 120], 'imperial')).toBe('1 tomato, diced')
    expect(itemText(['bay leaves', 1, 'each', 1], 'imperial')).toBe('1 bay leaf')
    expect(itemText(['large eggs', 0.5, 'each', 25], 'imperial')).toBe('½ large egg')
    expect(itemText(['zucchini', 1, 'each', 25], 'imperial')).toBe('1 zucchini')
    expect(swapText('feta → leave out')).toBe('feta: leave it out')
    expect(swapText('2% milk → 1 1/2 cup soy milk')).toBe('2% milk: use 1 1/2 cups soy milk')
    expect(swapText('milk → 1/2 cup soy milk')).toBe('milk: use 1/2 cup soy milk')
    expect(toShop(meals.find((m) => m.items)!, 2)[0]).toHaveProperty('amount')
  })
  it('never offers a lighter version under 18, and hides numbers when asked', () => {
    const m = meals.find((x) => x.modes && x.modes.cut[0] < x.kcal - 50)!
    expect(goalTip(m, { age: 30, goal: 'cut' }, false)).toMatch(/kcal/)
    expect(goalTip(m, { age: 16, goal: 'cut' }, false)).toBeUndefined()
    expect(goalTip(m, { age: 30, goal: 'cut' }, true)).not.toMatch(/\d/)
  })
})
