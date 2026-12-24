import { describe, expect, it } from 'vitest'
import { FOODS } from '../data/foods'
import data from '../data/library.json'
import type { Library, Meal } from '../data/library'
import { INGREDIENTS, SHAKES } from '../data/shakes'
import { SNACKS } from '../data/snacks'
import { ALLERGEN_IDS, allergensIn, safeLines } from './allergens'
import { snacksFor } from './dayline'
import { dietBlocks, dietText, type Eats } from './diet'
import { suits, teenIdeas } from './foods'
import { mealFor, shakeFor, sizeOf } from './library'
import { personalise, recommend } from './shakes'
import { sanitizeState } from './sanitize'
import type { Profile } from './types'

const { meals, shakes } = data as unknown as Library
type P = Partial<Profile>
const big = ['milk', 'egg', 'peanut', 'treenut', 'wheat', 'soy', 'fish', 'shellfish', 'sesame'] as const
/** Everything people can pick, and the mixes that leave the least. */
const RESTRICTIONS: [string, P][] = [
  ['dairy-free', { dairyFree: true }], ...(['fish', 'vegetarian', 'vegan'] as Eats[]).map((eats): [string, P] => [eats, { eats }]), ...ALLERGEN_IDS.map((a): [string, P] => [`${a} allergy`, { allergies: [a] }]),
  ['all 9 big allergens', { allergies: [...big] }], ['milk and gluten', { allergies: ['milk', 'gluten'] }], ['vegetarian, no gluten', { eats: 'vegetarian', allergies: ['gluten'] }], ['vegetarian, dairy-free', { eats: 'vegetarian', dairyFree: true }],
  ['vegan, no gluten', { eats: 'vegan', allergies: ['gluten'] }], ['vegan, no soy', { eats: 'vegan', allergies: ['soy'] }], ['vegan, no nuts', { eats: 'vegan', allergies: ['peanut', 'treenut'] }],
]
/** Written by hand, apart from the rules in diet.ts. */
const ANIMAL = /\b(?:beef|steak|sirloin|chicken|turkey|pork|bacon|ham|sausage|lamb|salmon|tuna|cod|tilapia|shrimp|fish|oyster sauce|kimchi|gelatin|(?<!vegetable )broth)\b/i
const DAIRY = /\b(?:2% milk|whole milk|dry milk|whey|casein|greek yogurt|cheese|cheddar|mozzarella|parmesan|feta|ricotta|paneer|halloumi|queso|naan|pesto)\b|(?<!(?:peanut|seed|sunflower) )\bbutter\b/i
const textOf = (m: Pick<Meal, 'name' | 'items' | 'lines'>) => [m.name, ...(m.items?.map((i) => i[0]) ?? m.lines!)].join(' ; ')

describe('every way of eating has real meals', () => {
  it.each(RESTRICTIONS)('%s: enough snacks, regular meals, larger meals and quick ones, at every age', (_, r) => {
    for (const age of [13, 16, 30, 70]) {
      const fit = meals.flatMap((m) => mealFor(m, { age, ...r }) ?? []), n = (s: string) => fit.filter((m) => sizeOf(m) === s).length
      expect(n('snack')).toBeGreaterThanOrEqual(12); expect(n('regular')).toBeGreaterThanOrEqual(10); expect(n('large')).toBeGreaterThanOrEqual(10)
      expect(fit.filter((m) => m.mins <= 15).length).toBeGreaterThanOrEqual(12)
      expect(shakes.flatMap((s) => shakeFor(s, { age, ...r }) ?? []).length).toBeGreaterThanOrEqual(1)
    }
  })
  it('shows vegetarians no meat or fish, and vegans nothing from an animal', () => {
    for (const eats of ['vegetarian', 'vegan'] as Eats[]) for (const d of [...meals.flatMap((m) => mealFor(m, { age: 30, eats }) ?? []), ...shakes.flatMap((s) => shakeFor(s, { age: 30, eats }) ?? [])]) {
      expect(textOf(d), d.id).not.toMatch(ANIMAL)
      if (eats === 'vegan') { expect(textOf(d), d.id).not.toMatch(DAIRY); expect(textOf(d), d.id).not.toMatch(/\beggs?\b(?! ?plant)|honey|mayo/i); expect(d.contains.some((c) => ['dairy', 'egg', 'fish', 'shellfish'].includes(c)), d.id).toBe(false) }
    }
  })
  it('puts real swaps in a dairy-free meal, its allergens and its numbers, and never "leave it out"', () => {
    const all = meals.flatMap((m) => { const x = mealFor(m, { age: 30, dairyFree: true }); return x?.swapped ? [[m, x] as const] : [] })
    expect(all.length).toBeGreaterThan(10)
    for (const [was, now] of all) { expect(textOf(now), now.id).not.toMatch(DAIRY); expect(now.contains).not.toContain('dairy'); expect(now.items!.length).toBe(was.items!.length); expect(now.kcal).toBeGreaterThan(0); expect(now.swapped!.join()).not.toMatch(/leave/) }
    const oats = all.find(([m]) => m.id === 'r032')!
    expect(oats[1].contains).toContain('soy'); expect(oats[1].protein).toBeLessThan(oats[0].protein)
  })
  it('our own recipes name every allergen they have', () => {
    const tag: Record<string, string> = { milk: 'dairy', egg: 'egg', peanut: 'peanut', treenut: 'treenut', wheat: 'wheat', soy: 'soy', fish: 'fish', shellfish: 'shellfish', sesame: 'sesame' }
    for (const m of [...meals, ...shakes].filter((x) => x.id[0] === 'x')) for (const i of m.items!) {
      // bread and wraps "may have" more, so only the plain foods are checked here
      if (!/bread|tortilla|pita/.test(i[0])) for (const a of allergensIn(i[0])) if (tag[a]) expect(m.contains, `${m.id} ${i[0]}`).toContain(tag[a])
      expect(i[3], `${m.id} ${i[0]}`).toBeGreaterThan(0)
    }
  })
})

describe('shakes, snacks and tips follow it too', () => {
  it('a vegan gets a shake of plants only, at every age, and it can have protein', () => {
    for (const age of [13, 15, 17, 18, 40]) for (const s of SHAKES) { const p: P = { age, eats: 'vegan' }; for (const id of Object.keys(personalise(s.amounts, p).amounts)) expect(dietBlocks(INGREDIENTS[id].name, { eats: 'vegan' }), `${age} ${s.id} ${id}`).toEqual([]) }
    expect(recommend({ age: 30, eats: 'vegan' })).toEqual({ id: 'dairy-free', why: 'You eat vegan, so this one is made with soy milk and plants only.' })
    expect(recommend({ age: 30, eats: 'vegetarian', goal: 'lean', appetite: 'normal', budget: 'medium', level: 'advanced' }).id).toBe('lean')
  })
  it('snack ideas never run out', () => {
    for (const eats of ['fish', 'vegetarian', 'vegan'] as Eats[]) for (const kind of Object.keys(SNACKS) as (keyof typeof SNACKS)[]) { const l = snacksFor(kind, { age: 30, eats }); expect(l.length, `${eats} ${kind}`).toBeGreaterThan(1); for (const f of l) expect(dietBlocks(f.name, { eats })).toEqual([]) }
    expect(teenIdeas({ age: 15, eats: 'vegan' }).protein.length).toBe(8)
  })
  it('knows plants that sound like something else', () => {
    const v = (x: string) => dietBlocks(x, { eats: 'vegan' })
    for (const x of ['Peanut butter', 'Almond milk, unsweetened', 'Coconut milk', 'Eggplant', 'Butternut squash', 'Oyster mushrooms', 'Cream of wheat', 'Black bean burger', 'Honeydew melon', 'Soy yogurt', 'Hamburger bun']) expect(v(x), x).toEqual([])
    expect(v('Honey')).toEqual(['honey']); expect(v('Gummy candy')).toEqual(['meat']); expect(v('Chicken broth')).toEqual(['meat']); expect(v('Worcestershire sauce')).toEqual(['fish or shellfish']); expect(v('Some bar')).toEqual([])
    expect(dietBlocks('Protein cookie', { eats: 'vegetarian' }, ['en:fish'])).toEqual(['fish or shellfish'])
    expect(dietBlocks('Bacon', {})).toEqual([]); expect(dietBlocks('Salmon', { eats: 'fish' })).toEqual([])
    expect(dietText({ eats: 'vegan' })).toBe('meat, fish or shellfish, eggs, dairy and honey')
    expect(FOODS.filter((f) => suits(f, { age: 30, eats: 'vegan' })).length).toBeGreaterThan(200)
  })
  it('leaves tips out that name something they do not eat', () => {
    expect(safeLines(['Keep canned tuna, eggs or beans at home.', 'Keep canned beans, lentils or tofu at home.'], { eats: 'vegetarian' })).toEqual(['Keep canned beans, lentils or tofu at home.'])
  })
  it('is saved, and nonsense is dropped', () => {
    expect((sanitizeState({ profile: { eats: 'vegan' } }).profile as P).eats).toBe('vegan')
    expect((sanitizeState({ profile: { eats: 'paleo' } }).profile as P).eats).toBeUndefined()
  })
})
