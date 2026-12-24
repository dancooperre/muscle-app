import { useMemo } from 'react'
import { useStore } from '../store'
import { weekDays } from './daytarget'
import { extraFor } from './fuel'
import { buildSchedule, DEFAULT_REMIND, kindsFor, nextDays, startOf, type ScheduleInput } from './reminders'
import { bedsByEvening, nightsFor, type NightAsk } from './sleepplan'
import { PUSH_DAYS } from './pushsync'
import { busyOf, eventsOn } from './mycal'
import { streakOf } from './streak'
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
    const st = streakOf(s, today)
    input.had = Object.fromEntries(Object.entries(s.food.days).filter(([d]) => d >= today).map(([d, x]) => [d, [...Object.keys(x.meals), ...(x.log.some((e) => e.kind === 'shake') ? ['shake'] : [])]]))
    // a few evenings only: someone who stopped is not asked for two weeks
    if (st.now > 1 && s.prefs.streak !== false) input.streak = { n: st.now, dates: [0, 1, 2].slice(st.today ? 1 : 0).map((n) => ymd(addDays(parseYmd(today), n))) }
    const times = { ...DEFAULT_REMIND, ...s.planner.times }, full = totalOf(activeTimes(p, s.timeOverride, today))
    const ahead = nextDays(today, PUSH_DAYS)
    input.events = eventsOn(s.planner, ahead).flatMap((e) => (e.lead === undefined ? [] : [{ title: e.title, at: e.start, lead: e.lead }]))
    // when to sleep, from what they must be on time for. Their own events count too.
    const sleep: NightAsk = {
      dates: days.filter((d) => d.date >= today).map((d) => d.date), wake: times.wake, sleep: s.planner.times.sleep, age: p.age, starts: s.planner.starts, kept: s.planner.nights, busy: busyOf(s.planner, ahead),
      workouts: Object.fromEntries(days.filter((d) => d.focus !== 'Rest' && !d.done).map((d) => [d.date, { start: startOf(d.date, input.slots, input.start), mins: s.planner.slots[d.date]?.mins ?? full }])),
    }
    if (sleep.starts?.length || sleep.busy || Object.keys(sleep.kept ?? {}).length) input.beds = bedsByEvening(nightsFor(sleep))
    return { days, input, times, sleep, on: times.on ?? kindsFor(input.count), list: buildSchedule({ ...input, days: days.filter((d) => d.today) }), full }
  }, [s, p, today])
}
