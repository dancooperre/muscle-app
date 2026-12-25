import { describe, expect, it } from 'vitest'
import { STORES } from '../data/stores'
import { listText } from './food'

describe('sending the shopping list', () => {
  const x = (name: string, amount?: number, unit?: 'g' | 'piece') => ({ id: name, name, ...(amount ? { amount, unit } : {}) })
  it('writes what to buy first, then what may be at home, with amounts and nothing about the person', () => {
    expect(listText([x('Large eggs', 5.2, 'piece'), x('Candles')], [x('Olive oil', 28.35, 'g')], 'imperial')).toBe('Shopping list\n- Large eggs, 6\n- Candles\n\nCheck if we have these at home\n- Olive oil, 1 oz')
    expect(listText([], [x('Salt')], 'metric')).toBe('Check if we have these at home\n- Salt')
  })
  it('opens stores with a plain link, with nothing about the list or the person in it', () => {
    for (const s of STORES) { const u = new URL(s.url); expect(u.protocol).toBe('https:'); expect(u.search + u.hash).toBe(''); expect(u.pathname).toBe('/') }
  })
})
