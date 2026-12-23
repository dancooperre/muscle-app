import { timeText, type DaySlot } from '../lib/freetime'
import { Chip } from './ui'

/** Free times from their calendar, one tap each. Shorter versions say how long they are. */
export default function TimeChips({ day, list, value, onPick }: { day: string; list: DaySlot[]; value: string; onPick: (s: DaySlot) => void }) {
  if (!list.length || (list.length === 1 && list[0].start === value)) return null
  return (
    <div role="group" aria-label={`Free times for ${day}`} className="mt-1">
      <p className="mb-1.5 text-sm text-muted">Free in your calendar</p>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(5.5rem,1fr))] gap-2">
        {list.map((s) => <Chip key={s.start} on={s.start === value} className="px-2!" onClick={() => onPick(s)}>{timeText(s.start)}{s.mins ? `, ${s.mins} min` : ''}</Chip>)}
      </div>
    </div>
  )
}
