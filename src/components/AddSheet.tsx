import { useState } from 'react'
import { createPortal } from 'react-dom'
import { getExercise } from '../data/exercises'
import { intoRows } from '../lib/grid'
import type { Loadout } from '../lib/loading'
import { KETTLEBELL, tabOf } from '../lib/picker'
import type { GenProfile } from '../lib/program'
import { Sheet } from './food'
import { ExerciseFinder } from './WorkoutPicker'
import { Button } from './ui'

interface Props {
  title: string
  used: string[]
  /** how many exercises the rotation has already */
  have: number
  /** opens on the kettlebell moves, and keeps them in one row in the order they are ticked */
  complex?: boolean
  /** a plain list: no rotations */
  one?: boolean
  gp: GenProfile
  loadout: Loadout
  /** everything they ticked, in the order they ticked it */
  onAdd: (exIds: string[]) => void
  onClose: () => void
}
/** Tick as many exercises as you want on one screen, and they all go in together (Dan, December 23, 2026). */
export default function AddSheet({ title, used, have, complex, one, gp, loadout, onAdd, onClose }: Props) {
  const [picked, setPicked] = useState<string[]>([])
  // a tick is a yes, so Back keeps them too
  const close = () => { if (picked.length) onAdd(picked); onClose() }
  const flip = (id: string) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id])
  const rows = intoRows(picked, have, complex).rows.length
  return createPortal(
    <Sheet title={title} onClose={close}>
      <p className="text-sm text-muted">{complex ? 'Tick 3 to 6 kettlebell moves in the order you want to do them.' : 'Tick every exercise you want, from as many muscles as you like. They all go in together.'}</p>
      <ExerciseFinder gp={gp} loadout={loadout} used={[...used, ...picked]} locked={used} open first={complex ? KETTLEBELL.id : used[0] ? tabOf(used[used.length - 1]) : undefined} canRemove onChoose={flip} />
      <div className="sticky bottom-0 -mx-4 border-t border-line bg-bg px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        <p role="status" className="mb-2 text-sm text-muted">{picked.length ? picked.map((id) => getExercise(id).name).join(', ') : 'Nothing ticked yet.'}{!one && (rows > 1 || (rows && have)) ? ` That is a lot for one rotation, so we make ${rows === 1 ? 'a new one' : `${rows} new ones`}. You can move them after.` : ''}</p>
        <Button size="lg" block onClick={close}>{picked.length ? `Add ${picked.length} ${picked.length === 1 ? 'exercise' : 'exercises'}` : 'Close'}</Button>
      </div>
    </Sheet>, document.body)
}
