import { describe, expect, it } from 'vitest'
import type { Food } from '../data/foods'
import { byId } from './foods'
import { hasLiquor } from './ownfood'
import { labelAllergens, teenLook } from './teenscan'

const food = (name: string, x: Partial<Food> = {}): Food => ({ id: 'b1', name, cat: 'meal', portion: '1 serving', grams: 100, per: { kcal: 200, protein: 3, carbs: 30, fat: 5 }, ...x })
const teen = { age: 15 }

describe('scanning under 18', () => {
  it('says what a food is good for in words, with no numbers', () => {
    expect(teenLook(food('Greek yogurt', { cat: 'dairy', per: { kcal: 60, protein: 10, carbs: 4, fat: 0 } }), teen).good).toEqual(['protein'])
    expect(teenLook(food('Oats', { cat: 'grain', grams: 50, per: { kcal: 380, protein: 13, carbs: 60, fat: 7, fiber: 10 } }), teen).good).toEqual(['protein', 'energy', 'fiber'])
    expect(teenLook(food('Cola', { cat: 'drink', grams: 330, per: { kcal: 42, protein: 0, carbs: 11, fat: 0, sugar: 11 } }), teen).good).toEqual([])
    for (const f of byId.values()) { const l = teenLook(f, teen); expect(`${l.stop ?? ''}${l.text}`.length).toBeGreaterThan(10); expect(l.text + l.good.join()).not.toMatch(/\d|calorie|kcal|score|\bbad\b|weight/i) }
  })
  it('stops what is not for their age, and nothing else', () => {
    for (const n of ['Creatine monohydrate', 'Whey protein with creatine', 'Mass gainer', 'Red Bull energy drink', 'Pale beer', 'C4 pre-workout', 'SARMs']) expect(teenLook(food(n), teen).stop, n).toBeTruthy()
    for (const n of ['Root beer', 'Red wine vinegar', 'Whole milk', 'Peanut butter', 'Decaf coffee', 'Beer-battered fish']) expect(teenLook(food(n), teen).stop, n).toBeUndefined()
    expect(teenLook(food('Something', { cat: 'alcohol' }), teen).stop).toBeTruthy()
    expect(hasLiquor('Red wine')).toBe(true)
  })
  it('allows whey from 14, and under 14 after a parent said OK', () => { const l = teenLook(food('Whey protein powder'), { age: 14 }); expect(l.stop).toBeUndefined(); expect(l.text).toContain('Two scoops'); expect(teenLook(food('Whey protein powder'), { age: 13 }).stop).toContain('parent'); expect(teenLook(food('Whey protein powder'), { age: 13, teenPowder: true }).stop).toBeUndefined() })
  it('puts their own allergy first, and never offers that food', () => { const l = teenLook(food('Snack bar', { has: ['en:peanuts'] }), { age: 15, allergies: ['peanut'] }); expect(l.stop).toMatch(/peanuts/); expect(l.good).toEqual([]) })
  it('names the allergens on the label', () => { expect(labelAllergens({ has: ['en:milk', 'en:soybeans'] })).toEqual(expect.arrayContaining(['milk', 'soy'])); expect(labelAllergens({})).toEqual([]) })
})
