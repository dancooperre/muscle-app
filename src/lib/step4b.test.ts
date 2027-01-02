import { beforeEach, describe, expect, it } from 'vitest'
import { FOODS, type Food } from '../data/foods'
import { checkDigit, expandE, forgetLookups, fromOff, KEEP_MS, lookup, lookupUrl, LOOKUP_INIT, readCode } from './barcode'
import { addEntry, cleanFood, dayOf, eaten, eatPlanned, EMPTY_FOOD, logFood, mealsFor, planFood, saveProduct, toggleMeal, type FoodState } from './food'
import { foodScore, labelFor, noScoreWhy } from './foodScore'
import { betterPicks, canDrink, drinksFor, entryFor, hasDairy, kindOf, portionText, proteinPerMoney, searchFoods, suits, teenIdeas } from './foods'
import { careNote, dailyTip, extraFor, fuel, isEasy, nextBite, onTarget, spreadOffer, weekOf } from './fuel'
import { cleanRecipe, itemFrom, matchFood, readAmount, readLine, readRecipe, readShared, recipeFood, recipeProduce, shareCode, shareText } from './recipe'

const food = (n: string): Food => { const f = FOODS.find((x) => x.name === n); if (!f) throw new Error(n); return f }
const label = (n: string, goal: 'lean' | 'hard' | 'cut' = 'lean') => foodScore(food(n), goal)?.label
const adult = { age: 30, goal: 'lean' as const }

describe('the food list', () => {
  it('has about 400 foods with believable numbers and no doubles', () => {
    expect(FOODS.length).toBeGreaterThan(380)
    expect(new Set(FOODS.map((f) => f.id)).size).toBe(FOODS.length)
    expect(new Set(FOODS.map((f) => f.name)).size).toBe(FOODS.length)
    for (const f of FOODS) {
      expect(f.grams, f.name).toBeGreaterThan(0)
      expect(f.per.protein + f.per.fat + f.per.carbs, f.name).toBeLessThanOrEqual(102)
      if (f.cat !== 'alcohol' && !/Cocoa powder|Wheat bran|Baking powder|Vanilla extract/.test(f.name) && f.per.kcal > 40) expect(Math.abs(f.per.kcal - (f.per.protein * 4 + f.per.carbs * 4 + f.per.fat * 9)) / f.per.kcal, f.name).toBeLessThan(f.cat === 'sauce' ? 0.6 : 0.45) // spices are mostly fiber
    }
  })
  it('finds foods in any word order, by other names, and never shows alcohol under 21', () => {
    expect(searchFoods('breast chicken', adult)[0].name).toMatch(/^Chicken breast/)
    expect(searchFoods('rice', adult)[0].name).toBe('White rice')
    expect(searchFoods('coke', adult)[0].name).toBe('Cola')
    expect(searchFoods('eggs', adult)[0].name).toMatch(/^Egg/)
    expect(searchFoods('yoghurt', adult).length).toBeGreaterThan(1)
    expect(searchFoods('beer', { age: 20 }).some((f) => f.cat === 'alcohol')).toBe(false)
    expect(searchFoods('beer', { age: 21 })[0].name).toBe('Beer')
    expect(searchFoods('  ', adult)).toEqual([])
  })
})

describe('food score', () => {
  it('locks the scores from the plan', () => {
    for (const goal of ['lean', 'hard', 'cut'] as const) {
      for (const n of ['Chicken breast', 'Greek yogurt, plain nonfat', 'Oats, dry']) expect(label(n, goal), n).toBe('Great')
      for (const n of ['Banana', 'Whole milk', 'Olive oil', 'Peanut butter']) expect(foodScore(food(n), goal)!.score, n).toBeGreaterThanOrEqual(50)
      expect(label('Potato chips', goal)).toBe('Now and then')
      expect(label('Cola', goal)).toBe('Treat')
    }
  })
  it('works out the formula by hand', () => {
    // 40 + 40 protein, then 1 g saturated fat in 165 kcal takes about 2
    expect(foodScore({ cat: 'protein', per: { kcal: 165, protein: 31, carbs: 0, fat: 3.6, fiber: 0, sugar: 0, sat: 1, sodium: 74 } }, 'cut')!.score).toBe(78)
  })
  it('never guesses a missing number', () => {
    const per = food('Oats, dry').per
    for (const k of ['sugar', 'sat', 'sodium'] as const) expect(foodScore({ ...food('Oats, dry'), per: { ...per, [k]: undefined } }, 'lean')).toBeUndefined()
    expect(noScoreWhy({ ...food('Oats, dry'), per: { ...per, sugar: undefined } })).toBe('Not enough information')
    expect(foodScore(food('Water'), 'lean')).toBeUndefined()
  })
  it('stays between 0 and 100, caps empty drinks at 30, and is never unkind', () => {
    for (const f of FOODS) for (const goal of ['lean', 'cut'] as const) {
      const s = foodScore(f, goal)
      if (!s) continue
      expect(s.score).toBeGreaterThanOrEqual(0); expect(s.score).toBeLessThanOrEqual(100)
      expect(s.label).toBe(labelFor(s.score)); expect(s.why).toMatch(/^[A-Z].*\.$/)
      expect(s.why).not.toMatch(/\bbad\b|avoid|junk|unhealthy/i)
    }
    for (const n of ['Cola', 'Orange juice', 'Beer', 'Sports drink']) expect(foodScore(food(n), 'lean')!.score).toBeLessThanOrEqual(30)
  })
  it('only adds the goal bonus from 50 up', () => {
    expect(foodScore(food('Peanut butter'), 'lean')!.score - foodScore(food('Peanut butter'), 'cut')!.score).toBe(10)
    expect(foodScore(food('Milk chocolate'), 'lean')!.score).toBe(foodScore(food('Milk chocolate'), 'cut')!.score)
  })
})

describe('daily fuel', () => {
  const goal = { kcal: 2800, protein: 140 }
  it('gives 50 for protein, 30 for calories and 20 for plants and fiber', () => {
    const had = { kcal: 0, protein: 0, fiber: 0, produce: 0 }
    expect(fuel(had, goal).total).toBe(0)
    expect(fuel({ ...had, protein: 140 }, goal).total).toBe(50)
    expect(fuel({ ...had, kcal: 2800 }, goal).total).toBe(30)
    expect(fuel({ ...had, produce: 5, fiber: 38 }, goal).total).toBe(20)
  })
  it('going over never takes any away', () => {
    const full = { kcal: 2800, protein: 140, fiber: 40, produce: 5 }
    expect(fuel(full, goal).total).toBe(100)
    expect(fuel({ kcal: 9000, protein: 400, fiber: 90, produce: 20 }, goal).total).toBe(100)
  })
  it('fills all the way from the meal checklist and the shake, with no logging', () => {
    let f: FoodState = EMPTY_FOOD
    const shake = { kcal: 650, protein: 60 }
    for (const m of mealsFor(goal, shake, 4)) f = toggleMeal(f, '2026-12-22', m)
    f = addEntry(f, '2026-12-22', { name: 'Shake', kind: 'shake', ...shake })
    expect(fuel(eaten(dayOf(f, '2026-12-22')), goal).total).toBeGreaterThanOrEqual(99)
  })
  it('an easy week only looks at protein, until the date picked', () => {
    expect(fuel({ kcal: 500, protein: 140, fiber: 0, produce: 0 }, goal, true).total).toBe(100)
    const f = { ...EMPTY_FOOD, easyUntil: '2026-12-26' }
    expect(isEasy(f, '2026-12-26')).toBe(true)
    expect(isEasy(f, '2026-12-27')).toBe(false)
  })
  it('names the next best bite and respects dairy-free and dislikes', () => {
    const had = { kcal: 2000, protein: 108, fiber: 36, produce: 5 }
    const b = nextBite(had, goal, adult, { shake: true })!
    expect(b.text).toMatch(/^You need 32 g more protein\. Try .+ or your shake\.$/)
    for (let day = 0; day < 40; day++) for (const f of nextBite(had, goal, { ...adult, dairyFree: true, dislikes: 'eggs, tuna' }, { day })!.foods) {
      expect(hasDairy(f), f.name).toBe(false); expect(f.name).not.toMatch(/egg|tuna/i)
    }
    expect(nextBite({ kcal: 2800, protein: 140, fiber: 40, produce: 5 }, goal, adult)).toBeUndefined()
  })
})

describe('the week', () => {
  const goal = () => ({ kcal: 2800, protein: 140 }), today = '2026-12-22'
  const ate = (f: FoodState, d: string, kcal: number, protein: number) => addEntry(f, d, { name: 'Food', kind: 'quick', kcal, protein, produce: 5, fiber: 38 })
  it('counts days on target', () => {
    const f = ate(ate(EMPTY_FOOD, '2026-12-21', 2800, 140), '2026-12-22', 300, 10)
    expect(onTarget(weekOf(f, today, goal, 2))).toBe('This week: 1 of 2 days on target.')
  })
  it('spreads a low day, at most 250 kcal a day, and never after a big day or for fat loss', () => {
    const low = ate(EMPTY_FOOD, '2026-12-21', 2100, 120), y = (f: FoodState) => weekOf(f, today, goal, 2)[0]
    expect(spreadOffer(low, today, y(low), { goal: 'lean' })).toEqual({ days: 3, kcal: 230 })
    expect(spreadOffer(low, today, y(low), { goal: 'cut' })).toBeUndefined()
    const big = ate(EMPTY_FOOD, '2026-12-21', 4500, 200)
    expect(spreadOffer(big, today, y(big), { goal: 'lean' })).toBeUndefined()
    expect(spreadOffer(EMPTY_FOOD, today, y(EMPTY_FOOD), { goal: 'lean' })).toBeUndefined() // nothing ticked is not the same as nothing eaten
    const tiny = ate(EMPTY_FOOD, '2026-12-21', 300, 10)
    expect(spreadOffer(tiny, today, y(tiny), { goal: 'hard' })!.kcal).toBeLessThanOrEqual(250)
  })
  it('the extra runs for its days and then stops', () => {
    const f = { ...EMPTY_FOOD, extra: { from: '2026-12-22', days: 3, kcal: 230 } }
    expect(['2026-12-21', '2026-12-22', '2026-12-24', '2026-12-25'].map((d) => extraFor(f, d))).toEqual([0, 230, 230, 0])
  })
  it('one tip a day, tied to what happened, and it can be turned off', () => {
    let f = EMPTY_FOOD
    for (const d of ['19', '20', '21']) f = ate(f, `2026-12-${d}`, 2700, 80)
    const w = weekOf(f, today, goal)
    expect(dailyTip(f, today, w, { goal: 'lean', appetite: 'normal', dairyFree: false })!.title).toMatch(/Protein was low 3 days/)
    expect(dailyTip({ ...f, seen: { tip: today } }, today, w, { goal: 'lean', appetite: 'normal', dairyFree: false })).toBeUndefined()
    expect(dailyTip({ ...f, tipsOff: true }, today, w, { goal: 'lean', appetite: 'normal', dairyFree: false })).toBeUndefined()
  })
  it('several very low days bring a kind note, then two weeks of quiet', () => {
    let f = EMPTY_FOOD
    for (const d of ['19', '20', '21']) f = ate(f, `2026-12-${d}`, 700, 40)
    expect(careNote(f, today, weekOf(f, today, goal))).toBe(true)
    expect(careNote({ ...f, seen: { care: '2026-12-20' } }, today, weekOf(f, today, goal))).toBe(false)
  })
})

describe('logging', () => {
  it('counts a portion, remembers it, and names it in words', () => {
    const e = entryFor(food('Banana'), 236)
    expect(e.kcal).toBe(210); expect(e.produce).toBeCloseTo(2.95)
    expect(logFood(EMPTY_FOOD, '2026-12-22', e).usual[food('Banana').id]).toBe(236)
    expect(portionText(food('Banana'), 236)).toBe('2 × 1 medium')
  })
  it('plans food, fills the shopping list and logs it in one tap', () => {
    let f = planFood(EMPTY_FOOD, ['2026-12-23', '2026-12-24'], entryFor(food('Salmon')), [{ name: 'Salmon', amount: 142, unit: 'g' }])
    expect(f.shopping).toHaveLength(1); expect(f.shopping[0].amount).toBe(284)
    f = eatPlanned(f, '2026-12-23', f.planned['2026-12-23'][0].id)
    expect(f.planned['2026-12-23']).toBeUndefined()
    expect(eaten(dayOf(f, '2026-12-23')).protein).toBe(31)
  })
  it('alcohol only from 21, dairy-free drinks first for dairy-free people', () => {
    expect(canDrink({})).toBe(false)
    expect(drinksFor({ age: 20 }).some((f) => f.cat === 'alcohol')).toBe(false)
    expect(drinksFor({ age: 21 }).some((f) => f.cat === 'alcohol')).toBe(true)
    expect(drinksFor({ age: 30, dairyFree: true }).some(hasDairy)).toBe(false)
  })
  it('under 18 gets ideas and no powders or alcohol', () => {
    const t = teenIdeas({ age: 15 })
    expect(t.energy.length).toBeGreaterThan(4); expect(t.protein.length).toBeGreaterThan(4)
    for (const f of [...t.energy, ...t.protein]) expect(f.name).not.toMatch(/powder|whey|beer|wine/i)
  })
  it('better picks are the same kind, score higher and suit the person', () => {
    const picks = betterPicks(food('Yogurt with fruit'), adult)
    expect(picks.length).toBeGreaterThan(0)
    for (const f of picks) expect(kindOf(f.name)).toBe('yogurt')
    expect(betterPicks(food('Cola'), { ...adult, dairyFree: true }).some(hasDairy)).toBe(false)
    expect(betterPicks(food('Cola'), adult).length).toBeGreaterThan(0)
    for (const f of FOODS) for (const x of betterPicks(f, adult)) { expect(suits(x, adult)).toBe(true); expect(foodScore(x, 'lean')!.score).toBeGreaterThan(foodScore(f, 'lean')?.score ?? 0) }
  })
  it('protein for the money', () => { expect(proteinPerMoney(food('Greek yogurt, plain nonfat'), 900, 6)).toBe(15); expect(proteinPerMoney(food('Banana'), 0, 2)).toBeUndefined() })
})

describe('barcodes', () => {
  beforeEach(forgetLookups)
  const product = { product: { product_name: 'Protein Pudding', brands: 'Testbrand, Other', categories_tags: ['en:dairies', 'en:desserts'], serving_quantity: '200', product_quantity: 200, nutriments: { 'energy-kcal_100g': 76, proteins_100g: 10, carbohydrates_100g: 6.6, sugars_100g: 5, fat_100g: 1.5, 'saturated-fat_100g': 1, salt_100g: 0.25 } } }
  const ok = (body: unknown, status = 200) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch
  it('checks the last digit and opens up short codes', () => {
    expect(readCode('3017620422003')).toBe('3017620422003')
    expect(readCode('3017620422004')).toBeUndefined()
    expect(readCode('0 12345 67890 5')).toBe('012345678905')
    expect(readCode('96385074')).toBe('96385074')
    expect(expandE('04252614')).toBe('042100005264'); expect(checkDigit('042100005264')).toBe(true)
    expect(readCode('04252614')).toBe('042100005264')
    expect(readCode('hello')).toBeUndefined()
  })
  it('sends the barcode number and nothing else about the user', async () => {
    const calls: [string, RequestInit][] = []
    const spy = (async (u: string, i: RequestInit) => { calls.push([u, i]); return new Response(JSON.stringify(product)) }) as unknown as typeof fetch
    await lookup('3017620422003', [], spy)
    expect(calls).toHaveLength(1)
    const [u, i] = calls[0]
    expect(u).toBe(lookupUrl('3017620422003'))
    expect(u.replace('3017620422003', '')).toBe(lookupUrl('')) // the same for everybody
    expect(new URL(u).host).toBe('world.openfoodfacts.org')
    expect(i.credentials).toBe('omit'); expect(i.referrerPolicy).toBe('no-referrer')
    expect(i.body).toBeUndefined(); expect(i.headers).toBeUndefined(); expect(LOOKUP_INIT.method).toBeUndefined()
  })
  it('reads the answer and leaves missing numbers missing', async () => {
    const r = await lookup('3017620422003', [], ok(product))
    if (r.ok !== 'found') throw new Error(r.ok)
    expect(r.food.name).toBe('Protein Pudding, Testbrand'); expect(r.food.grams).toBe(200)
    expect(r.food.per.sodium).toBe(100); expect(r.food.per.fiber).toBeUndefined()
    const bare = fromOff('1', { product: { product_name: 'X', nutriments: { 'energy-kcal_100g': 100, proteins_100g: 5 } } })!
    expect(foodScore(bare, 'lean')).toBeUndefined()
    expect(fromOff('1', { product: { product_name: 'X', nutriments: {} } })).toBeUndefined()
  })
  it('unknown, offline and busy all lead somewhere, never to an error', async () => {
    expect((await lookup('3017620422003', [], ok({ status: 0 }, 404))).ok).toBe('unknown')
    expect((await lookup('3017620422003', [], ok({ status: 0 }))).ok).toBe('unknown')
    expect((await lookup('3017620422003', [], (async () => { throw new TypeError('offline') }) as never)).ok).toBe('offline')
    expect((await lookup('3017620422003', [], ok({}, 429))).ok).toBe('busy')
  })
  it('stays under 15 lookups a minute and keeps results for 90 days', async () => {
    let n = 0
    const count = (async () => { n++; return new Response(JSON.stringify(product)) }) as unknown as typeof fetch
    for (let i = 0; i < 20; i++) await lookup('3017620422003', [], count, 1000)
    expect(n).toBe(15)
    expect((await lookup('3017620422003', [], count, 62000)).ok).toBe('found'); expect(n).toBe(16)
    const saved = fromOff('3017620422003', product, 62000)!
    await lookup('3017620422003', [saved], count, 62000 + KEEP_MS - 1); expect(n).toBe(16)
    await lookup('03017620422003', [saved], count, 62000 + KEEP_MS + 1); expect(n).toBe(17)
    await lookup('3017620422003', [{ ...saved, fixed: true }], count, 62000 + KEEP_MS * 3); expect(n).toBe(17) // the user's own numbers win
  })
})

describe('recipes', () => {
  it('reads amounts', () => {
    expect(readAmount('1 1/2 cups oats')).toMatchObject({ n: 1.5, unit: 'cups' })
    expect(readAmount('½ onion')).toMatchObject({ n: 0.5 })
    expect(readAmount('200g chicken breast')).toMatchObject({ n: 200 })
    expect(readAmount('• 2-3 eggs')).toMatchObject({ n: 3 })
    expect(readAmount('a banana')).toMatchObject({ n: 1 })
  })
  it('finds the food and the grams', () => {
    const g = (s: string) => { const r = readLine(s); return [r.food?.name, Math.round(r.grams)] }
    expect(g('200 g chicken breast, diced')).toEqual(['Chicken breast, raw', 200])
    expect(g('200g chicken breast')).toEqual(['Chicken breast, raw', 200])
    expect(g('1 lb ground beef')[1]).toBe(454)
    expect(g('2 tbsp extra virgin olive oil')).toEqual(['Olive oil', 28])
    expect(g('1 cup rolled oats')).toEqual(['Oats, dry', 80])
    expect(g('1 cup rice')).toEqual(['White rice, dry', 185])
    expect(g('2 cups milk')).toEqual(['Whole milk', 488])
    expect(g('150 g cooked rice')).toEqual(['White rice', 150])
    expect(g('1 cup flour')).toEqual(['Flour, all-purpose', 125])
    expect(g('2 large eggs')).toEqual(['Egg', 100])
    expect(g('3 cloves garlic, minced')).toEqual(['Garlic', 9])
    expect(g('1 can (400 g) black beans')).toEqual(['Black beans', 400])
    expect(g('1 onion, chopped')).toEqual(['Onion', 110])
    expect(matchFood('dragon scales')).toBeUndefined()
  })
  it('reads a whole pasted recipe and says what it is not sure about', () => {
    const r = readRecipe('Ingredients:\n- 500 g chicken breast\n- 1 cup rice\n- unicorn dust\n\nMethod:\n')
    expect(r).toHaveLength(3)
    expect(r[2].unsure).toBe(true); expect(r[2].food).toBeUndefined()
  })
  const r = { id: 'a', name: 'Chicken & rice', serves: 2, items: [itemFrom(food('Chicken breast'), 300), itemFrom(food('White rice'), 400), itemFrom(food('Broccoli'), 200), itemFrom({ ...food('Oats, dry'), id: 'mine', name: 'Söße', per: { kcal: 50, protein: 1, carbs: 9, fat: 1, sugar: 2, sat: 0.2, sodium: 300 } }, 40)] }
  it('works out one serving and a score', () => {
    const f = recipeFood(r)
    expect(f.grams).toBe(470)
    expect(Math.round((f.per.protein * f.grams) / 100)).toBeGreaterThan(50)
    expect(foodScore(f, 'lean')!.score).toBeGreaterThan(50)
    expect(recipeProduce(r)).toBeCloseTo(1.25)
  })
  it('a shared recipe arrives the same, holds nothing about the user, and damage is refused', () => {
    const back = readShared(shareText(r, (g) => `${g} g`), 'b')!
    expect(back.name).toBe(r.name); expect(back.items.map((x) => [x.name, x.grams])).toEqual(r.items.map((x) => [x.name, x.grams]))
    expect(recipeFood(back).per.kcal).toBeCloseTo(recipeFood(r).per.kcal, 0)
    expect(shareCode(r).length).toBeLessThan(2000)
    expect(readShared('MR1.abc', 'b')).toBeUndefined()
    expect(readShared('https://example.com', 'b')).toBeUndefined()
    expect(cleanRecipe({ id: 'x', name: 'x', serves: 1, items: [{ name: 'a', grams: -1, per: {} }] }, true)).toBeUndefined()
  })
})

describe('saved data', () => {
  it('keeps everything through save and load, and drops only what is broken', () => {
    let f = saveProduct(EMPTY_FOOD, { ...food('Oats, dry'), staple: undefined, id: 'b123', code: '3017620422003', off: true, at: 5 })
    f = { ...f, usual: { x: 50 }, easyUntil: '2026-12-30', extra: { from: '2026-12-22', days: 2, kcal: 200 }, seen: { tip: '2026-12-22' }, tipsOff: true, compare: ['a'], planned: { '2026-12-23': [{ ...entryFor(food('Salmon')), id: 'p', at: 0 }] }, recipes: [{ id: 'r', name: 'R', serves: 2, items: [itemFrom(food('Banana'), 100)] }] }
    const g = cleanFood(JSON.parse(JSON.stringify(f)))
    expect(g).toMatchObject(JSON.parse(JSON.stringify(f)))
    expect(cleanFood({ ...f, products: [{ id: 1 }, 'x'], planned: { nope: [], '2026-12-23': 'x' }, extra: { from: 'x', days: 99, kcal: 9999 }, easyUntil: 4 })).toMatchObject({ products: [], planned: {} })
    expect(cleanFood({ days: {}, favs: [], shopping: [] })).toEqual(EMPTY_FOOD) // data saved by Step 4
  })
})
