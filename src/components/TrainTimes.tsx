import { toggleExclusive } from '../lib/reminders'
import { TRAIN_TIMES } from '../lib/traintimes'
import type { TrainTime } from '../lib/types'
import { useStore } from '../store'
import { Chip } from './ui'

/** The parts of the day they like to train. Saved at every tap. With nothing ticked, any time is fine. */
export default function TrainTimes() {
  const { profile, setAnswer } = useStore()
  const value = profile.trainTimes ?? ['any']
  const tap = (v: TrainTime) => { const next = toggleExclusive(value, v, 'any'); setAnswer('trainTimes', next.length ? next : ['any']) }
  return (
    <div role="group" aria-label="When do you like to work out?">
      <p className="mb-1.5 text-sm font-semibold">When do you like to work out?</p>
      <div className="flex flex-wrap gap-2">
        {TRAIN_TIMES.map((o) => <Chip key={o.value} on={value.includes(o.value)} onClick={() => tap(o.value)}>{o.label}</Chip>)}
      </div>
    </div>
  )
}
