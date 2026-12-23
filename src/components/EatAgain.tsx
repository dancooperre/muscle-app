import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Food } from '../data/foods'
import { againFoods, drinkAgain, eatFood, shakeToday } from '../lib/again'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { totals } from '../lib/shakes'
import { useStore } from '../store'
import { FoodAllergy } from './Allergy'
import FoodSheet from './FoodSheet'
import Icon from './Icon'
import TeenFood from './TeenFood'
import { amountOf, kcalLine, useAdded } from './food'
import { Button, Card, SectionTitle, cx } from './ui'

const FEW = 5
/** Every food they logged before. One tap adds the same amount again, a tap on the name changes it first. */
export default function EatAgain({ p, date, hide }: { p: Profile; date: string; hide?: boolean }) {
  const { food, setFood, units } = useStore()
  const { added, bump } = useAdded(), nav = useNavigate()
  const [all, setAll] = useState(false), [open, setOpen] = useState<Food>()
  const list = againFoods(food, p)
  // rows stay where they are while people tap, or the next tap lands on the wrong food
  const [first] = useState(() => list.map((f) => f.id))
  const rank = (f: Food) => first.indexOf(f.id), rows = [...list].sort((a, b) => rank(a) - rank(b))
  if (!rows.length && !food.favs.length) return null
  const grams = (f: Food) => food.usual[f.id] ?? f.grams
  const add = (f: Food) => { setFood((s) => eatFood(s, date, f, grams(f), p, units)); bump(f.id); toast(`${f.name} added to today.`) }
  return (
    <div data-help="again">
      <SectionTitle>Eat it again</SectionTitle>
      <Card className="py-2!">
        <ul className="divide-y divide-line">{food.favs.map((x) => { const t = totals(shakeToday(x, p)); return (
          <li key={x.id} className="flex items-center gap-2 py-1.5">
            <button className="min-h-14 min-w-0 flex-1 break-words text-left" onClick={() => nav(`/shake?my=${x.id}`)}><span className="block font-semibold">{x.name}</span><span className="block text-sm text-muted">Your shake{!hide && `, ${Math.round(t.kcal).toLocaleString()} kcal, ${Math.round(t.protein)} g protein`}</span></button>
            <Plus name={x.name} n={added[x.id]} onClick={() => { setFood((s) => drinkAgain(s, date, x, p)); bump(x.id); toast(`${x.name} added to today.`) }} />
          </li>
        ) })}{(all ? rows : rows.slice(0, FEW)).map((f) => (
          <li key={f.id} className="flex items-center gap-2 py-1.5">
            <button className="min-h-14 min-w-0 flex-1 break-words text-left" onClick={() => setOpen(f)}><span className="block font-semibold">{f.name}</span><span className="block text-sm text-muted">{amountOf(f, grams(f), units)}{!hide && `, ${kcalLine(f, grams(f))}`}</span><FoodAllergy food={f} /></button>
            <Plus name={f.name} n={added[f.id]} onClick={() => add(f)} />
          </li>
        ))}</ul>
        {rows.length > FEW && <Button variant="ghost" size="sm" block aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</Button>}
      </Card>
      {open && (p.age < 18 ? <TeenFood food={open} p={p} date={date} onClose={() => setOpen(undefined)} /> : <FoodSheet food={open} p={p} date={date} hide={hide} onClose={() => setOpen(undefined)} />)}
    </div>
  )
}

function Plus({ name, n, onClick }: { name: string; n?: number; onClick: () => void }) {
  return <button aria-label={`Add ${name} again`} onClick={onClick} className={cx('flex size-11 shrink-0 items-center justify-center rounded-full border transition active:scale-95', n ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface2')}>{n ? <span className="flex items-center text-sm font-bold"><Icon name="check" size={16} />{n > 1 && n}</span> : <Icon name="plus" size={20} />}</button>
}
