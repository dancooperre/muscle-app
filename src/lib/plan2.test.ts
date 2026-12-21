import { describe, expect, it } from 'vitest'
import { activityNames, busyDaysFrom, fitNotes, placeTrainingDays, setsByRegion, weeklySchedule } from './plan'

describe('setsByRegion', () => {
  it('upper focus: 4 sets upper, 3 lower on a full body day', () => expect(setsByRegion('Full body', 'upper')).toEqual({ upper: 4, lower: 3 }))
  it('lower focus: 4 sets on legs, nothing for upper', () => expect(setsByRegion('Legs', 'lower')).toEqual({ lower: 4 }))
  it('focus on the other region changes nothing', () => expect(setsByRegion('Push', 'lower')).toEqual({ upper: 3 }))
  it('both equally is always 3', () => expect(setsByRegion('Full body', 'both')).toEqual({ upper: 3, lower: 3 }))
  it('defaults to both', () => expect(setsByRegion('Upper')).toEqual({ upper: 3 }))
})

describe('placeTrainingDays', () => {
  it('no other activity keeps the standard spread', () => expect(placeTrainingDays(3)).toEqual([0, 2, 4]))
  it('avoids days the user already does something else', () => {
    // runs Mon, Wed, Fri
    const days = placeTrainingDays(3, [0, 2, 4])
    expect(days.some((d) => [0, 2, 4].includes(d))).toBe(false)
    expect(days).toHaveLength(3)
  })
  it('avoids back to back lifting days when there is room', () => {
    const days = placeTrainingDays(3, [1])
    for (let i = 1; i < days.length; i++) expect(days[i] - days[i - 1]).toBeGreaterThan(1)
    expect(days).not.toContain(1)
  })
  it('still returns the right number of days when everything clashes', () => {
    expect(placeTrainingDays(6, [0, 1, 2, 3, 4, 5, 6])).toHaveLength(6)
  })
})

describe('weeklySchedule with focus and other activity', () => {
  it('adds sets to the focus area', () => {
    const { week } = weeklySchedule('beginner', 4, { focus: 'upper' })
    const up = week.find((d) => d.focus === 'Upper')!
    const low = week.find((d) => d.focus === 'Lower')!
    expect(up.sets.upper).toBe(4)
    expect(low.sets.lower).toBe(3)
  })
  it('keeps the requested number of lifting days and marks busy days', () => {
    const { week } = weeklySchedule('beginner', 3, { busyDays: [1, 3, 5] })
    expect(week.filter((d) => d.focus !== 'Rest')).toHaveLength(3)
    expect(week.filter((d) => d.busy).map((d) => d.day)).toEqual([1, 3, 5])
    expect(week.filter((d) => d.busy && d.focus !== 'Rest')).toHaveLength(0)
  })
})

describe('busyDaysFrom and fitNotes', () => {
  it('only lifting means no busy days', () => expect(busyDaysFrom({ activeNow: true, activities: ['lifting'], activeWhich: [0, 2] })).toEqual([]))
  it('not active means no busy days', () => expect(busyDaysFrom({ activeNow: false, activities: ['running'], activeWhich: [0] })).toEqual([]))
  it('running days are busy', () => expect(busyDaysFrom({ activeNow: true, activities: ['running'], activeWhich: [4, 1] })).toEqual([1, 4]))
  it('names activities, using the typed one for other', () => expect(activityNames(['running', 'other'], 'climbing')).toBe('running and climbing'))

  const make = (over: object) => {
    const base = { activeNow: true, activities: ['running' as const], activeDays: 3, activeMins: 40, daysPerWeek: 3, week: weeklySchedule('beginner', 3, { busyDays: [1, 3, 5] }).week }
    return fitNotes({ ...base, ...over })
  }
  it('says days are kept free', () => expect(make({ activeWhich: [1, 3, 5] })[0]).toMatch(/kept free of lifting/))
  it('asks for days when unknown', () => expect(make({})[0]).toMatch(/don't know which days/))
  it('warns when over 6 active days', () => expect(make({ activeDays: 5 }).join(' ')).toMatch(/8 active days/))
  it('no notes when not active', () => expect(make({ activeNow: false })).toEqual([]))
  it('lifting only replaces routine', () => expect(make({ activities: ['lifting'] })[0]).toMatch(/replaces your current routine/))
})
