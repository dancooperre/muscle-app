import { useState } from 'react'
import { createPortal } from 'react-dom'
import type { Loadout } from '../lib/loading'
import type { GenProfile } from '../lib/program'
import { PLACES, placesFor, tabOf } from '../lib/picker'
import { Sheet } from './food'
import { ExerciseFinder } from './WorkoutPicker'
import { Button } from './ui'

interface Props {
  used: string[]
  gp: GenProfile
  loadout: Loadout
  /** the big number in front of the first empty place, when the filled rows above are counted differently */
  filled?: number
  onAdd: (exId: string) => void
}
/** Empty places in a workout someone builds. Tap one, search, and the exercise goes in. */
export default function Places({ used, gp, loadout, filled = used.length, onAdd }: Props) {
  const [open, setOpen] = useState<number>()
  const [more, setMore] = useState(0)
  const total = placesFor(filled, more), close = () => setOpen(undefined)
  return (
    <div data-help="places">
      <ul className="space-y-2">
        {Array.from({ length: total - filled }, (_, i) => filled + i + 1).map((n) => (
          <li key={n}>
            <button onClick={() => setOpen(n)} aria-label={`Place ${n}, empty. Add an exercise`} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 border-dashed border-line px-3 text-left transition active:scale-[.99]">
              <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface2 text-sm font-bold tabular-nums text-muted">{n}</span>
              <span className="min-w-0 flex-1 text-muted">Empty place</span>
              <span aria-hidden className="text-sm font-semibold text-accent">+ Add</span>
            </button>
          </li>
        ))}
      </ul>
      <Button size="sm" variant="ghost" icon="plus" onClick={() => setMore(total + 1 - PLACES)}>One more place</Button>
      {open !== undefined && createPortal(
        <Sheet title={`Exercise ${open}`} onClose={close}>
          <p className="text-sm text-muted">Search by name, muscle or equipment, or tap a muscle to see the best ones first.</p>
          <ExerciseFinder gp={gp} loadout={loadout} used={used} open first={used[0] ? tabOf(used[used.length - 1]) : undefined} canRemove={false} onChoose={(id) => { onAdd(id); close() }} />
        </Sheet>, document.body)}
    </div>
  )
}
