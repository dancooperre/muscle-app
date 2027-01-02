import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Meal as Slot } from '../lib/food'
import { menuDates, menuOf, pickOf, portionFor, setPick, tidy } from '../lib/menu'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { useMenu } from '../lib/useMenu'
import { useStore } from '../store'
import { Sheet } from './food'
import PickDish from './PickDish'
import { Button } from './ui'

/** Change one meal of today (Dan, January 2, 2027): something else they already had, or another meal from the list. The plan and the shopping list follow. */
export default function ChangeMeal({ p, date, slot, hide, onClose }: { p: Profile; date: string; slot: Slot; hide: boolean; onClose: () => void }) {
  const nav = useNavigate(), now = menuOf(useStore((s) => s.food)).days[date]?.[slot.id], [pick, setPicking] = useState(false)
  const { days, menu, ask, save } = useMenu(p, menuDates(date, false)), week = ask(), day = days.find((d) => d.date === date), name = slot.name.toLowerCase()
  if (pick && week && day) return (
    <PickDish ask={week} day={day} slot={slot} now={now} name={`Today, ${name}`} hide={hide} onClose={onClose}
      onPick={(m) => { save(setPick(menu, date, slot.id, pickOf(m, portionFor(m, slot, p), { mine: true }), m.serves)); toast(`${slot.name} is now ${m.name}.`); onClose() }}
      onServings={(n) => save(tidy({ ...menu, days: { ...menu.days, [date]: { ...menu.days[date], [slot.id]: { ...now!, n } } } }))}
      onEmpty={() => { save(setPick(menu, date, slot.id, undefined)); onClose() }} />
  )
  return (
    <Sheet title={`Change ${name}`} onClose={onClose}>
      {now && <p className="text-sm">Your plan has {now.name}. Your shopping list follows what you change.</p>}
      <Button block variant="primary" onClick={() => { void nav(`/meal?slot=${slot.id}`) }}>I had something else</Button>
      <Button block variant="secondary" disabled={!week} onClick={() => setPicking(true)}>Pick another meal</Button>
    </Sheet>
  )
}
