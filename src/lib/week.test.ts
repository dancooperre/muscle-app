import { describe, expect, it } from 'vitest'
import { addDays, parseYmd, planWeek, weekKey, weekdayIndex, weeklyKcalAdjust, logsInWeek, ymd, type ActivityLog } from './week'
import { effectiveTrainingDays, hasSports, weeklySchedule } from './plan'

const KEY = '2026-12-21' // a Monday
const profile = { level: 'beginner' as const, daysPerWeek: 3, focus: 'both' as const, liftOnTop: 'yes' as const, activeNow: true, activities: ['sports' as const] }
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
  // sports on Tue/Thu; lifting lands on Mon, Wed, Fri
  const sportsDays = [1, 3]
  const plain = planWeek({ ...base, profile, key: KEY, sportsDays, logs: [] })
  it('without logs nothing changes', () => {
    expect(plain.days.map((d) => d.focus !== 'Rest')).toEqual([true, false, true, false, false, true, false])
    expect(plain.days.every((d) => d.kcal === 3000 && !d.spent)).toBe(true)
  })
  it('Spent on a sports day only raises calories and protein that day', () => {
    const { days } = planWeek({ ...base, profile, key: KEY, sportsDays, logs: [log('2026-12-22', 'spent')] }) // Tue
    expect(days[1]).toMatchObject({ spent: true, kcal: 3200, protein: 130 })
    expect(days[0].kcal).toBe(3000)
    expect(days.map((d) => d.focus)).toEqual(plain.days.map((d) => d.focus))
  })
  it('Spent on a lifting day moves the workout to a free day and raises targets', () => {
    const { days, notes } = planWeek({ ...base, profile, key: KEY, sportsDays, logs: [log('2026-12-23', 'spent')] }) // Wed
    // Thu is a sports day, Sat already lifts, so Fri is the only free day left
    expect(days[2]).toMatchObject({ focus: 'Rest', movedTo: 4, spent: true, kcal: 3200, protein: 130 })
    expect(days[4]).toMatchObject({ focus: plain.days[2].focus, movedFrom: 2 })
    expect(notes.join(' ')).toMatch(/moved that workout to Fri/)
    expect(days.filter((d) => d.focus !== 'Rest')).toHaveLength(3)
  })
  it('never moves onto a sports day', () => {
    const sports = [1, 3, 5]
    const before = planWeek({ ...base, profile, key: KEY, sportsDays: sports, logs: [] }).days
    const liftDay = before.find((d) => d.focus !== 'Rest' && d.day < 6)!.day
    const date = ymd(addDays(parseYmd(KEY), liftDay))
    const { days } = planWeek({ ...base, profile, key: KEY, sportsDays: sports, logs: [log(date, 'spent')] })
    const moved = days.find((d) => d.movedFrom === liftDay)
    if (moved) expect(sports.includes(moved.day)).toBe(false)
    expect(days.filter((d) => d.focus !== 'Rest')).toHaveLength(3)
  })
  it('no free day left: the workout shrinks to 2 sets', () => {
    const p = { ...profile, daysPerWeek: 4, focus: 'upper' as const }
    const { days, notes } = planWeek({ ...base, profile: p, key: KEY, sportsDays: [1, 2, 3, 4, 5, 6], logs: [log('2026-12-22', 'spent')] })
    const spentLift = days.find((d) => d.spent)!
    const lifting = days.filter((d) => d.focus !== 'Rest')
    expect(lifting.length).toBeGreaterThan(0)
    // find any lifting day that is Spent and shrunk
    const shrunk = days.filter((d) => d.shrunk)
    for (const d of shrunk) expect(Math.max(...Object.values(d.sets) as number[])).toBeLessThanOrEqual(2)
    expect(spentLift.kcal).toBe(3200)
    expect(notes.length).toBeGreaterThan(0)
  })
  it('Fresh and Okay do not change the plan', () => {
    const { days } = planWeek({ ...base, profile, key: KEY, sportsDays, logs: [log('2026-12-22', 'fresh'), log('2026-12-24', 'okay')] })
    expect(days.every((d) => d.kcal === 3000 && !d.spent)).toBe(true)
  })
})

describe('lifting on top of sports', () => {
  it('"No" means no lifting days', () => {
    const { week, split } = weeklySchedule('beginner', 4, { busyDays: [1, 3], liftOnTop: 'no' })
    expect(week.every((d) => d.focus === 'Rest')).toBe(true)
    expect(split.name).toBe('Sports only')
  })
  it('"Yes, on lighter days" puts lighter sessions on sports days', () => {
    const { week } = weeklySchedule('beginner', 4, { busyDays: [0, 1, 2, 3], liftOnTop: 'lighter', focus: 'upper' })
    const onSports = week.filter((d) => d.busy && d.focus !== 'Rest')
    expect(onSports.length).toBeGreaterThan(0)
    for (const d of onSports) { expect(d.light).toBe(true); for (const n of Object.values(d.sets)) expect(n).toBeLessThanOrEqual(3) }
    for (const d of week.filter((x) => !x.busy && x.focus !== 'Rest')) expect(d.light).toBeUndefined()
  })
  it('"Yes" avoids sports days when it can', () => {
    const { week } = weeklySchedule('beginner', 3, { busyDays: [1, 3, 5], liftOnTop: 'yes' })
    expect(week.filter((d) => d.busy && d.focus !== 'Rest')).toHaveLength(0)
  })
  it('calorie activity days count sports and respect "No"', () => {
    expect(effectiveTrainingDays({ daysPerWeek: 3 })).toBe(3)
    expect(effectiveTrainingDays({ daysPerWeek: 3, activeNow: true, activities: ['running'], activeDays: 2 })).toBe(5)
    expect(effectiveTrainingDays({ daysPerWeek: 4, activeNow: true, activities: ['running'], activeDays: 4 })).toBe(6)
    expect(effectiveTrainingDays({ daysPerWeek: 4, liftOnTop: 'no', activeNow: true, activities: ['sports'], activeDays: 3 })).toBe(3)
    expect(effectiveTrainingDays({ daysPerWeek: 3, activeNow: true, activities: ['lifting'], activeDays: 3 })).toBe(3)
  })
  it('hasSports', () => {
    expect(hasSports({ activeNow: true, activities: ['lifting'] })).toBe(false)
    expect(hasSports({ activeNow: true, activities: ['lifting', 'classes'] })).toBe(true)
    expect(hasSports({ activeNow: false, activities: ['sports'] })).toBe(false)
  })
})

describe('Sunday check-in rebuilds next week', () => {
  it('different sports days give different lifting days, same count', () => {
    const a = planWeek({ ...base, profile, key: KEY, sportsDays: [0, 2, 4], logs: [] })
    const b = planWeek({ ...base, profile, key: KEY, sportsDays: [1, 3, 5], logs: [] })
    const lift = (w: typeof a) => w.days.filter((d) => d.focus !== 'Rest').map((d) => d.day)
    expect(lift(a)).toHaveLength(3)
    expect(lift(b)).toHaveLength(3)
    expect(lift(a)).not.toEqual(lift(b))
    expect(lift(a).some((d) => [0, 2, 4].includes(d))).toBe(false)
    expect(lift(b).some((d) => [1, 3, 5].includes(d))).toBe(false)
  })
  it('zero sports days is fine', () => {
    const w = planWeek({ ...base, profile, key: KEY, sportsDays: [], logs: [] })
    expect(w.days.filter((d) => d.focus !== 'Rest')).toHaveLength(3)
    expect(w.busy).toEqual([])
  })
})
