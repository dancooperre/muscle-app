import { describe, expect, it } from 'vitest'
import { screenOf, screens, steps, visibleScreens } from './quiz'
import { isScreenAnswered, nextUnansweredScreen } from '../lib/answers'

describe('quiz screens', () => {
  it('every question is on exactly one screen, in the same order as before', () => {
    const flat = screens.flatMap((s) => s.members.map((m) => m.id))
    expect(new Set(flat).size).toBe(flat.length)
    const order = (a: string[]) => a.filter((id) => id !== 'remindOther' && id !== 'phoneOther')
    expect(order(flat)).toEqual(order(steps.map((s) => s.id))) // only the follow-up questions moved, to after the screen that asks for them
    expect(flat.sort()).toEqual(steps.map((s) => s.id).sort())
  })
  it('a typical person answers far fewer screens than questions', () => {
    const p = { activeNow: false, equipment: ['barbell', 'dumbbells'] as never }
    const qs = steps.filter((s) => !s.when || s.when(p)).length
    const sc = visibleScreens(p).length
    expect(sc).toBeLessThanOrEqual(12)
    expect(sc).toBeLessThan(qs * 0.6)
  })
  it('groups the related questions', () => {
    expect(screenOf('age')?.members.map((m) => m.id)).toEqual(['sex', 'age', 'height', 'weight'])
    expect(screenOf('units')?.id).toBe('start')
    expect(screenOf('diet')?.members.map((m) => m.id)).toEqual(['appetite', 'meals', 'budget', 'diet', 'dislikes'])
    expect(screenOf('calendar')?.members.map((m) => m.id)).toEqual(['phone', 'calendar'])
    expect(screenOf('remindCount')?.members.map((m) => m.id)).toEqual(['remindMethods', 'remindCount'])
  })
  it('keeps follow-up questions on their own screens and only when needed', () => {
    const ids = (p: object) => visibleScreens(p).map((s) => s.id)
    expect(ids({ activeNow: false })).not.toContain('activities')
    expect(ids({ activeNow: true, activities: ['running'] })).toEqual(expect.arrayContaining(['activities', 'activeDays', 'activeWhich', 'activeMins', 'liftOnTop']))
    expect(ids({ phone: 'other' })).toContain('phoneOther')
    expect(ids({ calendar: 'other' })).toContain('calendarOther')
    expect(ids({ remindMethods: ['other'] })).toContain('remindOther')
    expect(ids({ equipment: ['kettlebells'] })).toContain('kettlebells')
  })
  it('knows when a screen is finished and where to go next when an edit opens new questions', () => {
    const p = { sex: 'male', age: 30, heightCm: 180, weightKg: 80 } as never
    const body = screenOf('age')!
    expect(isScreenAnswered(body, p, true)).toBe(true)
    expect(isScreenAnswered(body, { sex: 'male' } as never, true)).toBe(false)
    const list = visibleScreens({ activeNow: true })
    const at = list.findIndex((s) => s.id === 'week')
    expect(list[nextUnansweredScreen(list, at, { ...(p as object), activeNow: true } as never, true)].id).toBe('activities')
  })
})
