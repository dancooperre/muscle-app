import { HOUR_CHOICES, hoursText, MAX_HOURS } from '../lib/sleep'
import { Button, Chip } from './ui'

/** Hours of sleep: every half hour from 3 to 12, and the buttons below for less or more. */
export default function HoursPicker({ value, onChange, labelledBy }: { value?: number; onChange: (h: number) => void; labelledBy: string }) {
  return (
    <div role="group" aria-labelledby={labelledBy}>
      <div className="mt-1 grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5">{HOUR_CHOICES.map((h) => <Chip key={h} className="px-0!" on={value === h} aria-label={hoursText(h)} onClick={() => onChange(h)}>{h % 1 ? `${Math.floor(h)}½` : h}</Chip>)}</div>
      {value !== undefined && (
        <div className="mt-2 flex items-center justify-between gap-2">
          <Button size="sm" variant="secondary" aria-label="Half an hour less" disabled={value <= 0} onClick={() => onChange(Math.max(0, value - 0.5))}>− ½</Button>
          <p className="font-bold" aria-live="polite">{hoursText(value)}</p>
          <Button size="sm" variant="secondary" aria-label="Half an hour more" disabled={value >= MAX_HOURS} onClick={() => onChange(Math.min(MAX_HOURS, value + 0.5))}>+ ½</Button>
        </div>
      )}
    </div>
  )
}
