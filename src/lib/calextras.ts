import { mealId, mealNames, type FoodState, type ShopItem } from './food'
import { atTime, timeText } from './freetime'
import { flows, followed, menuOf } from './menu'
import type { Extra } from './google'
import { eventsOn } from './mycal'
import type { PlannerState } from './planner'
import { DEFAULT_REMIND, mealTimes, nextDays } from './reminders'
import type { Profile } from './types'
import { ymd } from './week'

export interface MealPlan { /** each meal with its time */ meals: { name: string; at: string; /** from the meal plan */ dish?: string }[]; /** food they put on this day ahead of time */ planned: string[] }
/** What they eat on a day, in words. No calories: a calendar widget is there for everyone to see. */
export function mealPlan(p: Partial<Profile>, planner: Pick<PlannerState, 'times'>, food: Pick<FoodState, 'planned' | 'menu'> & Partial<Pick<FoodState, 'days'>>, date: string): MealPlan {
  const plan = followed(food).days[date], free = flows(menuOf(food), date)
  const t = { ...DEFAULT_REMIND, ...planner.times }, names = mealNames(p.meals ?? 3), at = mealTimes(names.length, t.wake, t.sleep)
  return { meals: free ? [] : [...names.map((name, k) => { const dish = plan?.[mealId(name)]?.name; return { name: dish ? `${name}: ${dish}` : name, at: at[k], ...(dish ? { dish } : {}) } }), { name: 'Shake', at: t.shake }].sort((a, b) => (a.at < b.at ? -1 : 1)), planned: (p.age ?? 0) < 18 ? [] : (food.planned[date] ?? []).map((x) => x.name) }
}
export const toBuy = (food: Pick<FoodState, 'shopping'>): ShopItem[] => food.shopping.filter((x) => !x.done && !x.gone)

/**
 * Everything next to the workouts that goes in their Muscle App calendar: events they typed in (4 weeks) and the food plan (1 week).
 * Events from an imported file stay out: those already are in the calendar they came from.
 */
export function calendarExtras(p: Partial<Profile>, planner: PlannerState, food: FoodState, today: string): Extra[] {
  const list = toBuy(food).map((x) => x.name)
  const mine = eventsOn({ mine: planner.mine }, nextDays(today, 28)).map((e): Extra => {
    const date = ymd(new Date(e.start))
    return { key: `mine:${e.id}:${date}`, date, event: { uid: `${date}-${e.id}@muscle-app`, title: e.title, ...(e.shop && list.length ? { description: `To buy: ${list.slice(0, 60).join(', ')}` } : {}), start: new Date(e.start), end: new Date(e.end), alarmMinutes: e.lead === undefined ? [] : [e.lead] } }
  })
  const eat = nextDays(today, 7).flatMap((date): Extra[] => {
    const m = mealPlan(p, planner, food, date), start = new Date(atTime(date, '00:00'))
    if (!m.meals.length && !m.planned.length) return [] // they go without a meal plan
    return [{ key: `food:${date}`, date, event: { uid: `${date}-food@muscle-app`, title: m.planned.length ? `Eat: ${m.planned.slice(0, 3).join(', ')}` : m.meals.some((x) => x.dish) ? `Eat: ${m.meals.flatMap((x) => x.dish ?? []).slice(0, 3).join(', ')}` : `Eat: ${m.meals.map((x) => x.name.toLowerCase()).join(', ')}`, description: [m.meals.map((x) => `${timeText(x.at)} ${x.name}`).join('\n'), ...(m.planned.length ? [`Planned: ${m.planned.join(', ')}`] : [])].join('\n\n'), start, end: start, allDay: true } }]
  })
  return [...mine, ...eat]
}
