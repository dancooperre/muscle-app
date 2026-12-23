import { useStore } from '../store'
import { startOf, workoutEvents } from './reminders'
import type { Profile } from './types'
import { useCalendar } from './useCalendar'
import { useSchedule } from './useSchedule'
import type { DayPlan } from './week'

/** Makes Google Calendar match these days of the plan, rest days too. Times come from the times they chose before. */
export function useWeekSync(p: Profile) {
  const cal = useCalendar(p), { input, times, full } = useSchedule(p), slots = useStore((s) => s.planner.slots)
  const sync = (days: Pick<DayPlan, 'date' | 'focus' | 'label' | 'kcal' | 'protein'>[]) => cal.add(days.filter((d) => d.focus !== 'Rest').map((d) => ({
    date: d.date, start: startOf(d.date, slots, input.start), ...(slots[d.date]?.mins ? { mins: slots[d.date].mins } : {}),
    event: workoutEvents({ ...input, days: [d], full, alarms: [times.lead, 0] })[0],
  })), days.map((d) => d.date))
  return { ...cal, sync, /** something of ours is in their calendar on these days */ has: (dates: string[]) => dates.some((d) => !!slots[d]?.eventId) }
}
