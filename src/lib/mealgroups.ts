import type { Meal } from '../data/library'
import { ANY_TIME, BREAKFAST, LUNCH_ONLY, LUNCH_TOO, SIDE_TOO } from '../data/mealtimes'

/**
 * The columns of the Meals page (Dan, December 28, 2026): Breakfast, Lunch, Dinner, Sides, Snacks and Desserts, each
 * from A to Z. A meal stands in every column it is good for, so a taco bowl is under Lunch and under Dinner.
 */
export type Group = 'breakfast' | 'lunch' | 'dinner' | 'side' | 'snack' | 'dessert'
export const GROUPS: Record<Group, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', side: 'Sides', snack: 'Snacks', dessert: 'Desserts' }
export const isGroup = (v: string | null | undefined): v is Group => !!v && Object.hasOwn(GROUPS, v)
type Of = Pick<Meal, 'id' | 'snack' | 'dessert' | 'side'>
export function groupsOf(m: Of): Group[] {
  const out: Group[] = []
  if (BREAKFAST.has(m.id)) out.push('breakfast')
  if (m.side || SIDE_TOO.has(m.id)) out.push('side')
  if (m.dessert) out.push('dessert')
  else if (m.snack) out.push('snack')
  const main = !m.side && !m.snack && !m.dessert && (!BREAKFAST.has(m.id) || ANY_TIME.has(m.id))
  if (main && (LUNCH_ONLY.has(m.id) || LUNCH_TOO.has(m.id) || ANY_TIME.has(m.id))) out.push('lunch')
  if (main && !LUNCH_ONLY.has(m.id)) out.push('dinner')
  return out
}
const AZ = new Intl.Collator('en', { sensitivity: 'base', numeric: true })
/** Every column from A to Z. "15-minute beans" goes under B: a number or a quote in front does not count. */
export const byName = (a: { name: string }, b: { name: string }): number => AZ.compare(a.name.replace(/^[^a-z]*(?:minute )?/i, ''), b.name.replace(/^[^a-z]*(?:minute )?/i, '')) || AZ.compare(a.name, b.name)
export function columns<T extends Of & { name: string }>(meals: readonly T[]): Record<Group, T[]> {
  const out = Object.fromEntries(Object.keys(GROUPS).map((k) => [k, [] as T[]])) as Record<Group, T[]>
  for (const m of meals) for (const g of groupsOf(m)) out[g].push(m)
  for (const l of Object.values(out)) l.sort(byName)
  return out
}
