import { describe, expect, it } from 'vitest'
import { activityNames, fitNotes, setsByRegion, weeklySchedule } from './plan'

describe('setsByRegion', () => {
  it('upper focus: 4 sets upper, 3 lower on a full body day', () => expect(setsByRegion('Full body', 'upper')).toEqual({ upper: 4, lower: 3 }))
  it('lower focus: 4 sets on legs, nothing for upper', () => expect(setsByRegion('Legs', 'lower')).toEqual({ lower: 4 }))
  it('focus on the other region changes nothing', () => expect(setsByRegion('Push', 'lower')).toEqual({ upper: 3 }))
  it('both equally is always 3', () => expect(setsByRegion('Full body', 'both')).toEqual({ upper: 3, lower: 3 }))
  it('defaults to both', () => expect(setsByRegion('Upper')).toEqual({ upper: 3 }))
})

describe('weeklySchedule with focus and other activity', () => {
  it('adds sets to the focus area', () => {
    const { week } = weeklySchedule('beginner', 4, { focus: 'upper' })
    const up = week.find((d) => d.focus === 'Upper')!
    const low = week.find((d) => d.focus === 'Lower')!
    expect(up.sets.upper).toBe(4)
    expect(low.sets.lower).toBe(3)
  })
})

describe('fitNotes', () => {
  it('names activities, using the typed one for other', () => expect(activityNames(['running', 'other'], 'climbing')).toBe('running and climbing'))

  it('sport never changes the schedule, and points to the button', () => expect(fitNotes({ activeNow: true, activities: ['running'] })[0]).toMatch(/does not change your workout days.*spent today/))
  it('no notes when not active', () => expect(fitNotes({ activeNow: false, activities: ['running'] })).toEqual([]))
  it('only lifting: log it so it can count', () => expect(fitNotes({ activeNow: true, activities: ['lifting'] })[0]).toMatch(/log it/))
})
