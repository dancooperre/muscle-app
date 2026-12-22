import { DAY_NAMES } from '../lib/plan'
import { Chip } from './ui'

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6]

/** Pick days of the week. Used wherever we ask which days someone is available. */
export default function DayChips({ label, value, onChange, locked = [] }: { label: string; value: number[]; onChange: (d: number[]) => void; locked?: number[] }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(3.75rem,1fr))] gap-2" role="group" aria-label={label}>
      {DAY_NAMES.map((n, d) => (
        <Chip key={n} on={value.includes(d)} disabled={locked.includes(d)} className="min-h-12 px-0! disabled:opacity-40"
          onClick={() => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d].sort((a, b) => a - b))}>{value.includes(d) ? '✓ ' : ''}{n}</Chip>
      ))}
    </div>
  )
}
