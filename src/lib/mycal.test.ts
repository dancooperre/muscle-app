import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { calendarExtras } from './calextras'
import { EMPTY_FOOD } from './food'
import { atTime } from './freetime'
import { NotACalendar, busyOf, cleanFile, cleanMine, eventsOn, icsTexts, isOld, readIcs, type MyEvent } from './mycal'
import { EMPTY_PLANNER, cleanPlanner } from './planner'
import { pushBody } from './pushsync'
import { buildSchedule, nextDays } from './reminders'
import { bedsByEvening, nightsFor } from './sleepplan'

const NOW = new Date(2026, 11, 28, 12), MON = '2026-12-28'
const cal = (...events: string[][]) => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...events.flatMap((e) => ['BEGIN:VEVENT', ...e, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n')
const read = (text: string) => readIcs([text], NOW)

describe('a calendar file', () => {
  it('reads once, all day and with a time zone', async () => {
    const list = await read(cal(['UID:a', 'DTSTART:20261229T150000Z', 'DTEND:20261229T160000Z', 'SUMMARY:Dentist'], ['UID:b', 'DTSTART;VALUE=DATE:20261230', 'DTEND;VALUE=DATE:20261231', 'SUMMARY:Trip'], ['UID:c', 'DTSTART:20250101T100000Z', 'SUMMARY:Old']))
    expect(list.map((e) => e.t)).toEqual(['Dentist', 'Trip'])
    expect(list[0]).toEqual({ t: 'Dentist', s: Date.UTC(2026, 11, 29, 15), e: Date.UTC(2026, 11, 29, 16) }); expect(list[1].day).toBe(true)
  })
  it('knows a time zone that is written in the file', async () => {
    const tz = ['BEGIN:VTIMEZONE', 'TZID:My/Zone', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:-0600', 'TZOFFSETTO:-0600', 'END:STANDARD', 'END:VTIMEZONE'].join('\r\n')
    const [e] = await read(cal(['UID:z', 'DTSTART;TZID=My/Zone:20261229T090000', 'DTEND;TZID=My/Zone:20261229T100000', 'SUMMARY:Class']).replace('BEGIN:VEVENT', `${tz}\r\nBEGIN:VEVENT`))
    expect(e.s).toBe(Date.UTC(2026, 11, 29, 15))
  })
  it('writes repeating events out, with the days left out or moved', async () => {
    const list = await read(cal(['UID:w', 'DTSTART:20260105T170000Z', 'DTEND:20260105T180000Z', 'RRULE:FREQ=WEEKLY', 'EXDATE:20270104T170000Z', 'SUMMARY:Choir'], ['UID:w', 'RECURRENCE-ID:20270111T170000Z', 'DTSTART:20270112T190000Z', 'DTEND:20270112T200000Z', 'SUMMARY:Choir moved']))
    expect(list.some((e) => e.s === Date.UTC(2027, 0, 4, 17))).toBe(false)
    expect(list.filter((e) => e.t === 'Choir moved').map((e) => e.s)).toEqual([Date.UTC(2027, 0, 12, 19)]); expect(list.some((e) => e.s === Date.UTC(2027, 0, 11, 17))).toBe(false)
    expect(list.length).toBe(7)
  })
  it('leaves out cancelled ones and our own workouts, and knows free time', async () => {
    const list = await read(cal(['UID:a', 'DTSTART:20261229T150000Z', 'STATUS:CANCELLED', 'SUMMARY:Off'], ['UID:2026-12-29-workout@muscle-app', 'DTSTART:20261229T150000Z', 'SUMMARY:Upper'], ['UID:f', 'DTSTART:20261229T150000Z', 'DTEND:20261229T170000Z', 'TRANSP:TRANSPARENT', 'SUMMARY:Maybe']))
    expect(list.map((e) => [e.t, e.free])).toEqual([['Maybe', true]])
    expect(await read(cal(['UID:q', 'DTSTART:20261229T150000Z', 'SUMMARY:Upper']).replace('VERSION:2.0', 'VERSION:2.0\r\nX-WR-CALNAME:Muscle App'))).toEqual([])
  })
  it("opens Google's zip, and says when it is something else", async () => {
    const one = cal(['UID:a', 'DTSTART:20261229T150000Z', 'SUMMARY:A']), two = cal(['UID:b', 'DTSTART:20261230T150000Z', 'SUMMARY:B'])
    const zip = zipSync({ 'home.ics': strToU8(one), 'work.ics': strToU8(two), 'x.txt': strToU8('no') })
    expect((await readIcs(await icsTexts('export.zip', zip), NOW)).map((e) => e.t)).toEqual(['A', 'B'])
    await expect(icsTexts('x.zip', zipSync({ 'x.txt': strToU8('no') }))).rejects.toThrow(NotACalendar); await expect(read('hello')).rejects.toThrow(NotACalendar)
  })
})

const mine: MyEvent[] = [{ id: 'w', title: 'Work', days: [0, 1, 2, 3, 4], start: '05:00', end: '13:00' }, { id: 'n', title: 'Night shift', date: MON, start: '22:00', end: '06:00', lead: 60 }, { id: 's', title: 'Groceries', date: '2026-12-29', start: '17:00', shop: true }]
describe('their own events', () => {
  it('once, every week and past midnight', () => {
    const list = eventsOn({ mine }, nextDays(MON, 7)); expect(list.filter((e) => e.title === 'Work')).toHaveLength(5)
    expect(list.find((e) => e.id === 'n')!.end).toBe(atTime('2026-12-29', '06:00'))
  })
  it('are busy times, but all-day and free ones are not, and nothing known is not the same as free', () => {
    const day = { t: 'x', s: atTime(MON, '10:00'), e: atTime(MON, '11:00') }
    expect(busyOf({}, [MON])).toBeUndefined()
    expect(busyOf({ file: { at: MON, events: [day, { ...day, day: true }, { ...day, free: true }] } }, [MON])).toEqual([{ start: day.s, end: day.e }])
  })
  it('an early one moves the bedtime', () => {
    const ask = { dates: nextDays(MON, 5), wake: '08:00', sleep: '23:30', age: 30, workouts: {} }, bed = (busy?: ReturnType<typeof busyOf>) => bedsByEvening(nightsFor({ ...ask, busy }))[MON]
    expect(bed(busyOf({ mine: [mine[0]] }, ask.dates))).toBeLessThan(23 * 60)
  })
  it('get a reminder, and the server never learns what it is', () => {
    const list = buildSchedule({ days: [], slots: {}, times: { on: ['event'] }, count: 'everything', start: '18:00', meals: 3, name: 'Zed', events: [{ title: 'Dentist', at: atTime(MON, '14:00'), lead: 30 }, { title: 'Nap', at: atTime(MON, '23:30'), lead: 0 }] })
    expect(list).toHaveLength(1); expect(list[0]).toMatchObject({ id: `${MON}-event1`, at: atTime(MON, '13:30'), text: 'Hey Zed, Dentist starts at 2:00 PM.' })
    expect(JSON.stringify(pushBody({ endpoint: 'x' }, list, atTime(MON, '06:00')))).not.toMatch(/Dentist|Zed/)
  })
  it('go in the Muscle calendar with the food plan, without calories or imported events', () => {
    const food = { ...EMPTY_FOOD, shopping: [{ id: '1', name: 'Oats' }, { id: '2', name: 'Milk', done: true }], planned: { '2026-12-29': [{ id: 'p', name: 'Chili', kind: 'recipe' as const, at: 1, kcal: 777, protein: 55 }] } }
    const planner = { ...EMPTY_PLANNER, mine, file: { at: MON, events: [{ t: 'Private', s: atTime(MON, '10:00'), e: atTime(MON, '11:00') }] } }
    const list = calendarExtras({ age: 30, meals: 3 }, planner, food, MON), of = (k: string) => list.find((x) => x.key === k)!
    expect(of('mine:s:2026-12-29').event.description).toBe('To buy: Oats'); expect(of('food:2026-12-29').event).toMatchObject({ title: 'Eat: Chili', allDay: true })
    expect(JSON.stringify(list)).not.toMatch(/777|kcal|Private/); expect(new Set(list.map((x) => x.key)).size).toBe(list.length)
    expect(JSON.stringify(calendarExtras({ age: 15, meals: 3 }, planner, food, MON))).not.toContain('Chili')
  })
  it('a file is old after about a week', () => { const f = { at: MON, events: [] }; expect(isOld(f, '2027-01-02')).toBe(false); expect(isOld(f, '2027-01-03')).toBe(true); expect(isOld(undefined, MON)).toBe(false) })
  it('damaged saves never break the app, good ones stay', () => {
    expect(cleanMine([...mine, { id: 1 }, { id: 'x', title: 'x', start: '9' }, { id: 'y', title: 'y', start: '09:00' }])).toEqual(mine)
    expect(cleanFile({ at: MON, events: [{ t: 'a', s: 1, e: 2 }, { t: 'b', s: 5, e: 2 }, 7] })).toEqual({ at: MON, events: [{ t: 'a', s: 1, e: 2 }] }); expect(cleanFile({ at: 'x' })).toBeUndefined()
    const good = { ...EMPTY_PLANNER, mine, file: { at: MON, events: [] }, gcal: 'c', gx: { 'food:2026-12-29': { id: 'e', sig: 's' } }, hideDays: ['fun' as const] }
    expect(cleanPlanner(JSON.parse(JSON.stringify(good)))).toEqual(good)
  })
})
