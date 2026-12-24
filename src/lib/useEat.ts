import { useMemo } from 'react'
import { SHAKES, shakeById, type Amounts } from '../data/shakes'
import { useStore } from '../store'
import { dayTarget } from './daytarget'
import { dayOf, eaten, mealsFor } from './food'
import { honestFrom, isMinor, MILKLESS, personalise, recommend, stageRecipe, totals } from './shakes'
import { usualOf } from './myshakes'
import { shakeOf } from './defaultshake'
import { withUsual } from './ownfood'
import type { Profile } from './types'
import { weekdayIndex, ymd } from './week'
import { careNote, dailyTip, extraFor, fuel, isEasy, nextBite, spreadOffer, weekOf } from './fuel'

/** Everything the Eat screens need about today, worked out in one place. */
export function useEat(p: Profile, date = ymd(new Date())) {
  const s = useStore()
  return useMemo(() => {
    const plan = dayTarget(s, p, date), extra = isMinor(p) ? 0 : extraFor(s.food, date)
    const target = { ...plan, kcal: plan.kcal + extra }
    const pick = recommend(p, target.week, s.tuning.stage?.id)
    const own = personalise(withUsual(shakeById(pick.id)!.amounts, s.food.mine, p), p), staged = stageRecipe(own.amounts, p.goal === 'cut' || p.goal === 'same' ? undefined : s.tuning.stage?.id, p)
    const recipe = { amounts: staged.amounts, changed: staged.note ? [...own.changed, staged.note] : own.changed }
    // today's own pick wins, then their default, then what they had last, then the best one for them
    const main = s.food.main && s.food.shake?.at !== date ? shakeOf(s.food, s.food.main, p) : undefined
    const last = main ? undefined : s.food.shake, was = main?.id ?? last?.from ?? pick.id
    const fav = s.food.favs.find((x) => x.id === was)
    // a shake with a name starts every new day with what they usually put in
    const mine = main?.amounts ?? (last && fav && last.at && last.at !== date ? usualOf(fav) : last?.amounts)
    const amounts: Amounts = mine ? (isMinor(p) ? personalise(mine, was === MILKLESS ? { ...p, dairyFree: true } : p).amounts : mine) : recipe.amounts
    const from = honestFrom(was, amounts)
    const name = fav?.name ?? SHAKES.find((x) => x.id === from)?.name ?? 'My shake'
    const shake = { from, name, amounts, totals: totals(amounts), changed: main || last ? [] : recipe.changed }
    const day = dayOf(s.food, date)
    const had = eaten(day)
    // the day's plan always counts one normal shake, so changing the shake does not move the meals around
    const meals = mealsFor(target, totals(recipe.amounts), p.meals)
    const gap = Math.round(target.kcal - had.kcal)
    const now = new Date(), easy = isEasy(s.food, date)
    const days = weekOf(s.food, date, (d) => { const g = dayTarget(s, p, d); return { kcal: g.kcal + extraFor(s.food, d), protein: g.protein } })
    const minor = isMinor(p)
    const fueled = {
      extra, easy, fuel: fuel(had, target, easy), days, week: days.slice(-1 - weekdayIndex(now)),
      bite: nextBite(had, target, p, { easy, shake: !day.log.some((x) => x.kind === 'shake'), day: now.getDate() }),
      spread: minor ? undefined : spreadOffer(s.food, date, days[days.length - 2], p), care: !minor && careNote(s.food, date, days), tip: minor ? undefined : dailyTip(s.food, date, days, p),
      trained: Object.values(s.sessions).some((x) => x.date === date && x.finishedAt) || s.logs.some((l) => l.date === date && !!(l.lift || l.workout)),
    }
    return { ...fueled, date, target, pick, shake, day, had, meals, gap, minor, hide: minor || !!s.food.hideNumbers }
  }, [s, p, date])
}
