import { ALWAYS, menuDates, menuNeeds, menuOf, syncShopping, type Menu } from '../lib/menu'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import { useLibrary } from './Dish'
import { Button, Card, LinkButton } from './ui'

/**
 * Groceries are a step people can skip (Dan, December 27, 2026): they have food at home, they do not cook, or a parent
 * buys it. Skipping keeps the meals and what they typed on the list, and one tap brings the rest back.
 */
export default function Groceries({ p, dates, list, onDone }: { p: Profile; /** the days this is about */ dates: string[]; /** this is the shopping list itself */ list?: boolean; onDone?: () => void }) {
  const { food, setFood } = useStore(), lib = useLibrary(), menu = menuOf(food), today = ymd(new Date())
  const to = dates[dates.length - 1] ?? today, skipped = !!menu.noShop && menu.noShop.to >= (list ? today : dates[0] ?? today) && menu.noShop.from <= to, always = menu.noShop?.to === ALWAYS
  const left = food.shopping.filter((x) => x.plan && !x.done && !x.gone).length
  const put = (noShop?: Menu['noShop']) => setFood((f) => {
    const { noShop: _, ...rest } = menuOf(f), next: Menu = { ...rest, ...(noShop ? { noShop } : {}) }
    return lib ? syncShopping({ ...f, menu: next }, menuNeeds(next, lib.meals, p, today, f)) : { ...f, menu: next }
  })
  const skip = (forGood: boolean) => { put(forGood ? { from: today, to: ALWAYS } : { from: dates[0] ?? today, to }); toast(forGood ? 'Groceries are off. Your meals stay.' : 'Groceries skipped. Your meals stay.'); onDone?.() }
  if (skipped) return (
    <Card help={list ? undefined : 'skip-groceries'}>
      <h2 className="font-bold">{always ? 'You skip groceries' : 'Groceries skipped for this plan'}</h2>
      <p className="mt-1 text-sm text-muted">Your meals are still planned. Nothing from them goes on your shopping list.</p>
      <Button size="sm" className="mt-3" disabled={!lib} onClick={() => { put(); toast('Your shopping list is back.') }}>Make my shopping list</Button>
    </Card>
  )
  if (list && !left) return null
  return (
    <Card help={list ? undefined : 'skip-groceries'}>
      <h2 className="font-bold">{list ? 'Not buying this yourself?' : 'Do you need groceries for this?'}</h2>
      <p className="mt-1 text-sm text-muted">{list ? '' : left ? `${left} ${left === 1 ? 'thing is' : 'things are'} on your list. ` : ''}Skip it when you have food at home, do not cook, or someone else buys it.</p>
      <div className="mt-3 grid gap-2">
        {!list && <LinkButton to="/shopping" block variant="primary" icon="list">Shopping list</LinkButton>}
        <Button block variant="secondary" disabled={!lib} onClick={() => skip(false)}>Skip groceries</Button>
        <Button block size="sm" variant="ghost" disabled={!lib} onClick={() => skip(true)}>Always skip them</Button>
      </div>
    </Card>
  )
}
/** The days the list on /shopping is for: from today to the last planned one. */
export const planDates = (menu: Menu, today: string): string[] => { const l = Object.keys(menu.days).filter((d) => d >= today).sort(); return l.length ? l : menuDates(today, false) }
