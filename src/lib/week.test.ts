import { describe, expect, it } from 'vitest'
import { addDays, parseYmd, planWeek, weekKey, weekdayIndex, weeklyKcalAdjust, logsInWeek, ymd, type ActivityLog } from './week'
import { effectiveTrainingDays, hasSports } from './plan'

const KEY = '2026-12-21' // a Monday
const profile = { level: 'beginner' as const, daysPerWeek: 3, focus: 'both' as const }
const log = (date: string, feel: ActivityLog['feel'], id = date): ActivityLog => ({ id, date, activity: 'football', feel })
const base = { baseKcal: 3000, baseProtein: 120 }

describe('dates', () => {
  it('weeks start on Monday', () => {
    expect(weekKey(parseYmd('2026-12-27'))).toBe('2026-12-21') // Sunday
    expect(weekKey(parseYmd('2026-12-21'))).toBe('2026-12-21')
    expect(weekdayIndex(parseYmd('2026-12-27'))).toBe(6)
    expect(ymd(addDays(parseYmd('2026-12-28'), -7))).toBe('2026-12-21')
  })
  it('logsInWeek only returns that week', () => {
    const logs = [log('2026-12-20', 'okay'), log('2026-12-21', 'okay'), log('2026-12-27', 'okay'), log('2026-12-28', 'okay')]
    expect(logsInWeek(logs, KEY).map((l) => l.date)).toEqual(['2026-12-21', '2026-12-27'])
  })
})

describe('weekly calories from logs', () => {
  it('2 Spent days -> +150', () => expect(weeklyKcalAdjust([log('a', 'spent', '1'), log('b', 'spent', '2')]).kcal).toBe(150))
  it('Hard days are not Spent days: no change', () => expect(weeklyKcalAdjust([log('a', 'hard', '1'), log('b', 'hard', '2'), log('c', 'spent', '3')]).kcal).toBe(0))
  it('1 Spent day -> no change', () => expect(weeklyKcalAdjust([log('a', 'spent'), log('b', 'fresh')]).kcal).toBe(0))
  it('no logs -> no change, with a reason', () => {
    const r = weeklyKcalAdjust([])
    expect(r.kcal).toBe(0)
    expect(r.why).toMatch(/No activity/)
  })
  it('the adjustment is applied to every day of the week', () => {
    const { days } = planWeek({ ...base, profile, key: KEY, logs: [], kcalAdjust: 150 })
    expect(days.every((d) => d.kcal === 3150)).toBe(true)
  })
})

describe('Spent day', () => {
  const plain = planWeek({ ...base, profile, key: KEY, logs: [] }) // Mon, Wed, Fri
  it('without logs nothing changes', () => {
    expect(plain.days.map((d) => d.focus !== 'Rest')).toEqual([true, false, true, false, true, false, false])
    expect(plain.days.every((d) => d.kcal === 3000 && !d.spent)).toBe(true)
  })
  it('Spent on a rest day only raises calories and protein that day', () => {
    const { days } = planWeek({ ...base, profile, key: KEY, logs: [log('2026-12-22', 'spent')] }) // Tue
    expect(days[1]).toMatchObject({ spent: true, kcal: 3200, protein: 130 })
    expect(days[0].kcal).toBe(3000)
    expect(days.map((d) => d.focus)).toEqual(plain.days.map((d) => d.focus))
  })
  it('Spent on a workout day moves the workout to a free day and raises targets', () => {
    const { days, notes } = planWeek({ ...base, profile, key: KEY, logs: [log('2026-12-25', 'spent')] }) // Fri
    expect(days[4]).toMatchObject({ focus: 'Rest', movedTo: 5, spent: true, kcal: 3200, protein: 130 })
    expect(days[5]).toMatchObject({ focus: plain.days[4].focus, movedFrom: 4 })
    expect(notes.join(' ')).toMatch(/moved that workout to Sat/)
  })
  it('never moves onto a day they are not available', () => {
    const { days } = planWeek({ ...base, profile: { ...profile, availableDays: [0, 2, 4, 6] }, key: KEY, logs: [log('2026-12-25', 'spent')] })
    expect(days[5].focus).toBe('Rest')
    expect(days[6].movedFrom).toBe(4)
  })
  it('no free day left: the workout shrinks to 2 sets', () => {
    const { days, notes } = planWeek({ ...base, profile: { ...profile, availableDays: [0, 2, 4] }, key: KEY, logs: [log('2026-12-25', 'spent')] })
    expect(days[4].shrunk).toBe(true)
    expect(Math.max(...Object.values(days[4].sets))).toBe(2)
    expect(notes.join(' ')).toMatch(/shrinks to 2 sets/)
  })
  it('a sport that was not Spent never changes the plan', () => {
    const { days } = planWeek({ ...base, profile, key: KEY, logs: [log('2026-12-21', 'fresh'), log('2026-12-22', 'okay'), log('2026-12-24', 'hard'), log('2026-12-25', 'hard')] })
    expect(days.every((d) => d.kcal === 3000 && !d.spent)).toBe(true)
    expect(days.map((d) => d.focus)).toEqual(plain.days.map((d) => d.focus))
  })
  it('a workout already done that day stays where it is', () => {
    const { days } = planWeek({ ...base, profile, key: KEY, logs: [log('2026-12-25', 'spent')], doneDates: ['2026-12-25'] })
    expect(days[4].focus).not.toBe('Rest')
  })
})

describe('sport outside the program', () => {
  it('calories follow the plan days only', () => {
    expect(effectiveTrainingDays({ daysPerWeek: 3 })).toBe(3)
    expect(effectiveTrainingDays({ daysPerWeek: 6, goal: 'cut' })).toBe(4)
  })
  it('hasSports', () => {
    expect(hasSports({ activeNow: true, activities: ['lifting'] })).toBe(false)
    expect(hasSports({ activeNow: true, activities: ['lifting', 'classes'] })).toBe(true)
    expect(hasSports({ activeNow: false, activities: ['sports'] })).toBe(false)
  })
})
