import { useMemo, useState, type ReactNode } from 'react'
import type { Food } from '../data/foods'
import { againFoods, eatFood } from '../lib/again'
import { mealId, mealNames, scoopsAt } from '../lib/food'
import { isLiquid } from '../lib/foods'
import { madeIds, overLimit, overWith } from '../lib/madeshake'
import { PAST_KINDS, RECENT, common, eatPast, everything, freeSlot, pastFoods, recent, type Past } from '../lib/past'
import { piecesText } from '../lib/pieces'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { useStore } from '../store'
import { FoodAllergy } from './Allergy'
import { useLibrary } from './Dish'
import FoodSheet from './FoodSheet'
import Icon from './Icon'
import TeenFood from './TeenFood'
import { amountOf, kcalLine, useAdded } from './food'
import { Button, Card, SectionTitle, Segmented, cx, inputCls } from './ui'

const FEW = 5
type Tab = 'recent' | 'common' | 'all'
const TABS: { v: Tab; label: string }[] = [{ v: 'recent', label: 'Recent' }, { v: 'common', label: 'Most common' }, { v: 'all', label: 'All' }]
/** Everything they ate and drank before. One tap adds the same amount again, a tap on the name of a food changes it first. */
export default function EatAgain({ p, date, hide }: { p: Profile; date: string; hide?: boolean }) {
  const { food, setFood, units } = useStore()
  const { added, bump } = useAdded(), lib = useLibrary()
  const [open, setOpen] = useState<Food>()
  const grams = (f: Food) => food.usual[f.id] ?? f.grams
  const add = (f: Food) => { const over = overWith(food, date, f, grams(f), p); setFood((s) => eatFood(s, date, f, grams(f), p, units)); bump(f.id); toast(`${f.name} added to today.${over ? ` ${over}` : ''}`) }
  const made = madeIds(food), drinks = againFoods(food, p).filter((f) => isLiquid(f) && !made.has(f.id))
  // rows stay where they are while people tap, or the next tap lands on the wrong drink
  const [first] = useState(() => drinks.map((f) => f.id))
  const past = useMemo(() => pastFoods(food, p, lib?.meals), [food, p, lib])
  const row = (f: Food) => (
    <li key={f.id} className="flex items-center gap-2 py-1.5">
      <button className="min-h-14 min-w-0 flex-1 break-words text-left" onClick={() => setOpen(f)}><span className="block font-semibold">{f.name}</span><span className="block text-sm text-muted">{amountOf(f, grams(f), units)}{!hide && `, ${kcalLine(f, grams(f))}`}</span><FoodAllergy food={f} /></button>
      <Plus label={`Add ${f.name} again`} n={added[f.id]} onClick={() => add(f)} />
    </li>
  )
  return (
    <div data-help="again" className="space-y-5">
      {past.length > 0 && <Eats key={lib ? 'all' : 'some'} past={past} p={p} date={date} hide={hide} added={added} bump={bump} row={row} />}
      <Drinks rows={[...drinks].sort((a, b) => first.indexOf(a.id) - first.indexOf(b.id)).map(row)} />
      {open && (p.age < 18 ? <TeenFood food={open} p={p} date={date} onClose={() => setOpen(undefined)} /> : <FoodSheet food={open} p={p} date={date} hide={hide} onClose={() => setOpen(undefined)} />)}
    </div>
  )
}

/** Recent, Most common and All (Dan, December 25, 2026). */
function Eats({ past, p, date, hide, added, bump, row }: { past: Past[]; p: Profile; date: string; hide?: boolean; added: Record<string, number>; bump: (id: string) => void; row: (f: Food) => ReactNode }) {
  const { food, setFood, units } = useStore()
  const [tab, setTab] = useState<Tab>('recent'), [q, setQ] = useState('')
  const lists = (l: Past[]) => ({ recent: recent(l), common: PAST_KINDS.flatMap(([k]) => common(l, k)) })
  // what stands on the screen stays in its place until they pick a tab, or the next tap lands on the wrong food
  const [shown, setShown] = useState(() => lists(past))
  const now = new Map(past.map((x) => [x.key, x])), still = (l: Past[]) => l.flatMap((x) => now.get(x.key) ?? [])
  const slots = mealNames(p.meals).map((n) => ({ id: mealId(n), n }))
  const again = (x: Past) => {
    const slot = freeSlot(food, date, x, slots.map((s) => s.id))
    const over = overLimit(food, date, x.entry ? scoopsAt(x.entry) : 0, p)
    setFood((s) => eatPast(s, date, x, p, units, slots.map((y) => y.id))); bump(x.key)
    toast(`${x.name.slice(0, 40)} added to today${slot ? ` as ${slots.find((s) => s.id === slot)!.n.toLowerCase()}` : ''}.${over ? ` ${over}` : ''}`)
  }
  const line = (x: Past) => x.food ? row(x.food) : (
    <li key={x.key} className="flex items-center gap-2 py-1.5">
      <div className="min-h-14 min-w-0 flex-1 content-center break-words"><span className="block font-semibold">{x.name}</span><span className="block text-sm text-muted">{sayOf(x, !!hide)}</span></div>
      <Plus label={`Add ${x.name} again`} n={added[x.key]} onClick={() => again(x)} />
    </li>
  )
  const list = (l: Past[]) => <ul className="divide-y divide-line">{l.map(line)}</ul>
  const all = everything(past, q), often = still(shown.common)
  return (
    <section aria-label="Eat it again">
      <SectionTitle>Eat it again</SectionTitle>
      <Card>
        <Segmented label="What to show" value={tab} options={TABS} onChange={(t) => { setTab(t); setShown(lists(past)); setQ('') }} />
        <div className="mt-2">
          {tab === 'recent' && (shown.recent.length ? list(still(shown.recent)) : <p className="py-2 text-sm text-muted">What you log shows up here. Everything from before is under All.</p>)}
          {tab === 'common' && (often.length ? PAST_KINDS.map(([k, title]) => { const l = often.filter((x) => x.kind === k); return l.length > 0 && <div key={k} className="pt-2"><h3 className="text-sm font-semibold text-muted">{title}</h3>{list(l)}</div> }) : <p className="py-2 text-sm text-muted">Snacks, desserts and meals you had at least twice show up here.</p>)}
          {tab === 'all' && <>
            {past.length > RECENT && <input type="search" aria-label="Search what you ate before" placeholder="Search what you ate before" className={`${inputCls} my-2`} value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />}
            {all.length ? <div role="region" aria-label="Everything you ate before" tabIndex={0} className="max-h-[60vh] overflow-y-auto pr-1">{list(all)}</div> : <p className="py-2 text-sm text-muted">Nothing you logged has those words.</p>}
          </>}
        </div>
      </Card>
    </section>
  )
}
/** How much it was the last time. */
const sayOf = (x: Past, hide: boolean): string => {
  const e = x.entry!, much = e.piece ? piecesText(e.piece.n, e.piece.one) : 'Same as last time'
  return hide ? much : !e.kcal && !e.protein ? `${much}, no calories saved` : `${much}, ${Math.round(e.kcal).toLocaleString()} kcal, ${Math.round(e.protein)} g protein`
}

/** You drink milk and you eat a meal (Dan, December 23, 2026), so each has its own list. Shakes are not here: they pick one a day (TodayShake.tsx), and ready-made ones are in MadeShake.tsx. */
function Drinks({ rows }: { rows: ReactNode[] }) {
  const [all, setAll] = useState(false)
  if (!rows.length) return null
  return (
    <section aria-label="Drink it again">
      <SectionTitle>Drink it again</SectionTitle>
      <Card className="py-2!">
        <ul className="divide-y divide-line">{all ? rows : rows.slice(0, FEW)}</ul>
        {rows.length > FEW && <Button variant="ghost" size="sm" block aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</Button>}
      </Card>
    </section>
  )
}

export function Plus({ label, n, open, onClick }: { label: string; n?: number; /** it opens a question under it */ open?: boolean; onClick: () => void }) {
  return <button aria-label={label} aria-expanded={open} onClick={onClick} className={cx('flex size-11 shrink-0 items-center justify-center rounded-full border transition active:scale-95', n ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface2')}>{n ? <span className="flex items-center text-sm font-bold"><Icon name="check" size={16} />{n > 1 && n}</span> : <Icon name="plus" size={20} />}</button>
}
