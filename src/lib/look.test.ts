import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ACCENTS, DANGER, ON_PLAN, PLAN_PARTS, SIZES, STYLES, TEXTS, styleColors, styleName, textOf, type StyleId, type TextId, cleanLook, isDefaultLook, movePart, planOrder, shownParts, type Look } from './look'

const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8')
const block = { dark: css.slice(0, css.indexOf("[data-theme='light']")), light: css.slice(css.indexOf("[data-theme='light']")) }
const token = (t: 'dark' | 'light', k: string) => block[t].match(new RegExp(`--color-${k}: (#[0-9a-f]{6})`))![1]
const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
/** the colour with 15% of the accent on top, as on a chosen button */
const tint = (accent: string, base: string) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(accent.slice(i, i + 2), 16) * 0.15 + parseInt(base.slice(i, i + 2), 16) * 0.85).toString(16).padStart(2, '0')).join('')

describe('accent colours', () => {
  it('every colour can be read on every background, in light and dark (AA)', () => {
    for (const [id, a] of Object.entries(ACCENTS)) for (const t of ['dark', 'light'] as const) {
      expect(ratio(a.ink[t], a.color[t]), `${id} ${t} ink`).toBeGreaterThanOrEqual(4.5)
      for (const on of ['bg', 'surface', 'surface2']) expect(ratio(a.color[t], token(t, on)), `${id} ${t} on ${on}`).toBeGreaterThanOrEqual(4.5)
      expect(ratio(a.color[t], tint(a.color[t], token(t, 'surface'))), `${id} ${t} chosen button`).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('the default is the colour in index.css', () => {
    for (const t of ['dark', 'light'] as const) { expect(ACCENTS.lime.color[t]).toBe(token(t, 'accent')); expect(ACCENTS.lime.ink[t]).toBe(token(t, 'accent-ink')) }
  })
})
describe('the colour of the whole app', () => {
  it('every text and every button colour can be read on every style, in light and dark (AA)', () => {
    for (const id of Object.keys(STYLES) as StyleId[]) for (const t of ['dark', 'light'] as const) {
      const base = STYLES[id].base[t], on = [base.bg, base.surface, base.surface2]
      for (const text of STYLES[id].texts as TextId[]) {
        const c = styleColors({ style: id, text }, t) ?? { text: token(t, 'text'), muted: token(t, 'muted') }
        for (const b of [...on, tint(ACCENTS[STYLES[id].accent].color[t], base.surface)]) for (const k of ['text', 'muted'] as const) expect(ratio(c[k], b), `${id} ${t} ${text} ${k} on ${b}`).toBeGreaterThanOrEqual(4.5)
      }
      for (const [a, x] of [...Object.entries(ACCENTS).map(([k, v]) => [k, v.color[t]]), ['danger', DANGER[t]]]) for (const b of on) expect(ratio(x, b), `${id} ${t} ${a} on ${b}`).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('black is the normal look from index.css, and a text colour that does not suit a style is not used', () => {
    expect(styleColors({}, 'dark')).toBeUndefined(); expect(styleColors({ style: 'black', text: 'plain' }, 'light')).toBeUndefined()
    for (const t of ['dark', 'light'] as const) { for (const k of ['bg', 'surface', 'surface2', 'line'] as const) expect(STYLES.black.base[t][k]).toBe(token(t, k)); expect(TEXTS.plain[t]).toBe(token(t, 'text')) }
    expect(textOf({ style: 'blue' })).toBe('ice'); expect(textOf({ style: 'blue', text: 'rose' })).toBe('ice'); expect(textOf({ style: 'blue', text: 'gold' })).toBe('gold')
  })
  it('the normal one is called Default, because it follows the holidays', () => { expect(styleName('black', 'dark')).toBe('Default'); expect(styleName('black', 'light')).toBe('Default') })
  it('is saved, and wrong values are dropped', () => {
    expect(cleanLook({ style: 'blue', text: 'sky', accent: 'blue' })).toEqual({ style: 'blue', text: 'sky', accent: 'blue' }); expect(cleanLook({ style: 'neon', text: 4 })).toEqual({})
    expect(isDefaultLook({ style: 'blue', accent: 'lime' })).toBe(false); expect(isDefaultLook({ style: 'black' })).toBe(true)
  })
})
describe('the parts of the Plan tab', () => {
  const all = Object.keys(PLAN_PARTS), on = [...ON_PLAN]
  it('starts with the tracker and shows everything', () => { expect(shownParts({})).toEqual(on); expect(all[0]).toBe('tracker') })
  it('moves a part past the next one on the page, and stops at the ends', () => {
    expect(movePart({}, 'today', -1).slice(0, 2)).toEqual(['today', 'tracker'])
    expect(movePart({}, 'tracker', -1)).toEqual(all)
    expect(movePart({ order: movePart({}, 'today', -1) }, 'today', 1)).toEqual(all)
    expect(shownParts({ order: movePart({}, 'week', -1) })).toEqual([...on.slice(0, 3), 'week', 'log'])
    expect(movePart({}, 'week', 1)).toEqual(all)
  })
  it('a part that is new in the app never goes missing', () => {
    expect(planOrder({ order: ['week', 'tracker'] })).toHaveLength(all.length)
    expect(new Set(planOrder({ order: ['week', 'tracker'] }))).toEqual(new Set(all))
  })
  it("never hides today's workout or the week", () => {
    expect(shownParts({ hidden: ['log', 'today', 'week'] } as Look)).toEqual(on.filter((x) => x !== 'log'))
  })
})
describe('saved looks', () => {
  it('keeps good choices and drops the rest', () => {
    expect(cleanLook({ accent: 'blue', font: 'round', size: 'large', order: ['week', 'week', 'x', 3], hidden: ['goal', 'week'] })).toEqual({ accent: 'blue', font: 'round', size: 'large', order: ['week'], hidden: ['goal'] })
    for (const bad of [null, 4, [], { accent: 'toString', font: 1, size: 'huge', order: 'week' }]) expect(cleanLook(bad)).toEqual({})
  })
  it('knows when nothing was changed', () => {
    expect(isDefaultLook({})).toBe(true); expect(isDefaultLook({ accent: 'lime', size: 'normal', order: planOrder({}) })).toBe(true)
    expect(isDefaultLook({ size: 'small' })).toBe(false); expect(isDefaultLook({ order: movePart({}, 'goal', 1) })).toBe(false)
  })
  it('the smallest size keeps small text at 11 px', () => expect(Math.min(...Object.values(SIZES).map((s) => s.zoom)) * 12).toBeGreaterThanOrEqual(11))
})
