import { Link } from 'react-router-dom'
import { removeEntry, toggleMeal } from '../lib/food'
import { drinkShake } from '../lib/shakebook'
import type { Profile } from '../lib/types'
import { useEat } from '../lib/useEat'
import type { DayPlan } from '../lib/week'
import { useStore } from '../store'
import Icon from './Icon'
import { Card, cx } from './ui'

/** Everything for today in one list: the workout, each meal, the shake and protein. The same ticks as on the Eat tab. */
export default function TodayList({ p, day }: { p: Profile; day: DayPlan }) {
  const setFood = useStore((s) => s.setFood), session = useStore((s) => s.sessions[day.date])
  const { date, day: food, meals, shake, had, target, hide } = useEat(p)
  const shakes = food.log.filter((x) => x.kind === 'shake')
  const trained = !!session?.finishedAt || !!day.doneBy, enough = had.protein >= target.protein
  const rows = meals.length + 1 + (day.focus !== 'Rest' ? 1 : 0) + (hide ? 0 : 1)
  const done = meals.filter((m) => food.meals[m.id]).length + Number(shakes.length > 0) + Number(day.focus !== 'Rest' && trained) + Number(!hide && enough)
  return (
    <Card help="list">
      <div className="flex items-baseline justify-between"><h2 className="font-bold">Today's list</h2><p className="text-sm text-muted">{done} of {rows} done</p></div>
      <ul className="mt-1 divide-y divide-line">
        {day.focus !== 'Rest' && <li><Link to="/workout" className={ROW}><Box on={trained} /><span className="flex-1 font-semibold">{day.label ?? `${day.focus} workout`}<span className="sr-only">{trained ? ', done' : ', not done yet'}</span></span><Icon name="chevron" size={18} className="text-muted" /></Link></li>}
        {meals.map((m) => { const on = !!food.meals[m.id]; return <li key={m.id}><button aria-pressed={on} className={ROW} onClick={() => setFood((f) => toggleMeal(f, date, m, Date.now()))}><Box on={on} /><span className="flex-1 font-semibold">{m.name}</span></button></li> })}
        <li><button aria-pressed={shakes.length > 0} className={ROW} onClick={() => setFood((f) => (shakes.length ? removeEntry(f, date, shakes[0].id) : drinkShake(f, p, date, { id: shake.from, name: shake.name, amounts: shake.amounts })))}><Box on={shakes.length > 0} /><span className="flex-1 font-semibold">Shake: {shakes[0]?.name ?? shake.name}</span></button></li>
        {!hide && <li className={ROW}><Box on={enough} /><span className="flex-1 font-semibold">Protein goal<span className="sr-only">{enough ? ', reached' : ''}</span></span><span className="text-sm text-muted">{Math.round(had.protein)} of {target.protein} g</span></li>}
      </ul>
    </Card>
  )
}
const ROW = 'flex min-h-12 w-full items-center gap-3 py-2 text-left'
const Box = ({ on }: { on: boolean }) => <span aria-hidden className={cx('flex size-6 shrink-0 items-center justify-center rounded-lg border-2', on ? 'border-accent bg-accent text-accent-ink' : 'border-muted')}>{on && <Icon name="check" size={16} />}</span>
