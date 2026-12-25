import { useMemo, useState } from 'react'
import { fitLimit, hasMenu, swapIdeas, swapIn, weekCost, whenText, type Choose, type Menu } from '../lib/menu'
import { MAX_LIMIT, thriftyPlan, usd } from '../lib/prices'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { useStore } from '../store'
import MoneyChips from './MoneyChips'
import { Button, Card, Field, Why, cx, inputCls } from './ui'

/** What the planned week costs, the limit they set, and what to swap when it is over. */
export default function FoodCost({ p, ask, save }: { p: Profile; ask: Choose; save: (m: Menu) => void }) {
  const { food, setFood } = useStore()
  const [open, setOpen] = useState(false), [text, setText] = useState(food.limit ? String(food.limit) : ''), [before, setBefore] = useState<Menu>()
  const planned = hasMenu(ask.menu, ask.days.map((d) => d.date)), cost = weekCost(ask), n = ask.days.length, days = n === 7 ? '7 days' : n === 1 ? 'today' : `these ${n} days`
  // looking for swaps takes a moment, so only when the week, the limit or the prices change
  const ideas = useMemo(() => (planned ? swapIdeas(ask) : []), [planned, ask.menu, ask.days, food.limit, food.prices, p]) // eslint-disable-line react-hooks/exhaustive-deps
  const typed = Number(text.replace(',', '.')), ok = typed > 0 && typed <= MAX_LIMIT, left = cost.limit === undefined ? 0 : cost.limit - cost.total
  const put = (m: Menu, say: string) => { setBefore(ask.menu); save(m); toast(say) }
  const all = () => {
    const m = fitLimit(ask, ask.menu), c = weekCost(ask, m)
    if (m === ask.menu) return toast('These are the cheapest meals we have that fit you.')
    put(m, c.over ? `Swapped. It is still about ${usd(c.over)} over.` : 'Swapped. Your week is under your limit now.')
  }
  return (
    <Card help="food-cost">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold leading-snug">Food cost</h2>
        <Button size="sm" variant="secondary" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : food.limit ? 'Change my limit' : 'Set a weekly limit'}</Button>
      </div>
      {planned && <p className="mt-2"><b className="text-2xl font-extrabold tabular-nums">About {usd(cost.total)}</b> <span className="text-sm text-muted">for {days}{cost.shake > 0 && `, with ${usd(cost.shake)} for your shakes`}{cost.family > 0 && ` and ${usd(cost.family)} for what your family eats at dinner`}</span></p>}
      {cost.limit !== undefined && planned && (
        <>
          <div aria-hidden className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface2"><div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (cost.total / cost.limit) * 100)}%` }} /></div>
          <p className={cx('mt-2 text-sm font-semibold', !cost.over && 'text-accent')} aria-live="polite">{cost.over ? `About ${usd(cost.over)} over your limit of ${usd(cost.limit)}` : `About ${usd(left)} under your limit of ${usd(cost.limit)}`}{n < 7 && ` for ${n === 1 ? 'one day' : `${n} days`}`}.</p>
        </>
      )}
      {!planned && !open && <p className="mt-1 text-sm text-muted">{food.limit ? `Your limit is ${usd(food.limit)} a week. Choose for me stays under it when it can.` : 'Tell us what you want to spend, and we pick meals that stay under it.'}</p>}
      {cost.over > 0 && planned && (ideas.length > 0 ? (
        <div className="mt-3 rounded-2xl bg-surface2 p-3">
          <p className="font-semibold">Swap one of these to save:</p>
          <ul className="mt-1 divide-y divide-line">{ideas.map((w) => { const when = whenText(w); return <li key={w.date + w.slot.id} className="flex items-center gap-2 py-2"><p className="min-w-0 flex-1 break-words text-sm"><span className="text-muted">{when}: {w.from.name}</span><span className="block font-semibold">{w.to.name}</span><span className="text-accent">Saves about {usd(w.saves)}</span></p><Button size="sm" variant="secondary" aria-label={`Swap ${w.from.name} for ${w.to.name}`} onClick={() => put(swapIn(ask.menu, w, true), `${when}: ${w.to.name}.`)}>Swap</Button></li> })}</ul>
          <Button size="sm" block className="mt-2" onClick={all}>Swap until I am under my limit</Button>
          <p className="mt-2 text-xs text-muted">Meals you picked yourself stay when you tap this.</p>
        </div>
      ) : <p className="mt-2 text-sm">These are already the cheapest meals we have that fit you. A higher limit fits this week better than eating less.</p>)}
      {before && <Button size="sm" variant="ghost" className="mt-2" onClick={() => { save(before); setBefore(undefined); toast('Your meals are back.') }}>Undo the swap</Button>}
      {open && (
        <form className="mt-3 space-y-3 border-t border-line pt-3" onSubmit={(e) => { e.preventDefault(); if (!ok) return; setFood((f) => ({ ...f, limit: Math.round(typed * 100) / 100 })); setOpen(false); toast(`Your limit is ${usd(typed)} a week.`) }}>
          <Field label="Most I want to spend on food in a week, in US dollars" hint={`As a guide: the lowest of the USDA food plans is about $${thriftyPlan(p)} a week for one person your age. People who eat more to grow need more${food.family ? ', and so do families' : ''}.`}><input inputMode="decimal" maxLength={7} className={inputCls} value={text} onChange={(e) => setText(e.target.value.replace(/[^\d.,]/g, ''))} placeholder="80" /></Field>
          <div className="flex flex-wrap gap-2"><Button type="submit" disabled={!ok}>Save my limit</Button>{food.limit && <Button variant="ghost" onClick={() => { setFood(({ limit: _, ...f }) => f); setText(''); setOpen(false); toast('You have no limit now.') }}>No limit</Button>}</div>
          <div><p className="font-semibold">How is money for food this month?</p><MoneyChips p={p} /></div>
        </form>
      )}
      <Why label="Where do the prices come from?">These are estimates. Prices of basic foods are US averages from the Bureau of Labor Statistics and the USDA. For the rest we use our own estimate from store brands. We count what you eat, and a store sells whole packs, so your first trip can cost more. Your own store's prices make this better: tap a price on your shopping list.</Why>
    </Card>
  )
}
