import type { Badge } from './milestones'
import { HOLIDAY_IDS, holiday, holidaysAt, upcoming } from './holidays'
import type { HolidayId } from '../data/holidays'

/**
 * One badge for each holiday, for any workout on that day (Dan, December 24, 2026). Earned once, and it stays.
 * It is a bonus: big holidays are still off days, and the words never ask anyone to give up a day with their family.
 */
export interface HolidayBadge extends Omit<Badge, 'date'> { date?: string; /** the next time it comes */ next: string }
export const badgeOf = (id: HolidayId): Pick<Badge, 'id' | 'kind' | 'name' | 'size'> => ({ id: `holiday:${id}`, kind: 'holiday', name: `${holiday(id).name} workout`, size: 'medium' })
/** All of them: the ones ahead in the order they come, then the ones they have, newest first. `dates` are the days they trained. */
export function holidayBadges(dates: readonly string[], today: string): HolidayBadge[] {
  const got = new Map<HolidayId, string[]>(HOLIDAY_IDS.map((id) => [id, []])), next = Object.fromEntries(upcoming(today).map((x) => [x.id, x.date]))
  for (const d of dates) if (d <= today) for (const id of holidaysAt(d)) got.get(id)!.push(d)
  return HOLIDAY_IDS.map((id): HolidayBadge => {
    const days = got.get(id)!.sort(), n = days.length
    return { ...badgeOf(id), text: `You worked out on ${holiday(id).name}${n > 1 ? `, ${n} years so far` : ''}.`, ...(n ? { date: days[0] } : {}), next: next[id] }
  }).sort((a, b) => Number(!!a.date) - Number(!!b.date) || (a.date && b.date ? (a.date < b.date ? 1 : -1) : a.next < b.next ? -1 : 1))
}
