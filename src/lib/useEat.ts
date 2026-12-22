import { useMemo } from 'react'
import { SHAKES, shakeById, type Amounts } from '../data/shakes'
import { useStore } from '../store'
import { dayTarget } from './daytarget'
import { dayOf, eaten, mealsFor } from './food'
import { isMinor, personalise, recommend, totals } from './shakes'
import type { Profile } from './types'
import { ymd } from './week'

/** Everything the Eat screens need about today, worked out in one place. */
export function useEat(p: Profile, date = ymd(new Date())) {
  const s = useStore()
  return useMemo(() => {
    const target = dayTarget(s, p, date)
    const pick = recommend(p, target.week)
    const recipe = personalise(shakeById(pick.id)!.amounts, p)
    const from = s.food.shake?.from ?? pick.id
    const fav = s.food.favs.find((x) => x.id === from)
    const amounts: Amounts = s.food.shake?.amounts ?? recipe.amounts
    const name = fav?.name ?? SHAKES.find((x) => x.id === from)?.name ?? 'My shake'
    const shake = { from, name, amounts, totals: totals(amounts), changed: s.food.shake ? [] : recipe.changed }
    const day = dayOf(s.food, date)
    const had = eaten(day)
    // the day's plan always counts one normal shake, so changing the shake does not move the meals around
    const meals = mealsFor(target, totals(recipe.amounts), p.meals)
    const gap = Math.round(target.kcal - had.kcal)
    return { date, target, pick, shake, day, had, meals, gap, minor: isMinor(p), hide: isMinor(p) || !!s.food.hideNumbers }
  }, [s, p, date])
}
