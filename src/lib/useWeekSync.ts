import { useStore } from '../store'
import { atTime } from './freetime'
import { eventKey, extraSig, extrasDiff, type PlannedEvent } from './google'
import { calendarExtras } from './calextras'
import { startOf, workoutEvents } from './reminders'
import { activeTimes, totalOf } from './timeset'
import type { Profile } from './types'
import { useCalendar } from './useCalendar'
import { useSchedule } from './useSchedule'
import { addDays, parseYmd, weekKey, ymd, type DayPlan } from './week'

type Day = Pick<DayPlan, 'date' | 'focus' | 'label' | 'kcal' | 'protein'>
/** Makes Google Calendar match these days of the plan, rest days too. Times come from the times they chose before. */
export function useWeekSync(p: Profile) {
  const cal = useCalendar(p), { days, input, times } = useSchedule(p), slots = useStore((s) => s.planner.slots), gcal = useStore((s) => s.planner.gcal), override = useStore((s) => s.timeOverride)
  const eventOf = (d: Day): PlannedEvent => ({
    date: d.date, start: startOf(d.date, slots, input.start), ...(slots[d.date]?.mins ? { mins: slots[d.date].mins } : {}), ...(!slots[d.date] || slots[d.date].usual ? { usual: true } : {}),
    event: workoutEvents({ ...input, days: [d], full: totalOf(activeTimes(p, override, d.date)), alarms: [times.lead, 0] })[0],
  })
  const food = useStore((s) => s.food), planner = useStore((s) => s.planner), today = ymd(new Date())
  const extras = calendarExtras(p, planner, food, today)
  const sync = (list: Day[]) => cal.add(list.filter((d) => d.focus !== 'Rest').map(eventOf), list.map((d) => d.date), extras)
  const end = ymd(addDays(parseYmd(weekKey(new Date())), 14))
  /** The rest of this week and all of next week, without workouts that are done or should have started already. */
  const upcoming = days.filter((d) => d.today && !d.done && d.date < end && (d.focus === 'Rest' || atTime(d.date, startOf(d.date, input.slots, input.start)) > Date.now()))
  /** Days where the calendar does not match the plan. An event they deleted themselves is left alone. */
  const changed = upcoming.filter((d) => (d.focus === 'Rest' ? !!slots[d.date]?.eventId : !gcal || slots[d.date]?.synced !== eventKey(eventOf(d).event)))
  const more = extrasDiff(extras, planner.gx ?? {}, today), moreKey = [...more.save.map((x) => x.key + extraSig(x.event)), ...more.drop]
  return { ...cal, extras, sync, upcoming, changed, /** the same as long as the same changes are waiting */ changedKey: [...changed.map((d) => d.date + (d.focus === 'Rest' ? '' : eventKey(eventOf(d).event))), ...moreKey].join(), /** something of ours is in their calendar on these days */ has: (dates: string[]) => dates.some((d) => !!slots[d]?.eventId) }
}
