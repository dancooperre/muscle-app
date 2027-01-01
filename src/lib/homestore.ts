import type { FoodState } from './food'

/**
 * The store where they buy most of their food (Dan, January 1, 2027). Prices they typed belong to that store, so another
 * store has its own: they are put away when the store changes and come back with it. Someone's first store takes the
 * prices they already typed.
 */
export function setHome(f: FoodState, id: string): FoodState {
  if (f.store === id) return f
  const { prices, pricesBy, ...rest } = f, away = { ...pricesBy }
  if (f.store) { if (prices) away[f.store] = prices; else delete away[f.store] }
  const now = f.store ? away[id] : prices
  delete away[id]
  return { ...rest, store: id, ...(now ? { prices: now } : {}), ...(Object.keys(away).length ? { pricesBy: away } : {}) }
}
