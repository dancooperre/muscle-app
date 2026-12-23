import { describe, expect, it } from 'vitest'
import RULES from '../data/rules.json'
import SOURCES from '../../tools/watch/sources.json'
import { INGREDIENTS } from '../data/shakes'
import { cleanReport, isLate } from './checks'
import { isStopped } from './rules'
import { canHave } from './shakes'
// @ts-expect-error plain JavaScript that runs on GitHub, without types
import { bills, broken, clean, merge, note, page, recalls, rules } from '../../tools/watch/lib.mjs'

describe('the rules file', () => {
  it('can only be made stricter, and a typing mistake is stopped before it is live', () => {
    const { creatine, proteinPowder, caffeine, alcohol } = RULES.ages
    for (const [age, least] of [[creatine, 18], [proteinPowder, 14], [caffeine, 18], [alcohol, 21]]) { expect(Number.isInteger(age)).toBe(true); expect(age).toBeGreaterThanOrEqual(least); expect(age).toBeLessThanOrEqual(99) }
    expect(Array.isArray(RULES.stopped) && RULES.stopped.every((x) => typeof x === 'string' && (x as string).trim().length > 2)).toBe(true)
    expect(RULES.reviewed).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    for (const l of RULES.laws) { expect(l.url).toMatch(/^https:\/\//); expect(l.from).toMatch(/^\d{4}-\d{2}-\d{2}$/) }
  })
  it('keeps creatine from everyone who is too young', () => { expect(canHave(INGREDIENTS.creatine, { age: RULES.ages.creatine - 1 })).toBe(false); expect(canHave(INGREDIENTS.creatine, { age: RULES.ages.creatine })).toBe(!isStopped('Creatine')) })
  it('a stopped name matches whole words, one or many', () => {
    expect(isStopped('Hemp hearts, shelled', ['hemp heart'])).toBe(true); expect(isStopped('Peanut butter', ['nut'])).toBe(false); expect(isStopped('Creatine', ['creatine'])).toBe(true); expect(isStopped('Oats', [])).toBe(false)
  })
})

describe('the monthly check', () => {
  const about = /supplement|creatine/i
  const bill = (last_action: string) => ({ status: 'OK', searchresult: { summary: { count: 2 }, 0: { state: 'TX', bill_number: 'HB1', bill_id: 7, title: 'Sale of dietary supplements to minors', url: 'https://legiscan.com/TX/bill/HB1/2027', last_action, last_action_date: '2027-02-01' }, 1: { state: 'TX', bill_number: 'HB2', bill_id: 8, title: 'Road signs', url: 'https://legiscan.com/x' } } })
  it('tells about a bill when it is new, and once more when it is law', () => {
    const run = (old: object, action: string, day: string) => merge(old, [{ id: 'bills', name: 'Bills', items: bills(bill(action), about) }], day)
    const a = run({}, 'Referred to committee', '2027-02-07'); expect(a.fresh).toHaveLength(1)
    const b = run(a.state, 'Passed the House', '2027-03-07'); expect(b.fresh).toHaveLength(0)
    const c = run(b.state, 'Signed by Governor', '2027-04-04'); expect(c.fresh[0].what).toMatch(/may be law now/)
    expect(run(c.state, 'Signed by Governor', '2027-05-02').fresh).toHaveLength(0)
    expect(() => bills({ status: 'ERROR', alert: { message: 'Invalid key' } }, about)).toThrow('Invalid key')
  })
  it('leaves out bills that are only about restaurants', () => {
    const one = (title: string) => bills({ status: 'OK', searchresult: { 0: { state: 'NJ', bill_number: 'A1', bill_id: 9, title, url: 'https://legiscan.com/x' } } }, new RegExp(SOURCES.bills.about, 'i'), new RegExp(SOURCES.bills.not, 'i')).length
    expect([one('Prohibits sale of dietary supplements for muscle building to minors'), one('Major food allergens on the label'), one('Requires restaurants to notify consumers of major food allergens')]).toEqual([1, 1, 0])
  })
  it('keeps rules that are about us, and only serious recalls', () => {
    expect(rules({ count: 2, results: [{ title: 'Dietary Supplements; Labeling', document_number: '2027-1', type: 'Rule', publication_date: '2027-01-02', html_url: 'https://www.federalregister.gov/d/1' }, { title: 'Medical devices', html_url: 'https://x.gov' }] }, about)).toHaveLength(1)
    expect(rules({ count: 0 }, about)).toEqual([]); expect(() => rules({}, about)).toThrow()
    expect(recalls({ results: ['Class I', 'Class II', 'Class III'].map((classification, k) => ({ classification, recall_number: `F-${k}`, recalling_firm: 'Firm', product_description: 'Whey' })) })).toHaveLength(2); expect(recalls(null)).toEqual([])
    const one = (product_description: string) => recalls({ results: [{ classification: 'Class I', recall_number: 'F-1', recalling_firm: 'Firm', product_description }] }, 'peanut butter', /cookie|cake/).length
    expect([one('Creamy Peanut Butter, 16 oz'), one('Peanut butter cookie dough'), one('Pasta. Ingredients: wheat, peanut butter')]).toEqual([1, 0, 0])
  })
  it('a page is news only when the words we rely on change', () => {
    const p = { id: 'x', name: 'Page', url: 'https://x.gov', keep: 'eighteen' }, html = (age: string, menu: string) => `<nav>${menu}</nav><p>No sale to anyone under ${age} years.</p><p>Other words here.</p>`
    const a = page(p, html('eighteen', 'One'), undefined); expect(a.items).toEqual([])
    expect(page(p, html('eighteen', 'Two'), a.print).items).toEqual([])
    expect(page(p, '<p>No sale to anyone under eighteen years without a doctor.</p>', a.print).items).toHaveLength(1)
    expect(() => page(p, '<p>Access denied</p>', a.print)).toThrow()
  })
  it('a source that fails keeps its last good day, and is named when it stays broken', () => {
    const a = merge({}, [{ id: 'x', name: 'X', items: [] }], '2027-01-03').state, b = merge(a, [{ id: 'x', name: 'X', error: 'answer 500' }], '2027-02-07').state, c = merge(b, [{ id: 'x', name: 'X', error: 'answer 500' }], '2027-03-07').state
    expect(broken(b)).toEqual([]); expect(broken(c).map((s: { id: string }) => s.id)).toEqual(['x']); expect(c.sources[0].lastOk).toBe('2027-01-03')
    expect(note([], [], 'a/b')).toBe(''); expect(note([], broken(c), 'a/b')).toMatch(/answer 500/)
  })
  it('words from other sites can not mention people, add links or break the page', () => {
    expect(clean('<b>Hi</b> @someone [x](https://bad.com) `code`')).not.toMatch(/[@[\]()<>`]/)
    const r = cleanReport({ checked: '2027-01-03', found: [{ id: '1', title: 'Ok', date: '2027-01-03', url: 'javascript:alert(1)' }, { id: '2', title: 'Ok', date: '2027-01-03', url: 'https://a.gov' }] })!
    expect(r.found.map((x) => x.id)).toEqual(['2']); expect(isLate(r, '2027-02-07')).toBe(false); expect(isLate(r, '2027-03-07')).toBe(true); expect(cleanReport('x')).toBeUndefined()
  })
})
