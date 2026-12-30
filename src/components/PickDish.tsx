import { useMemo, useState } from 'react'
import type { Meal } from '../data/library'
import type { Meal as Slot } from '../lib/food'
import { effortOf, match, sizeOf } from '../lib/library'
import { listed } from '../lib/allergens'
import { allCan, eatersOf } from '../lib/family'
import { capFor, choicesFor, heatFor, heatOn, menuPool, servingsText, tasteFits, timeOn, type Choose, type MenuPick, type PlanDay } from '../lib/menu'
import { DishCard, DishGrid } from './Dish'
import { Sheet } from './food'
import { Button, Card, Chip, IconButton, SectionTitle, inputCls } from './ui'

const PAGE = 12
/** Pick the meal for one place in the week: a few that suit the day first, then everything they can have. */
export default function PickDish({ ask, day, slot, now, name, hide, onPick, onServings, onEmpty, onClose }: {
  ask: Choose; day: PlanDay; slot: Slot; now?: MenuPick; /** "Monday, dinner" */ name: string; hide: boolean
  onPick: (m: Meal) => void; onServings: (n: number) => void; onEmpty: () => void; onClose: () => void
}) {
  const [q, setQ] = useState(''), [quick, setQuick] = useState(false), [ready, setReady] = useState(false), [liked, setLiked] = useState(false), [every, setEvery] = useState(false), [n, setN] = useState(PAGE)
  const { likes, hidden } = ask.food, along = eatersOf(ask.food, day.date, slot.id)
  const pool = useMemo(() => menuPool(ask.meals, { ...ask.p, tastes: 'most' }, hidden).filter((m) => allCan(m, along)), [ask.meals, ask.p, hidden, along])
  const mine = useMemo(() => pool.filter((m) => tasteFits(m, ask.p)), [pool, ask.p])
  // worked out once, so the cards stay in place while they look
  const [best] = useState(() => choicesFor(ask, mine, day, slot, ask.menu.days).filter((m) => m.id !== now?.id).slice(0, 4).map((m) => m.id))
  const most = heatOn(ask.menu, day.date), snack = /snack/i.test(slot.name), text = q.trim()
  const list = (every ? pool : mine).filter((m) => (!text || match(m, text) > 0) && (!quick || m.mins <= 15) && (!ready || effortOf(m) === 'premade') && (!liked || likes.includes(m.id)))
    .map((m, i) => ({ m, i, s: (text ? match(m, text) * 10 : 0) + (likes.includes(m.id) ? 3 : 0) + (m.side ? -8 : 0) + (heatFor(m) <= most ? 2 : 0) + ((sizeOf(m) === 'snack' || sizeOf(m) === 'dessert') === snack ? 5 : 0) })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.m)
  const top = best.flatMap((id) => pool.find((m) => m.id === id) ?? []), cap = capFor(slot.name, timeOn(ask.menu, day.date))
  const card = (m: Meal) => <DishCard key={m.id} d={m} hide={hide} onOpen={() => onPick(m)} onHide={() => {}} />
  const put = (f: () => void) => { f(); setN(PAGE) }
  return (
    <Sheet title={name} onClose={onClose}>
      {now && (
        <Card>
          <h2 className="font-bold">Now: {now.name}</h2>
          <div className="mt-2 flex items-center gap-2"><IconButton icon="minus" label="Fewer servings" disabled={now.n <= 0.5} onClick={() => onServings(now.n - 0.5)} /><span aria-live="polite" className="min-w-0 flex-1 text-center font-semibold">{servingsText(now.n)}</span><IconButton icon="plus" label="More servings" disabled={now.n >= 4} onClick={() => onServings(now.n + 0.5)} /></div>
          <Button size="sm" variant="ghost" className="mt-2" onClick={onEmpty}>Take it off this day</Button>
        </Card>
      )}
      {along.length > 0 && <p className="text-sm">You eat this with {listed(along.map((x) => x.name))}, so here are only meals that fit everyone.</p>}
      <input type="search" aria-label="Search meals" placeholder="Search, for example chicken or Mexican" className={inputCls} value={q} onChange={(e) => put(() => setQ(e.target.value))} />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Show"><Chip on={ready} onClick={() => put(() => setReady(!ready))}>Pre-made</Chip><Chip on={quick} onClick={() => put(() => setQuick(!quick))}>15 min or less</Chip><Chip on={liked} onClick={() => put(() => setLiked(!liked))}>Favorites</Chip>{ask.p.tastes === 'some' && <Chip on={every} onClick={() => put(() => setEvery(!every))}>All foods</Chip>}</div>
      {!text && !quick && !ready && !liked && top.length > 0 && <section><SectionTitle>Good for this day</SectionTitle><p className="mb-2 text-sm text-muted">{timeOn(ask.menu, day.date) === 'none' ? 'Pre-made, or without a stove.' : <>Ready in {cap > 45 ? 'the time you have' : `${cap} minutes or less when we can`}.</>}</p><DishGrid label="Good for this day">{top.map(card)}</DishGrid></section>}
      <section><SectionTitle>All meals ({list.length})</SectionTitle>
        {list.length ? <DishGrid label="All meals">{list.slice(0, n).map(card)}</DishGrid> : <Card><p className="text-sm">{liked && !likes.length ? 'Tap the star on a meal to keep it here.' : 'Nothing fits all of that. Try one thing less.'}</p></Card>}
        {list.length > n && <Button block variant="secondary" className="mt-3" onClick={() => setN(n + PAGE)}>Show more</Button>}
      </section>
    </Sheet>
  )
}
