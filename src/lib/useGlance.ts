import { useMemo } from 'react'
import { useStore } from '../store'
import { mealId, mealNames } from './food'
import { cardFor, dayRows, type GlanceCard } from './glance'
import { streakOf } from './streak'
import type { Profile } from './types'
import { useSchedule } from './useSchedule'
import { addDays, parseYmd, ymd } from './week'

/** Today in two lines, the cards for the coming week, and how many things are left today. */
export function useGlance(p: Profile): { today: string; cards: Record<string, GlanceCard>; left: number } {
  const s = useStore(), { days } = useSchedule(p), today = ymd(new Date())
  return useMemo(() => {
    const meals = mealNames(p.meals).map((name) => ({ id: mealId(name), name })), end = ymd(addDays(parseYmd(today), 7))
    const cards: Record<string, GlanceCard> = {}
    let left = 0
    for (const d of days.filter((x) => x.date >= today && x.date < end)) {
      // a workout that is only started is not done yet
      const main = s.sessions[d.date], rows = dayRows({ ...d, done: main ? !!main.finishedAt : d.done }, s.food.days[d.date], meals)
      cards[d.date] = cardFor(rows, s.prefs.streak === false ? undefined : streakOf(s, d.date))
      if (d.date === today) left = rows.filter((r) => !r.done).length
    }
    return { today, cards, left }
  }, [s, p, days, today])
}
