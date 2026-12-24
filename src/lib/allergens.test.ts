import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import data from '../data/library.json'
import type { Library } from '../data/library'
import { SMALL_APPETITE_TIPS } from '../data/meals'
import { visibleScreens } from '../data/quiz'
import { INGREDIENTS, INGREDIENT_LIST, SHAKES } from '../data/shakes'
import { useStore } from '../store'
import { ALLERGENS, ALLERGEN_IDS, allergensIn, avoids, blockedBy, cleanAllergies, safeLines, togetherNotes, type AllergenId } from './allergens'
import { fromOff, lookupUrl } from './barcode'
import { EMPTY_FOOD } from './food'
import { betterPicks, byId, cleanUserFood, drinksFor, STAPLES, suits, teenIdeas } from './foods'
import { dailyTip, nextBite, type WeekDay } from './fuel'
import { pickMeals, shakeFits, sizeOf } from './library'
import { judge } from './ownfood'
import { whatChanged } from './ripple'
import { sanitizeProfile } from './sanitize'
import { canHave, personalise, recommend, stageRecipe, swapOptions, totals } from './shakes'
import type { Profile } from './types'
import { stallFix } from './weekcheck'

vi.hoisted(() => {
  const m = new Map<string, string>()
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } })
})

const { meals, shakes } = data as unknown as Library
const none = { likes: [], hidden: [], ideas: [] }
const A = { sex: 'male', age: 30, heightCm: 180, weightKg: 80, goal: 'hard', level: 'beginner', daysPerWeek: 3, meals: 3, budget: 'medium', appetite: 'normal' } as Profile
const people = (['hard', 'max', 'lean', 'cut', 'same'] as const).flatMap((goal) => [{ ...A, goal }, { ...A, goal, appetite: 'small' as const, budget: 'low' as const }]).concat([{ ...A, age: 16, goal: 'hard' }, { ...A, age: 16, goal: 'hard', teenPowder: true }, { ...A, age: 12, goal: 'lean' }])
/** Written by hand, so these tests do not lean on the same rules they check. */
const NEVER: Record<AllergenId, RegExp> = {
  milk: /\b(?:whole milk|2% milk|dry milk|greek yogurt|(?<!soy )yogurt|cheddar|mozzarella|feta|parmesan|cottage cheese|ricotta|whey|casein|butter(?! ?milk)(?<!(?:peanut|almond|seed|nut) butter)|cream cheese|paneer|halloumi)\b/i,
  egg: /\beggs?\b(?! ?plant)|mayonnaise/i, peanut: /peanut/i, treenut: /almond|walnut|cashew|pecan|pistachio|hazelnut|pesto/i, wheat: /(?<!buck)wheat|(?<!corn |chickpea |almond )flour|couscous|bulgur|panko|naan|soy sauce|(?<!chickpea or lentil )pasta(?! sauce)|bread(?!fruit)/i, gluten: /(?<!buck)wheat|(?<!gluten-free old-fashioned )\boats?\b|couscous|bulgur|panko|naan|soy sauce|barley|bread/i,
  soy: /\bsoy|tofu|edamame|tempeh|miso|gochujang/i, fish: /salmon|tuna|\bcod\b|tilapia|fish|anchov|sardine/i, shellfish: /shrimp|crab|lobster|oyster/i, mollusk: /oyster|scallop|clam|mussel/i, sesame: /sesame|tahini|hummus/i, mustard: /mustard|mayonnaise/i, celery: /celery/i, lupin: /lupin/i, sulphite: /raisin|vinegar|dried apricot|prune/i,
}
const TAGGED: Partial<Record<AllergenId, string[]>> = { milk: ['dairy'], egg: ['egg'], peanut: ['peanut'], treenut: ['treenut'], wheat: ['wheat'], gluten: ['wheat', 'gluten'], soy: ['soy'], fish: ['fish'], shellfish: ['shellfish'], sesame: ['sesame'] }

describe('reading foods', () => {
  it('finds the hidden ones, and leaves plain food alone', () => {
    const has = (t: string, ...x: AllergenId[]) => expect(x.filter((y) => !allergensIn(t).includes(y)), t).toEqual([])
    has('Peanut butter', 'peanut'); has('Low-sodium soy sauce', 'soy', 'wheat', 'gluten'); has('Basil pesto', 'milk', 'treenut'); has('Light mayonnaise', 'egg'); has('Hummus', 'sesame'); has('Oyster sauce', 'mollusk', 'soy'); has('Whey protein', 'milk'); has('Caesar dressing', 'fish', 'egg', 'milk'); has('Oat milk', 'gluten'); has('Chocolate bar', 'milk', 'peanut', 'treenut')
    for (const t of ['Peanut butter', 'Almond butter', 'Coconut milk, canned', 'Soy milk', 'Rice drink', 'Cocoa butter']) expect(allergensIn(t), t).not.toContain('milk')
    for (const t of ['Chicken breast', 'White rice', 'Banana', 'Olive oil', 'Eggplant, sliced', 'Butternut squash', 'Nutmeg', 'Buckwheat', 'Coconut milk, canned', 'Rice drink', 'Hemp hearts']) expect(allergensIn(t), t).toEqual([])
    expect(allergensIn('Gluten-free oats')).not.toContain('gluten')
  })
  it('understands typed allergies and foods that belong together', () => {
    expect(avoids({ allergyOther: 'peanuts, celiac' })).toEqual(['peanut', 'wheat', 'gluten'])
    expect(blockedBy('Guacamole', { allergyOther: 'latex' })).toEqual(['latex'])
    expect(blockedBy('Kiwi', { allergyOther: 'kiwi fruit' })).toHaveLength(1)
    expect(blockedBy('Chicken breast', { allergyOther: 'none' })).toEqual([])
    expect(togetherNotes({ allergies: ['peanut'] })[0]).toMatch(/tree nuts/)
  })
})

describe('nothing we suggest has one of their allergens', () => {
  for (const a of ALLERGEN_IDS) it(ALLERGENS[a].label, () => {
    for (const base of people) {
      const p = { ...base, allergies: [a] }
      // shakes: every one of them, bigger ones too, and every swap
      for (const s of SHAKES) for (const stage of [undefined, 'stalled', 'fast', 'heavier'] as const) {
        const r = stageRecipe(personalise(s.amounts, p).amounts, stage, p).amounts
        for (const id of Object.keys(r)) { expect(canHave(INGREDIENTS[id], p), `${s.id} ${id}`).toBe(true); expect(INGREDIENTS[id].name, s.id).not.toMatch(NEVER[a]) }
        expect(totals(r).kcal, `${s.id} is still a shake`).toBeGreaterThan(a === 'milk' || a === 'soy' ? 230 : 300)
      }
      for (const x of INGREDIENT_LIST) for (const y of swapOptions(x.id, p)) expect(y.name).not.toMatch(NEVER[a])
      const why = recommend(p).why; if (!/we made it without/.test(why)) expect(why).not.toMatch(NEVER[a])
      // meals, with something to eat in every size
      const list = pickMeals(meals, p, none)
      expect(list.length, `${a} meals`).toBeGreaterThan(40)
      expect(new Set(list.map(sizeOf)).size).toBe(4)
      for (const m of list) { for (const i of m.items ?? []) expect(i[0], m.name).not.toMatch(NEVER[a]); for (const t of TAGGED[a] ?? []) expect(m.contains, m.name).not.toContain(t) }
      for (const s of shakes.filter((x) => shakeFits(x, p))) for (const t of TAGGED[a] ?? []) expect(s.contains, s.name).not.toContain(t)
      // plain foods and every tip
      for (const f of [...STAPLES.filter((x) => suits(x, p)), ...drinksFor(p), ...teenIdeas(p).energy, ...teenIdeas(p).protein, ...betterPicks(byId.get(STAPLES[0].id)!, p)]) expect(f.name).not.toMatch(NEVER[a])
      expect(teenIdeas(p).protein.length).toBeGreaterThan(5)
      for (const t of safeLines(SMALL_APPETITE_TIPS, p)) expect(t).not.toMatch(NEVER[a])
      expect(safeLines(SMALL_APPETITE_TIPS, p).length).toBeGreaterThan(2)
      const goal = { kcal: 2800, protein: 150 }, low: WeekDay[] = [19, 20, 21].map((d) => ({ date: `2026-12-${d}`, logged: true, fuel: 20, on: false, had: { kcal: 2700, protein: 40, produce: 5, fiber: 30 }, goal }))
      for (const days of [low, low.map((d) => ({ ...d, had: { ...d.had, protein: 150, kcal: 1000 } })), low.map((d) => ({ ...d, had: { ...d.had, protein: 150, produce: 0 } }))]) { const t = dailyTip(EMPTY_FOOD, '2026-12-22', days, p); if (!t) { expect(p.goal).toBe('cut'); continue } expect(t.lines.length).toBeGreaterThan(1); for (const l of t.lines) expect(l).not.toMatch(NEVER[a]) }
      for (let day = 0; day < 31; day++) for (const had of [{ kcal: 0, protein: 0, produce: 0, fiber: 0 }, { kcal: 1500, protein: 150, produce: 0, fiber: 0 }, { kcal: 1500, protein: 150, produce: 9, fiber: 60 }]) { const b = nextBite(had, goal, p, { day }); expect(b!.foods.length).toBeGreaterThan(0); expect(b!.text).not.toMatch(NEVER[a]) }
      for (const h of ['hungry', 'busy', 'out'] as const) for (const t of stallFix({ p, date: '2026-12-22', tuning: { kcal: 0, steps: 0, cardio: 0, quiet: {}, changes: [] } } as never, [h])!.tips) expect(t).not.toMatch(NEVER[a])
    }
  })
  it('all of them together still leaves a shake and a next bite', () => {
    for (const base of people) {
      const p = { ...base, allergies: [...ALLERGEN_IDS] }
      for (const s of SHAKES) { const r = personalise(s.amounts, p).amounts; expect(Object.keys(r).length, s.id).toBeGreaterThan(2); expect(totals(r).kcal, s.id).toBeGreaterThan(230) }
      expect(nextBite({ kcal: 0, protein: 0, produce: 0, fiber: 0 }, { kcal: 2800, protein: 150 }, p)!.foods.length).toBeGreaterThan(0)
      expect(pickMeals(meals, p, none).length).toBeGreaterThan(0)
    }
  })
})

describe('typing, scanning and saving', () => {
  beforeAll(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 22, 9)) })
  afterAll(() => { vi.useRealTimers() })
  it('says no to their own words for it, and says why', () => {
    expect(judge('peanut butter', { ...A, allergies: ['peanut'] })).toMatchObject({ kind: 'no', why: expect.stringMatching(/may have peanuts/) })
    expect(judge('peanut butter', A)!.kind).toBe('have')
  })
  it('uses what the label says on a scanned product, and still sends only the barcode', () => {
    expect(lookupUrl('3017620422003').split('?')[0]).toMatch(/\/3017620422003$/)
    const f = fromOff('3017620422003', { product: { product_name: 'Crunchy spread', nutriments: { 'energy-kcal_100g': 500, proteins_100g: 6 }, allergens_tags: ['en:nuts'], traces_tags: ['en:peanuts'] } })!
    expect(f.has).toEqual(['en:nuts', 'en:peanuts'])
    expect(suits(f, { allergies: ['treenut'] })).toBe(false); expect(suits(f, { allergies: ['peanut'] })).toBe(false); expect(suits(f, { allergies: ['fish'] })).toBe(true)
    expect(cleanUserFood(JSON.parse(JSON.stringify(f)))!.has).toEqual(f.has)
  })
  it('a new allergy changes the shake, the shopping list and the plan, and past days stay', () => {
    const e = (name: string) => ({ id: name, at: 0, name, kind: 'food' as const, kcal: 100, protein: 5 })
    useStore.setState({ profile: { ...A }, done: true, food: { ...EMPTY_FOOD, shake: { from: 'mine', amounts: { 'whole-milk': 300, 'peanut-butter': 2 } }, shopping: [{ id: 'a', name: 'Peanut butter', amount: 14, unit: 'tbsp' }], planned: { '2026-12-20': [e('Peanut butter')], '2026-12-23': [e('Peanut butter'), e('Banana')] } } })
    const before = useStore.getState()
    before.setAnswer('allergies', ['peanut'])
    const now = useStore.getState()
    expect(now.food.shake!.amounts).toEqual({ 'whole-milk': 300, 'sunflower-butter': 2 })
    expect(now.food.shopping[0].name).toBe('Sunflower seed butter')
    expect(now.food.planned['2026-12-20']).toHaveLength(1); expect(now.food.planned['2026-12-23'].map((x) => x.name)).toEqual(['Banana'])
    const news = whatChanged({ ...before, profile: before.profile as Profile }, { ...now, profile: now.profile as Profile }, '2026-12-22').join(' ')
    expect(news).toMatch(/leave out peanuts/); expect(news).toMatch(/Taken off your food plan: Peanut butter/)
  })
  it('is asked in the quiz, and damaged answers are dropped but never read as "none"', () => {
    expect(visibleScreens(A).find((s) => s.id === 'allergy')!.members.map((m) => m.id)).toEqual(['allergies', 'allergyOther'])
    expect(sanitizeProfile({ allergies: ['milk', 'x', 3], allergyOther: 5 })).toMatchObject({ allergies: ['milk'] })
    expect(sanitizeProfile({ allergies: 'milk' }).allergies).toBeUndefined(); expect(cleanAllergies(undefined)).toBeUndefined()
  })
})
