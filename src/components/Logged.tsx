import { useState } from 'react'
import { removeEntry, type FoodEntry } from '../lib/food'
import { changePieces, pieceOf, piecesText, stepPiece } from '../lib/pieces'
import { withText } from '../lib/addons'
import { isComplete, useStore } from '../store'
import Icon from './Icon'
import { AddOnSheet } from './AddOns'
import { Button, IconButton } from './ui'

/** Something they logged. Too much or too little? Minus and plus change it, the X takes it off, and the day follows at once. */
export default function Logged({ x, date, hide }: { x: FoodEntry; date: string; hide: boolean }) {
  const { food, setFood, profile } = useStore(), [adds, setAdds] = useState(false), p = pieceOf(x), unknown = !x.adds?.length && !!x.food && !!food.products.find((f) => f.id === x.food)?.noKcal
  const to = (n: number) => setFood((f) => changePieces(f, date, x.id, n))
  return (
    <li className="py-2">
      <div className="flex items-start gap-3">
        <p className="min-w-0 flex-1 break-words font-semibold">{p.of}{!!x.adds?.length && <span className="block text-sm font-normal">{withText(x.adds)}</span>}{!hide && <span className="block text-sm font-normal text-muted">{unknown ? 'Calories not known, so not counted' : `${x.kcal.toLocaleString()} kcal, ${x.protein} g protein`}</span>}</p>
        <button aria-label={`Remove ${x.name}`} className="flex size-11 shrink-0 items-center justify-center text-muted" onClick={() => setFood((f) => removeEntry(f, date, x.id))}><Icon name="x" size={18} /></button>
      </div>
      <div role="group" aria-label={`How much ${p.of}`} className="flex items-center gap-2">
        <IconButton icon="minus" label={p.n <= 0.27 ? `Remove the last of ${p.of}` : `Less ${p.of}`} onClick={() => to(stepPiece(p.n, false))} />
        <span aria-live="polite" className="min-w-0 break-words text-sm font-semibold">{piecesText(p.n, p.one)}</span>
        <IconButton icon="plus" label={`More ${p.of}`} disabled={p.n >= 99} onClick={() => to(stepPiece(p.n, true))} />
      </div>
      {x.kind !== 'shake' && isComplete(profile) && <Button size="sm" variant="ghost" icon={x.adds?.length ? 'edit' : 'plus'} aria-label={`Toppings and add-ons for ${p.of}`} onClick={() => setAdds(true)}>{x.adds?.length ? 'Change what was on it' : 'Add toppings'}</Button>}
      {adds && isComplete(profile) && <AddOnSheet x={x} date={date} p={profile} hide={hide} onClose={() => setAdds(false)} />}
    </li>
  )
}
