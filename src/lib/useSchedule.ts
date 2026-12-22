import { useMemo } from 'react'
import { useStore } from '../store'
import { weekDays } from './daytarget'
import { extraFor } from './fuel'
import { buildSchedule, DEFAULT_REMIND, kindsFor, type ScheduleInput } from './reminders'
import { PUSH_DAYS } from './pushsync'
import { isMinor } from './shakes'
import { isStarted } from './session'
import { activeTimes, totalOf } from './timeset'
import type { Profile } from './types'
import { addDays, parseYmd, weekKey, ymd } from './week'

/** The coming two weeks as reminders, and everything needed to put them in a calendar. */
export function useSchedule(p: Profile) {
  const s = useStore()
  const today = ymd(new Date())
  return useMemo(() => {
    const keys = [0, 7, 14].map((n) => weekKey(addDays(parseYmd(today), n))), last = ymd(addDays(parseYmd(today), PUSH_DAYS))
    const days = keys.flatMap((k, n) => weekDays(s, p, k, n ? k : today).days).filter((d) => d.date < last).map((d) => ({
      date: d.date, focus: d.focus, label: d.label, kcal: d.kcal + (isMinor(p) ? 0 : extraFor(s.food, d.date)), protein: d.protein,
      done: !!d.doneBy || isStarted(s.sessions[d.date]), today: d.date >= today,
    }))
    const input: ScheduleInput = {
      days, slots: s.planner.slots, times: s.planner.times, count: p.remindCount ?? 'workouts', start: s.prefs.startTime, meals: p.meals ?? 3, name: p.name,
      plain: isMinor(p) || !!s.food.hideNumbers,
    }
    const times = { ...DEFAULT_REMIND, ...s.planner.times }
    return { days, input, times, on: times.on ?? kindsFor(input.count), list: buildSchedule({ ...input, days: days.filter((d) => d.today) }), full: totalOf(activeTimes(p, s.timeOverride, today)) }
  }, [s, p, today])
}
