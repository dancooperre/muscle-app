import { hoursText, MAX_HOURS, needFor } from '../lib/sleep'
import { Button, Chip } from './ui'

/** Hours of sleep: tap the closest number, then half an hour more or less. */
export default function HoursPicker({ value, age, onChange, labelledBy }: { value?: number; age?: number; onChange: (h: number) => void; labelledBy: string }) {
  const min = needFor(age).min, quick = [-2, -1, 0, 1, 2].map((d) => min + d)
  return (
    <div role="group" aria-labelledby={labelledBy}>
      <div className="mt-1 grid grid-cols-5 gap-1.5">{quick.map((h) => <Chip key={h} className="px-0!" on={value === h} aria-label={hoursText(h)} onClick={() => onChange(h)}>{h}</Chip>)}</div>
      {value !== undefined && (
        <div className="mt-2 flex items-center justify-between gap-2">
          <Button size="sm" variant="secondary" aria-label="Half an hour less" disabled={value <= 0} onClick={() => onChange(value - 0.5)}>− ½</Button>
          <p className="font-bold" aria-live="polite">{hoursText(value)}</p>
          <Button size="sm" variant="secondary" aria-label="Half an hour more" disabled={value >= MAX_HOURS} onClick={() => onChange(value + 0.5)}>+ ½</Button>
        </div>
      )}
    </div>
  )
}
