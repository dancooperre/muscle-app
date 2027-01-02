import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { buzz } from '../lib/audio'
import { endedKey, proteinKey, tickWorkout, workoutState } from '../lib/byhand'
import { shakeOf } from '../lib/defaultshake'
import { unratedTargets } from '../lib/fix'
import { removeEntry, toggleMeal } from '../lib/food'
import { drinkShake } from '../lib/shakebook'
import { eatPick, flows, followed, menuOf } from '../lib/menu'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { useEat } from '../lib/useEat'
import type { DayPlan } from '../lib/week'
import { useStore } from '../store'
import Icon from './Icon'
import { Card, cx } from './ui'

/** Today's list in the simple layout (Dan, December 30, 2026): a tap on the name opens it, a tap on the box checks it off by hand. */
export default function TickList({ p, day }: { p: Profile; day: DayPlan }) {
  const s = useStore(), { setFood, setPlanner, editBook, setProgress } = s, asked = s.planner.asked
  const { date, day: food, meals, shake, had, target, hide } = useEat(p), menu = followed(s.food), free = flows(menuOf(s.food), day.date)
  const shakes = food.log.filter((x) => x.kind === 'shake'), drank = shakes.length > 0
  const works = day.focus !== 'Rest', work = workoutState(s, day, asked)
  const reached = had.protein >= target.protein, enough = reached || !!asked[proteinKey(date)]
  const shown = free ? meals.filter((m) => food.meals[m.id]) : meals // without a meal plan only what they had
  const rows = shown.length + Number(!free || drank) + Number(works) + Number(!hide)
  const done = meals.filter((m) => food.meals[m.id]).length + Number(drank) + Number(works && work.done) + Number(!hide && enough)

  const tickWork = () => {
    if (work.done && !work.undo) return toast('This workout is saved. Tap its name to see or change it.')
    const r = tickWorkout(s, day, asked, Date.now())
    editBook(() => r.book); setPlanner({ asked: r.asked })
    if (r.ended) for (const [id, t] of Object.entries(unratedTargets(r.ended))) setProgress(id, t)
    toast(work.done ? 'Your workout is open again.' : 'Workout checked off. It counts for this week.')
  }
  const tickProtein = () => {
    if (reached) return toast('You reached it with what you logged today.')
    const { [proteinKey(date)]: was, ...rest } = asked
    setPlanner({ asked: was ? rest : { ...asked, [proteinKey(date)]: date } })
  }
  return (
    <Card help="list">
      <div className="flex items-baseline justify-between"><h2 className="font-bold">Today's list</h2>{rows > 0 && <p className="text-sm text-muted">{done} of {rows} done</p>}</div>
      {rows > 0 && <p className="text-sm text-muted">Tap a name to open it. Tap the box to check it off.</p>}
      <ul className="mt-1 divide-y divide-line">
        {works && <Row name={day.label ?? `${day.focus} workout`} on={work.done} onTick={tickWork} to={work.done && (day.doneBy || asked[endedKey(date)]) ? '/history' : '/workout'} />}
        {shown.map((m) => {
          const mine = food.meals[m.id], x = menu.days[date]?.[m.id], what = mine?.what ?? (mine ? undefined : x?.name)
          return <Row key={m.id} name={what ? `${m.name}: ${what}` : m.name} on={!!mine} to={mine?.what ? '/eat' : x ? `/meals?r=${x.id}` : `/meal?slot=${m.id}`}
            onTick={() => setFood((f) => (!mine && x ? eatPick(f, date, m, x, p, Date.now()) : toggleMeal(f, date, m, Date.now())))} />
        })}
        {(!free || drank) && <Row name={`Shake: ${shakes[0]?.name ?? shake.name}`} on={drank} to={drank ? '/eat' : shakeOf(s.food, shake.from, p) ? `/shake?my=${shake.from}` : '/shake'}
          onTick={() => setFood((f) => (drank ? removeEntry(f, date, shakes[0].id) : drinkShake(f, p, date, { id: shake.from, name: shake.name, amounts: shake.amounts })))} />}
        {free && <li><Link to="/meal" className="flex min-h-12 items-center gap-3 py-2"><Icon name="plus" size={20} className="text-accent" /><span className="min-w-0 flex-1 font-semibold">Log a meal</span><Icon name="chevron" size={18} className="shrink-0 text-muted" /></Link></li>}
        {!hide && <Row name="Protein goal" on={enough} onTick={tickProtein} to="/eat" note={`${Math.round(had.protein)} of ${target.protein} g`} />}
      </ul>
    </Card>
  )
}

function Row({ name, on, onTick, to, note }: { name: string; on: boolean; onTick: () => void; to: string; note?: ReactNode }) {
  const [fresh, setFresh] = useState(false) // the check pops in for a tap, not each time the page opens
  const tap = () => { setFresh(true); if (!on) buzz(20); onTick() }
  return (
    <li className="flex items-center">
      <button type="button" role="checkbox" aria-checked={on} aria-label={`${name}, done`} onClick={tap} className="-ml-2.5 flex size-12 shrink-0 items-center justify-center">
        <span aria-hidden className={cx('flex size-7 items-center justify-center rounded-lg border-2', on ? 'border-accent bg-accent text-accent-ink' : 'border-muted')}>{on && <Icon name="check" size={18} className={fresh ? 'tick' : undefined} />}</span>
      </button>
      <Link to={to} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 py-2 pl-1"><span className="min-w-0 flex-1 font-semibold">{name}</span>{note && <span className="text-sm text-muted">{note}</span>}<Icon name="chevron" size={18} className="shrink-0 text-muted" /></Link>
    </li>
  )
}
