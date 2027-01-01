import { gainBadges } from './gains'
import { holidayBadges } from './holidaybadges'
import { countName, countSize, earned, mark, markSize, nextCount, timeName, timeTrack, workoutDates, type Badge, type Mark, type Source } from './milestones'
import { parseYmd } from './week'

/**
 * Every badge in one place (Dan, January 1, 2027): the ones they have, and the ones still ahead with how to earn each.
 * The ladders never end, so the ones ahead stop at a far one, and always show at least the next.
 */
export interface Ahead extends Omit<Badge, 'date' | 'text'> { /** how to earn it */ how: string; /** how close they are, when we know */ left?: string }
export interface AheadGroup { id: 'workouts' | 'time' | 'stronger' | 'steady' | 'holidays'; title: string; list: Ahead[] }
export interface BadgeBook { /** newest first */ have: Badge[]; ahead: AheadGroup[]; /** how many are in `ahead` */ toGo: number }
const COUNT_TO = 3000, YEARS_TO = 20

const timeHow = (m: Mark) => {
  const y = m.months / 12
  return m.months === 1 ? 'Use the app for a month and do at least 1 workout.' : y < 1 ? `Use the app for ${m.months} months and do at least ${m.need} workouts.` : y === 1 ? `Train for a year, with at least ${m.need} workouts in it.` : `Train for ${y} years, with at least ${m.need} workouts in each.`
}
const date = (d: string) => parseYmd(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })

export function badgeBook(s: Source, today: string): BadgeBook {
  const have = earned(s, today).reverse(), dates = workoutDates(s).filter((d) => d <= today), total = dates.length
  const workouts: Ahead[] = []
  for (let n = nextCount(total); !workouts.length || n <= COUNT_TO; n = nextCount(n)) {
    const more = n - total
    workouts.push({ id: `workouts:${n}`, kind: 'workouts', name: countName(n), size: countSize(n), how: n === 1 ? 'Finish your first workout.' : `Finish ${n.toLocaleString('en-US')} workouts in all.`, left: `${more.toLocaleString('en-US')} more to go` })
  }
  const times = have.filter((b) => b.kind === 'time').length, next = timeTrack(s, today), time: Ahead[] = []
  for (let k = times; !time.length || mark(k).months <= YEARS_TO * 12; k++) {
    const m = mark(k)
    time.push({ id: `time:${m.months}`, kind: 'time', name: timeName(m), size: markSize(m), how: timeHow(m), left: k === times ? next?.left : undefined })
  }
  const gains = gainBadges(s, today, true).filter((b) => !b.date).map(({ id, kind, name, size, how, left }): Ahead => ({ id, kind, name, size, how, left }))
  const stronger = [...(have.some((b) => b.id === 'best') ? [] : [{ id: 'best', kind: 'best', name: 'First personal best', size: 'small', how: 'Beat your own best on any exercise.' } satisfies Ahead]), ...gains.filter((b) => b.kind === 'gain')]
  const holidays = holidayBadges(dates, today).filter((b) => !b.date).map((b): Ahead => ({ id: b.id, kind: b.kind, name: b.name, size: b.size, how: `Work out on ${b.name.replace(/ workout$/, '')}, even for a short time.`, left: `Next: ${date(b.next)}` }))
  const all: AheadGroup[] = [
    { id: 'workouts', title: 'Workouts done', list: workouts }, { id: 'stronger', title: 'Getting stronger', list: stronger },
    { id: 'steady', title: 'Steady weeks', list: gains.filter((b) => b.kind === 'steady') }, { id: 'time', title: 'Time with the app', list: time }, { id: 'holidays', title: 'Holidays', list: holidays },
  ]
  const ahead = all.filter((g) => g.list.length)
  return { have, ahead, toGo: ahead.reduce((n, g) => n + g.list.length, 0) }
}
