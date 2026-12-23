import { afterEach, describe, expect, it } from 'vitest'
import { INGREDIENTS, registerOwnIngredients } from '../data/shakes'
import { EMPTY_FOOD, cleanFood, dropOwn, saveOwn } from './food'
import { fromFood, fromLabel, howItHelps, judge, withUsual } from './ownfood'
import { canHave, totals } from './shakes'

const adult = { age: 30, goal: 'hard' as const }, teen = { age: 16, goal: 'lean' as const }
const first = (t: string, p: Parameters<typeof judge>[1] = adult) => { const v = judge(t, p); if (v?.kind !== 'found') throw new Error(`${t}: ${JSON.stringify(v)}`); return fromFood(v.foods[0]) }
afterEach(() => registerOwnIngredients([]))

describe('"Other" in the shake builder', () => {
  it('knows our own ingredients by another name', () => {
    for (const [t, id] of [['bananas', 'banana'], ['Peanut Butter', 'peanut-butter'], ['strawberries', 'berries'], ['creatine', 'creatine'], ['oatmeal', 'oats']]) expect(judge(t, adult)).toMatchObject({ kind: 'have', ing: { id } })
  })
  it('finds common foods and says how they help', () => {
    for (const t of ['chia seeds', 'beets', 'avocado', 'cottage cheese', 'flax']) expect(howItHelps(first(t), 'hard').good, t).toBe(true)
    expect(howItHelps(first('avocado'), 'cut')).toBeDefined()
    expect(howItHelps(first('jam'), 'hard').good).toBe(false)
  })
  it('never adds what is unsafe, and keeps 18+ things from teens', () => {
    for (const t of ['SARMs', 'raw egg', '2 eggs', 'steroids']) expect(judge(t, adult)?.kind, t).toBe('no')
    for (const t of ['creatine', 'pre-workout', 'Pre workout powder', 'coffee', 'espresso shot', 'BCAA', 'energy drink', 'vodka', 'collagen', 'matcha']) expect(judge(t, teen)?.kind, t).toBe('no')
    expect(judge('rum', { age: 20 })?.kind).toBe('no')
    expect(judge('whey', teen)).toMatchObject({ kind: 'have', ing: { id: 'whey' } })
    expect(judge('whey', { ...teen, age: 13 })).toMatchObject({ kind: 'no', why: expect.stringContaining('ask a parent') })
    expect(judge('whey', { ...teen, age: 13, teenPowder: true })).toMatchObject({ kind: 'have' })
    expect(judge('mass gainer', teen)).toMatchObject({ kind: 'have', ing: { id: 'whey' } })
    expect(judge('coffee', adult)?.kind).toBe('found')
    expect(judge('pasteurized egg whites', adult)?.kind).not.toBe('no')
    expect(judge('eggnog', adult)?.kind).not.toBe('have')
  })
  it('keeps things we do not know, without guessing numbers', () => {
    expect(judge('zorbalax', adult)).toMatchObject({ kind: 'new', name: 'Zorbalax' })
    expect(fromLabel('Zorbalax')).toMatchObject({ kcal: 0, uncounted: true })
    expect(fromLabel('Zorbalax', { kcal: 90, protein: 4 })).not.toHaveProperty('uncounted')
    expect(canHave(fromLabel('goat milk'), { dairyFree: true })).toBe(false)
    expect(canHave(fromLabel('cashew milk'), { dairyFree: true })).toBe(true)
  })
  it('counts it, saves it, and brings it back after closing the app', () => {
    const x = first('chia seeds'), f = saveOwn({ ...EMPTY_FOOD, shake: { from: 'hard', amounts: { 'whole-milk': 250, [x.id]: 20 } } }, x)
    registerOwnIngredients([])
    const back = cleanFood(JSON.parse(JSON.stringify(f)))
    expect(back.mine).toEqual([x])
    expect(back.shake!.amounts[x.id]).toBe(20)
    expect(totals(back.shake!.amounts).kcal).toBeCloseTo(250 * 0.63 + 20 * x.kcal)
    const gone = dropOwn(back, x.id)
    expect(gone.shake!.amounts).toEqual({ 'whole-milk': 250 })
    expect(gone.mine).toEqual([])
  })
  it('goes into every shake we suggest once they ask for that', () => {
    const x = { ...first('chia seeds'), usual: true }
    registerOwnIngredients([x])
    expect(withUsual({ banana: 1 }, [x], adult)[x.id]).toBe(x.start)
    expect(withUsual({ banana: 1 }, [x], { ...adult, dislikes: 'chia' })).toEqual({ banana: 1 })
    expect(INGREDIENTS[x.id]).toBeDefined()
  })
})
