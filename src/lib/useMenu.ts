import { useMemo } from 'react'
import { useLibrary } from '../components/Dish'
import { shakeById } from '../data/shakes'
import { useStore } from '../store'
import { weekDays } from './daytarget'
import { mealsFor } from './food'
import { extraFor } from './fuel'
import { menuNeeds, menuOf, syncShopping, type Choose, type Menu, type PlanDay } from './menu'
import { isMinor, personalise, recommend, totals } from './shakes'
import type { Profile } from './types'
import { parseYmd, weekKey, weekdayIndex, ymd } from './week'
import type { State } from '../store'

/** The meals of these days, each with what it should give and the workout of that day. */
export function planDays(s: State, p: Profile, dates: string[]): PlanDay[] {
  const weeks = new Map<string, ReturnType<typeof weekDays>>()
  return dates.map((date) => {
    const key = weekKey(parseYmd(date)), w = weeks.get(key) ?? weekDays(s, p, key, date)
    weeks.set(key, w)
    const day = w.days[weekdayIndex(parseYmd(date))], extra = isMinor(p) ? 0 : extraFor(s.food, date)
    const shake = personalise(shakeById(recommend(p, w.week, s.tuning.stage?.id).id)!.amounts, p).amounts
    return { date, focus: day.focus, slots: mealsFor({ kcal: day.kcal + extra, protein: day.protein }, totals(shake), p.meals), shake }
  })
}
/** Everything a screen needs to show and change the meal plan. `save` keeps the shopping list right too. */
export function useMenu(p: Profile, dates: string[]) {
  const s = useStore(), lib = useLibrary(), today = ymd(new Date()), list = dates.join()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const days = useMemo(() => planDays(s, p, list.split(',').filter(Boolean)), [s, p, list])
  const menu = menuOf(s.food)
  const ask = (m: Menu = menu, seed?: number): Choose | undefined => lib && { days, menu: m, meals: lib.meals, p, food: s.food, seed }
  const save = (m: Menu, fresh = false) => s.setFood((f) => (lib ? syncShopping({ ...f, menu: m }, menuNeeds(m, lib.meals, p, today, f), fresh) : { ...f, menu: m }))
  return { days, menu, lib, ask, save, today }
}
