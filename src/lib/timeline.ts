import { countSize, countText, earned, mark, markSize, nextCount, nextTimeDate, startDate, timeName, timeText, countName, monthsAfter, workoutDates, type Badge, type Source } from './milestones'
import { addDays, parseYmd, ymd } from './week'

/**
 * The road is made one section at a time: day 1 to year 1, year 1 to 5, 5 to 10, and on in steps of 5.
 * The next section opens when the big badge at the end of the last one is earned, so the road never runs out.
 */
export interface Stop extends Omit<Badge, 'date'> { got: boolean; /** the day it was earned */ date?: string; /** our guess for one that is still ahead, never shown as a promise */ about?: string }
export interface Section { from: number; to: number; title: string; done: boolean; stops: Stop[]; got: number; /** the days it covers so far */ start: string; end: string; workouts: number }
export const sectionYears = (k: number): [number, number] => (k === 0 ? [0, 1] : k === 1 ? [1, 5] : [(k - 1) * 5, k * 5])
export const sectionTitle = (k: number): string => { const [a, b] = sectionYears(k); return k === 0 ? 'Day 1 to year 1' : `Year ${a} to year ${b}` }

export function sections(s: Source, today: string, perWeek = 3): Section[] {
  const start = startDate(s)
  if (!start) return []
  const have = earned(s, today), dates = workoutDates(s).filter((d) => d <= today), total = dates.length
  const times = have.filter((b) => b.kind === 'time').length, nextTime = nextTimeDate(start, times, today), base = mark(times).months
  // most people miss a workout now and then, so the guess is a little slower than the plan
  const pace = Math.max(1, perWeek) * 0.85, dayOfCount = (n: number) => ymd(addDays(parseYmd(today), Math.ceil(((n - total) / pace) * 7)))
  const dayOfTime = (k: number) => (k === times ? nextTime : monthsAfter(nextTime, mark(k).months - base))
  const out: Section[] = []
  let from = start
  for (let k = 0; ; k++) {
    const [a, b] = sectionYears(k), endMark = b + 1 // mark 2 is year 1
    const end = have.find((x) => x.id === `time:${b * 12}`), limit = end?.date ?? dayOfTime(endMark)
    const inside = (d: string) => (k === 0 || d > from) && d <= limit
    const stops: Stop[] = have.filter((x) => inside(x.date)).map((x) => ({ ...x, got: true }))
    if (!end) {
      const ahead: Stop[] = []
      for (let m = times; m <= endMark; m++) { const x = mark(m); ahead.push({ id: `time:${x.months}`, kind: 'time', name: timeName(x), text: timeText(x), size: markSize(x), got: false, about: dayOfTime(m) }) }
      for (let n = nextCount(total); dayOfCount(n) <= limit; n = nextCount(n)) ahead.push({ id: `workouts:${n}`, kind: 'workouts', name: countName(n), text: countText(n), size: countSize(n), got: false, about: dayOfCount(n) })
      if (!have.some((x) => x.id === 'best')) ahead.push({ id: 'best', kind: 'best', name: 'First personal best', text: 'Beat your own best on any exercise.', size: 'small', got: false, about: total < 1 ? dayOfCount(3) : ymd(addDays(parseYmd(today), 7)) })
      stops.push(...ahead.sort((x, y) => (x.about! < y.about! ? -1 : x.about! > y.about! ? 1 : 0)))
    } else if (stops.length) { // the big badge closes the section, also when another one came on the same day
      const i = stops.findIndex((x) => x.id === end.id); stops.push(...stops.splice(i, 1))
    }
    const stop = end?.date ?? today
    out.push({ from: a, to: b, title: sectionTitle(k), done: !!end, stops, got: stops.filter((x) => x.got).length, start: from, end: stop, workouts: dates.filter((d) => (k === 0 ? d >= from : d > from) && d <= stop).length })
    if (!end) return out
    from = end.date
  }
}
/** The big moments so far, for the look back. */
export const majors = (list: Badge[]): Badge[] => list.filter((b) => b.size === 'big')
