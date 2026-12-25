import { useEffect } from 'react'
import { loadLibrary } from '../data/library'
import { fixMenu, hasMenu, menuNeeds, menuOf, syncShopping } from '../lib/menu'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { planDays } from '../lib/useMenu'
import { ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

/** Keeps the meal plan right when an answer changes: a meal that no longer fits is replaced, from today on, with its shopping. */
export default function MenuKeeper() {
  const p = useStore((s) => s.profile)
  return isComplete(p) ? <Keep p={p} /> : null
}
function Keep({ p }: { p: Profile }) {
  const { food } = useStore(), today = ymd(new Date())
  const ahead = Object.keys(menuOf(food).days).filter((d) => d >= today).sort().join()
  const key = JSON.stringify([p.age, p.dairyFree, p.eats, p.dislikes, p.allergies, p.allergyOther, p.tastes, p.foodsLiked, p.meals, food.hidden])
  useEffect(() => {
    if (!ahead) return
    let on = true
    void loadLibrary().then((lib) => {
      const s = useStore.getState(), dates = ahead.split(','), menu = menuOf(s.food)
      if (!on || !hasMenu(menu, dates)) return
      const { menu: next, changed } = fixMenu({ days: planDays(s, p, dates), menu, meals: lib.meals, p, food: s.food })
      if (!changed) return
      s.setFood((f) => syncShopping({ ...f, menu: next }, menuNeeds(next, lib.meals, p, today)))
      toast(`${changed} planned ${changed === 1 ? 'meal' : 'meals'} changed, so your week fits.`)
    }).catch(() => {})
    return () => { on = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ahead, today])
  return null
}
