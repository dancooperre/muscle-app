import { HOUR_CHOICES, hoursText, MAX_HOURS } from '../lib/sleep'
import { Button, Chip, inputCls } from './ui'

/** One wheel, so any night can be put in to the minute. */
const Part = ({ label, n, value, onPick }: { label: string; n: number; value?: number; onPick: (v: number) => void }) => (
  <label className="text-sm text-muted">{label}<select aria-label={label} className={`${inputCls} mt-1 text-text`} value={value ?? ''} onChange={(e) => onPick(Number(e.target.value))}>{value === undefined && <option value="" disabled>-</option>}{Array.from({ length: n }, (_, i) => <option key={i} value={i}>{i}</option>)}</select></label>
)

/** Hours of sleep: a tap for every half hour from 3 to 12, and the exact hours and minutes below. */
export default function HoursPicker({ value, onChange, labelledBy }: { value?: number; onChange: (h: number) => void; labelledBy: string }) {
  const mins = Math.round((value ?? 0) * 60)
  return (
    <div role="group" aria-labelledby={labelledBy}>
      <div className="mt-1 grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5">{HOUR_CHOICES.map((h) => <Chip key={h} className="px-0!" on={value === h} aria-label={hoursText(h)} onClick={() => onChange(h)}>{h % 1 ? `${Math.floor(h)}½` : h}</Chip>)}</div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Part label="Hours" n={MAX_HOURS + 1} value={value === undefined ? undefined : Math.floor(mins / 60)} onPick={(h) => onChange(Math.min(MAX_HOURS * 60, h * 60 + (mins % 60)) / 60)} />
        <Part label="Minutes" n={60} value={value === undefined ? undefined : mins % 60} onPick={(m) => onChange(Math.min(MAX_HOURS * 60, Math.floor(mins / 60) * 60 + m) / 60)} />
      </div>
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
