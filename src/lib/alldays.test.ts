import { describe, expect, it } from 'vitest'
import { BIG_COLOR, MORE_DAYS, type MoreDay } from '../data/moredays'
import { cleanGroups, daysAt } from './alldays'
import { ymd } from './week'

const at = (d: string) => daysAt(d).map((x) => x.id)
describe('every holiday in the calendar', () => {
  it("the dates of Google's calendars for 2027", () => {
    // read from Google's holiday calendars on December 24, 2026
    const google: Record<string, string> = {
      '2027-01-18': 'mlk', '2027-02-14': 'valentine', '2027-02-15': 'presidents', '2027-03-14': 'clockon', '2027-03-28': 'easter', '2027-03-29': 'eastermonday', '2027-04-15': 'tax', '2027-05-05': 'cinco', '2027-06-14': 'flag',
      '2027-10-11': 'columbus', '2027-11-02': 'election', '2027-11-07': 'clockoff', '2027-11-26': 'blackfriday', '2027-12-31': 'nye',
      '2027-01-23': 'tubishvat', '2027-03-23': 'purim', '2027-04-22': 'passover', '2027-05-04': 'shoah', '2027-06-11': 'shavuot', '2027-10-02': 'roshhashanah', '2027-10-16': 'sukkot',
      '2027-02-08': 'ramadan', '2027-06-06': 'muharram', '2027-06-15': 'ashura', '2027-03-22': 'holi', '2028-10-17': 'diwali',
    }
    for (const [d, id] of Object.entries(google)) expect(at(d), `${id} on ${d}`).toContain(id)
    expect(at('2027-10-11')).toContain('yomkippur')
  })
  it('days that follow the moon, within a day of Google, which calls them tentative', () => {
    for (const [id, d] of [['eidfitr', '2027-03-10'], ['eidadha', '2027-05-17'], ['mawlid', '2027-08-15']] as const) {
      const [x] = MORE_DAYS[id].when(2027); expect(Math.abs(x.getTime() - new Date(`${d}T00:00`).getTime()), id).toBeLessThanOrEqual(25 * 3600_000)
    }
  })
  it('others by published dates', () => {
    for (const [id, d] of [['lunar', '2027-02-06'], ['lunar', '2026-02-17'], ['midautumn', '2026-09-25'], ['hanukkah', '2026-12-05'], ['hanukkah', '2027-12-25'], ['orthodox', '2026-04-12'], ['orthodox', '2027-05-02'], ['mardigras', '2027-02-09'], ['goodfriday', '2027-03-26'], ['advent', '2026-11-29'], ['advent', '2027-11-28'], ['advent', '2022-11-27'], ['office', '2027-04-21'], ['grandparents', '2027-09-12'], ['cyber', '2026-11-30']] as const)
      expect(at(d), `${id} on ${d}`).toContain(id)
  })
  it('Lunar New Year, from the published dates', () => {
    for (const d of ['2026-02-17', '2027-02-06', '2028-01-26', '2029-02-13', '2030-02-03', '2031-01-23', '2032-02-11', '2033-01-31', '2034-02-19', '2035-02-08']) expect(at(d), d).toContain('lunar')
  })
  it('each one comes every year, except where only a table knows, and always inside that year', () => {
    for (const [id, m] of Object.entries(MORE_DAYS) as [string, MoreDay][]) for (let y = 2026; y <= 2040; y++) {
      const list = m.when(y); for (const d of list) expect(d.getFullYear(), id).toBe(y)
      if (m.group !== 'muslim' && !['holi', 'diwali'].includes(id)) expect(list.length, `${id} ${y}`).toBe(1)
    }
    expect(ymd(MORE_DAYS.diwali.when(2035)[0])).toBe('2035-10-30')
  })
  it('white words can be read on every colour (AA)', () => {
    const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
    for (const c of [...Object.values(BIG_COLOR), ...Object.values(MORE_DAYS).map((m) => m.color)]) expect(1.05 / (lum(c) + 0.05), c).toBeGreaterThanOrEqual(4.5)
  })
  it('kinds they switched off are gone, the big ones stay first', () => {
    expect(daysAt('2027-10-11', ['jewish']).map((x) => x.id)).toEqual(['columbus'])
    expect(daysAt('2026-12-25')[0]).toMatchObject({ id: 'christmas', big: true })
    expect(cleanGroups(['fun', 'x'])).toEqual(['fun'])
  })
})
