import { useState } from 'react'
import { createPortal } from 'react-dom'
import { getExercise } from '../data/exercises'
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
  /** everything they ticked, in the order they ticked it */
  onAdd: (exIds: string[]) => void
}
/** Empty places in a workout someone builds. Tap one, tick as many exercises as they want on one screen, and they all go in (Dan, December 23, 2026). */
export default function Places({ used, gp, loadout, filled = used.length, onAdd }: Props) {
  const [open, setOpen] = useState<number>()
  const [more, setMore] = useState(0)
  const [picked, setPicked] = useState<string[]>([])
  const total = placesFor(filled, more), all = [...used, ...picked]
  // a tick is a yes, so Back keeps them too
  const close = () => { if (picked.length) onAdd(picked); setPicked([]); setOpen(undefined) }
  const flip = (id: string) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id])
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
        <Sheet title="Add exercises" onClose={close}>
          <p className="text-sm text-muted">Tick every exercise you want, from as many muscles as you like. They all go in together.</p>
          <ExerciseFinder gp={gp} loadout={loadout} used={all} locked={used} open first={used[0] ? tabOf(used[used.length - 1]) : undefined} canRemove onChoose={flip} />
          <div className="sticky bottom-0 -mx-4 border-t border-line bg-bg px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
            <p role="status" className="mb-2 text-sm text-muted">{picked.length ? picked.map((id) => getExercise(id).name).join(', ') : 'Nothing ticked yet.'}</p>
            <Button size="lg" block onClick={close}>{picked.length ? `Add ${picked.length} ${picked.length === 1 ? 'exercise' : 'exercises'}` : 'Close'}</Button>
          </div>
        </Sheet>, document.body)}
    </div>
  )
}
