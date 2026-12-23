import { describe, expect, it } from 'vitest'
import { badReason, cleanChecks, isBadDay } from './daycheck'
import { buildSchedule, kindsFor } from './reminders'
import { bedtimeFor, dayAdvice, hhmm, hoursBetween, hoursText, lastTimes, needFor, nightOf, pepFor, realTimes, sleepWeek, tipFor, withTimes } from './sleep'

describe('hours of sleep', () => {
  it('knows what each age needs', () => {
    expect(needFor(12)).toEqual({ min: 9, max: 12 })
    expect(needFor(15)).toEqual({ min: 8, max: 10 })
    expect(needFor(30)).toEqual({ min: 7 })
    expect(needFor(70)).toEqual({ min: 7, max: 8 })
  })
  it('judges a night by age, and only a clearly short one makes the day lighter', () => {
    expect([8, 6, 5.5, 4].map((h) => nightOf(h, 30))).toEqual(['good', 'okay', 'short', 'tiny'])
    expect(nightOf(6.5, 15)).toBe('short')
    expect(isBadDay({ hours: 6 }, 30)).toBe(false)
    expect(isBadDay({ hours: 6 }, 15)).toBe(true)
    expect(isBadDay({ hours: 5, full: true }, 30)).toBe(false)
    expect(badReason({ hours: 5.5, sleep: 'bad' }, 30)).toBe('you slept 5½ hours')
  })
  it('writes hours the way people say them', () => expect([0, 0.5, 1, 7.5].map(hoursText)).toEqual(['0 hours', '½ hour', '1 hour', '7½ hours']))
  it('always has a kind word, and never talks about coffee to a teen', () => {
    for (let d = 1; d <= 28; d++) {
      const date = `2026-02-${String(d).padStart(2, '0')}`
      expect(tipFor(15, date)).not.toMatch(/coffee/i)
      for (const h of [2, 5, 6.5, 9]) expect(pepFor({ hours: h }, 30, date)).toBeTruthy()
    }
    expect(pepFor({}, 30, '2026-02-01')).toBeUndefined()
    expect(dayAdvice({ hours: 3 }, 30, true)).toMatch(/another day/)
    expect(dayAdvice({ hours: 8 }, 30, true)).toBeUndefined()
  })
  it('looks at the last 7 nights and leaves empty ones out', () => {
    const w = sleepWeek({ '2026-03-08': { hours: 6 }, '2026-03-07': { hours: 8 }, '2026-03-06': { hours: 7 }, '2026-02-20': { hours: 1 } }, '2026-03-08', 30)
    expect(w).toMatchObject({ count: 3, average: 7, enough: 2, often: false })
    expect(sleepWeek({}, '2026-03-08', 30).average).toBeUndefined()
  })
  it('works out a bedtime from when they wake up', () => {
    expect(hhmm(bedtimeFor('07:00', 30))).toBe('22:45')
    expect(hhmm(bedtimeFor('06:30', 15))).toBe('21:15')
    expect(hhmm(bedtimeFor('10:00', 30))).toBe('01:45')
  })
  it('drops impossible hours', () => expect(cleanChecks({ '2026-03-02': { hours: 7.5 }, '2026-03-03': { hours: 40 }, '2026-03-04': { hours: 7.3 } })).toEqual({ '2026-03-02': { hours: 7.5 }, '2026-03-03': {}, '2026-03-04': {} }))
  it('reminds at bedtime only when asked, also in the quiet hours', () => {
    expect(kindsFor('everything')).not.toContain('bed')
    const make = (sleep: string) => buildSchedule({ days: [{ date: '2026-03-03', focus: 'Rest', kcal: 1, protein: 1 }], slots: {}, times: { on: ['bed'], sleep }, count: 'everything', start: '18:00', meals: 3 })
    expect(new Date(make('23:00')[0].at)).toEqual(new Date(2026, 2, 3, 22, 30))
    expect(new Date(make('00:15')[0].at)).toEqual(new Date(2026, 2, 3, 23, 45))
  })
})

describe('the times they really kept', () => {
  const nights = (bed: string[], up: string) => Object.fromEntries(bed.map((b, k) => [`2026-03-0${k + 1}`, withTimes(undefined, { bed: b, up })]))
  it('works out the hours, also over midnight, and refuses what can not be right', () => {
    expect(hoursBetween('23:15', '07:00')).toBe(7.5); expect(hoursBetween('01:00', '08:15')).toBe(7); expect(hoursBetween('22:00', '22:00')).toBeUndefined(); expect(hoursBetween('07:00', '23:59')).toBeUndefined()
    expect(withTimes({ sore: 'some', hours: 4 }, { bed: '23:15' })).toMatchObject({ hours: 4, bed: '23:15' })
    expect(withTimes({ sore: 'some', bed: '23:15' }, { up: '07:00' })).toMatchObject({ hours: 7.5, sore: 'some' })
  })
  it('averages bedtimes around midnight', () => expect(realTimes(nights(['23:30', '00:30', '00:00'], '07:00'), '2026-03-04', '07:00', 30)).toMatchObject({ bed: 0, up: 420, goal: 1365, late: 75, nights: 3 }))
  it('gives a small step only when the nights are too short', () => {
    const late = realTimes(nights(['01:30', '01:30', '01:30'], '07:00'), '2026-03-04', '07:00', 30)!
    expect(late.tonight).toBe(60); expect(late.wake).toBeUndefined()
    const good = realTimes(nights(['23:00', '23:00', '23:00'], '07:00'), '2026-03-04', '06:00', 30)!
    expect(good.tonight).toBeUndefined(); expect(good.wake).toBe(420); expect(good.text).toMatch(/enough/)
    expect(realTimes(nights(['23:00', '23:00'], '07:00'), '2026-03-04', '07:00', 30)).toBeUndefined()
  })
  it('offers the last night again, and a backup keeps only real times', () => {
    expect(lastTimes(nights(['23:00', '23:30'], '07:00'), '2026-03-02')).toEqual({ bed: '23:00', up: '07:00' })
    expect(cleanChecks({ '2026-03-02': { hours: 7, bed: '23:00', up: '7 in the morning' } })).toEqual({ '2026-03-02': { hours: 7, bed: '23:00' } })
  })
})
