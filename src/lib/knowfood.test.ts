import { describe, expect, it } from 'vitest'
import { GUIDE } from '../data/foodguide'
import { FOODS, KNOWN_FOODS } from '../data/foods'
import { CALLED, KNOWN, MORE } from '../data/morefoods'
import { safeFor } from './allergens'
import { EMPTY_FOOD } from './food'
import { knowFood, sameName } from './knowfood'
import { countLike, goesWith, haveOf, isSeasoning, likeThis, makePlates, plateSafe, plateSteps, putHave, readHave, roleOf, seasonFor, sortStock, stockOf, typedName } from './makemeal'
import { matchFood, readLine } from './recipe'

const adult = { age: 30, goal: 'lean' as const }
const called = (t: string) => { const f = readHave(t).found[0].food; return f.unknown ? 'not known' : f.as ?? f.name }
/** What people type, and what it is counted like. Nothing may turn into a plainer food. */
const REGULAR: Record<string, string> = {
  chicken: 'Chicken breast', 'boneless skinless chicken thighs': 'Chicken thigh, no skin', 'ground beef': 'Ground beef, 90% lean', steak: 'Steak, sirloin', bacon: 'Bacon', eggs: 'Egg', 'jasmine rice': 'White rice', spaghetti: 'Pasta', bread: 'Whole-wheat bread', tortillas: 'Flour tortilla', potatoes: 'Potato, baked', 'frozen broccoli': 'Broccoli',
  onion: 'Onion', 'minced garlic': 'Garlic', tomatoes: 'Tomato', lettuce: 'Lettuce, romaine', carrots: 'Carrots', apples: 'Apple', bananas: 'Banana', milk: 'Whole milk', butter: 'Butter', cheese: 'Cheddar cheese', 'shredded mozzarella': 'Mozzarella', 'greek yogurt': 'Greek yogurt, plain nonfat', 'peanut butter': 'Peanut butter', ketchup: 'Ketchup', mustard: 'Mustard',
  mayo: 'Mayonnaise', 'bbq sauce': 'Barbecue sauce', 'soy sauce': 'Soy sauce', 'hot sauce': 'Hot sauce', ranch: 'Ranch dressing', salsa: 'Salsa', marinara: 'Pasta sauce', 'olive oil': 'Olive oil', salt: 'Salt', 'black beans': 'Black beans', 'canned tuna': 'Tuna, canned in water', shrimp: 'Shrimp', 'salmon fillets': 'Salmon', honey: 'Honey', 'maple syrup': 'Maple syrup',
}
const UNIQUE: Record<string, string> = {
  'yum yum sauce': 'Yum yum sauce', 'Yum-Yum Sauce': 'Yum yum sauce', 'korean bbq sauce': 'Korean barbecue sauce', gochujang: 'Gochujang', ssamjang: 'Ssamjang', sriracha: 'Sriracha', 'hoisin sauce': 'Hoisin sauce', 'oyster sauce': 'Oyster sauce', 'fish sauce': 'Fish sauce', 'ponzu sauce': 'Ponzu sauce', 'eel sauce': 'Eel sauce', 'sweet chili sauce': 'Sweet chili sauce', 'spicy mayo': 'Spicy mayo',
  chimichurri: 'Chimichurri', tzatziki: 'Tzatziki', 'tahini sauce': 'Tahini sauce', 'buffalo sauce': 'Buffalo sauce', 'alfredo sauce': 'Alfredo sauce', 'peanut sauce': 'Peanut sauce', 'tartar sauce': 'Tartar sauce', 'worcestershire sauce': 'Worcestershire sauce', 'honey mustard': 'Honey mustard', 'hot honey': 'Hot honey', 'miso paste': 'Miso paste', harissa: 'Harissa', 'garlic powder': 'Garlic powder', 'smoked paprika': 'Smoked paprika',
  cumin: 'Cumin', 'lemongrass': 'Lemongrass', 'bok choy': 'Bok choy', kimchi: 'Kimchi', 'shiitake mushrooms': 'Shiitake mushrooms', jackfruit: 'Jackfruit', 'pork belly': 'Pork belly, raw', chorizo: 'Chorizo', 'italian sausage': 'Italian sausage', halloumi: 'Halloumi', paneer: 'Paneer', 'gouda cheese': 'Gouda', 'goat cheese': 'Goat cheese', 'soba noodles': 'Soba noodles', 'udon noodles': 'Udon noodles', 'sesame oil': 'Sesame oil', ghee: 'Ghee', calamari: 'Squid, raw', 'mahi mahi': 'Mahi mahi', 'coconut milk': 'Coconut milk, canned', 'cream cheese': 'Cream cheese', 'red wine vinegar': 'Red wine vinegar', 'red curry paste': 'Red curry paste', 'dragon fruit': 'Dragon fruit', habanero: 'Habanero', poblanos: 'Poblano pepper', oxtail: 'Oxtail', bulgogi: 'Bulgogi', 'coconut aminos': 'Coconut aminos', 'chipotle in adobo': 'Chipotle in adobo', 'pepper jack cheese': 'Pepper jack', farro: 'Farro', 'cauliflower rice': 'Cauliflower rice', 'japanese bbq sauce': 'Japanese barbecue sauce', 'kalamata olives': 'Kalamata olives',
}

describe('every ingredient keeps its name', () => {
  it('knows the regular ones and the unusual ones', () => {
    for (const [t, want] of Object.entries({ ...REGULAR, ...UNIQUE })) expect(called(t), t).toBe(want)
  })
  it('shows a long list just as it was typed', () => {
    const all = [...Object.keys(REGULAR), ...Object.keys(UNIQUE)]
    for (let i = 0; i < all.length; i += 20) {
      const typed = all.slice(i, i + 20), { found } = readHave(typed.join(', '))
      const shown = stockOf(found.reduce((f, s) => putHave(f, haveOf(s)), EMPTY_FOOD)).map((s) => s.food)
      typed.forEach((t) => expect(shown.some((f) => f.name.toLowerCase() === t.toLowerCase() || (!f.as && sameName(t, f))), t).toBe(true))
    }
  })
  it('never makes a plainer food of one it does not know', () => {
    for (const t of ['zorbo sauce', 'moon glaze', 'black garlic sauce', 'mystery mayo', 'cauliflower pizza crust', 'zucchini lasagna', 'beyond steak', 'blorp dressing', 'pumpkin curry', 'bacon jam']) {
      const { food } = readHave(t).found[0]
      expect(food.unknown, `${t} became ${food.as ?? food.name}`).toBe(true); expect(food.name.toLowerCase()).toBe(t)
      expect(sortStock([{ food }], adult).out[0].why).toMatch(/do not know/)
      expect(likeThis(t)?.name ?? '', t).not.toMatch(/sauce|dressing$/i)
    }
    expect(matchFood('zorbo sauce')).toBeUndefined(); expect(matchFood('gochujang')).toBeUndefined() // known, without numbers
    expect(readLine('2 tbsp yum yum sauce').food?.name).toBe('Yum yum sauce')
  })
  it('asks which one when only the kind is named', () => {
    for (const t of ['sauce', 'dressing', 'seasoning', 'oil mix']) expect(readHave(t), t).toMatchObject({ found: [], which: [expect.any(String)] })
  })
  it('splits a list, and leaves out how much', () => {
    const f = readHave('2 cups of jasmine rice, a bag of frozen peas, mac and cheese, salt and pepper, 12 oz yum yum sauce\n3 eggs').found
    expect(f.map((x) => x.food.name)).toEqual(['Jasmine rice', 'Frozen peas', 'Mac and cheese', 'Salt', 'Pepper', 'Yum yum sauce', 'Egg'])
    expect(f[1].grams).toBeUndefined(); expect(f[5].grams).toBe(340); expect(f[6].grams).toBe(150)
  })
  it('keeps the name when they say what it is like', () => {
    const s = readHave('walnut mayo').found[0], f = countLike(putHave(EMPTY_FOOD, haveOf(s)), s.food, FOODS.find((x) => x.name === 'Mayonnaise')!)
    expect(stockOf(f)[0].food).toMatchObject({ name: 'Walnut mayo', as: 'Mayonnaise' })
    expect(stockOf(putHave(f, { id: s.food.id, grams: 50 }))[0]).toMatchObject({ grams: 50, food: { name: 'Walnut mayo', as: 'Mayonnaise' } })
  })
})

describe('what every food is', () => {
  it('has a line for what it is, its taste and what it is good for', () => {
    for (const f of [...FOODS, ...KNOWN_FOODS]) { const g = GUIDE[f.name]; expect(g?.length, f.name).toBe(3); for (const x of g) { expect(x.length, f.name).toBeGreaterThan(2); expect(x, f.name).not.toMatch(/—|;/) } }
  })
  it('finds every food and every other name again', () => {
    const all = new Map([...FOODS, ...KNOWN_FOODS].map((f) => [f.name, f]))
    for (const n of all.keys()) expect(knowFood(n)?.name, n).toBe(n)
    for (const [n, a] of Object.entries(CALLED)) { expect(all.has(n), n).toBe(true); for (const x of a.split(';')) { expect(knowFood(x)?.name, x).toBe(n); expect(typedName(x).toLowerCase(), x).toBe(x) } }
  })
  it('pairs every sauce on a plate with something', () => {
    const plates = FOODS.filter((f) => ['protein', 'starch', 'bread', 'veg'].includes(roleOf(f) ?? ''))
    for (const f of [...FOODS, ...KNOWN_FOODS].filter((x) => roleOf(x) === 'flavor' || (x.cat === 'sauce' && x.name !== 'Spices and dried herbs' && isSeasoning(x)))) expect(goesWith(f, plates), f.name).toBeGreaterThan(0)
  })
})

describe('allergies and ways of eating', () => {
  const ok = (n: string, p: object) => { const f = [...FOODS, ...KNOWN_FOODS].find((x) => x.name === n)!; return safeFor(f.name, p, f.has) }
  it('hold for the new foods too', () => {
    const names = (cat: string) => MORE.filter((r) => r[2] === cat).map((r) => r[1]).concat(KNOWN.filter((r) => r[2] === cat).map((r) => r[1]))
    for (const n of names('fish')) { expect(ok(n, { eats: 'vegetarian' }), n).toBe(false); expect(ok(n, { allergies: ['fish', 'shellfish', 'mollusk'] }), n).toBe(false) }
    for (const n of names('protein')) expect(ok(n, { eats: 'vegan' }), n).toBe(false)
    for (const n of names('protein').filter((x) => !/egg/i.test(x))) expect(ok(n, { eats: 'fish' }), n).toBe(false)
    for (const n of names('dairy').filter((x) => !/coconut|oat milk/i.test(x))) { expect(ok(n, { allergies: ['milk'] }), n).toBe(false); expect(ok(n, { eats: 'vegan' }), n).toBe(false) }
    for (const n of ['Yum yum sauce', 'Spicy mayo', 'Garlic aioli']) expect(ok(n, { allergies: ['egg'] }), n).toBe(false)
    for (const n of ['Hoisin sauce', 'Korean barbecue sauce', 'Gochujang']) expect(ok(n, { allergies: ['soy'] }), n).toBe(false)
  })
  it('look at their name and at what it is counted like', () => {
    const stock = readHave('kewpie mayo, chicken, rice, peas').found, p = { ...adult, allergies: ['egg' as const] }
    expect(sortStock(stock, p).out.map((x) => x.food.name)).toEqual(['Kewpie mayo'])
    for (const x of makePlates(stock, { kcal: 700, protein: 45, slot: 'dinner' }, p)) expect(plateSafe(x, p)).toBe(true)
  })
})

describe('sauces and spices in a meal', () => {
  it('uses the sauce that fits, under the name they typed', () => {
    const { use, season } = sortStock(readHave('shrimp, rice, broccoli, yum yum sauce, garlic powder, pumpkin pie spice, chocolate syrup').found, adult)
    const [x] = makePlates(use, { kcal: 700, protein: 40, slot: 'dinner' }, adult)
    expect(x.lines.map((l) => l.food.name)).toContain('Yum yum sauce')
    expect(x.lines.some((l) => /chocolate/i.test(l.food.name))).toBe(false)
    const spice = seasonFor(season, x.lines)
    expect(spice.map((f) => f.name)).toEqual(['Garlic powder'])
    expect(plateSteps(x, spice).join(' ')).toMatch(/Season with garlic powder.*Add the yum yum sauce/)
  })
})
