import type { FoodEntry } from '../lib/food'
import Icon from './Icon'
import { Button, Card } from './ui'

interface Props { shakes: FoodEntry[]; had: { kcal: number; protein: number }; target: { kcal: number; protein: number }; hide: boolean; note?: string; onUndo: () => void; onAnother: () => void }

/** After "I drank this": what it added, where the day is now, and another one if they want. */
export default function DrankCard({ shakes, had, target, hide, note, onUndo, onAnother }: Props) {
  const last = shakes[shakes.length - 1]
  if (!last) return null
  const row = (label: string, now: number, plus: number, max: number, unit: string) => (
    <div><div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm"><span className="font-semibold">{label} <span className="text-accent">+{plus.toLocaleString()}{unit}</span></span><span className="tabular-nums text-muted">{Math.round(now).toLocaleString()} of {Math.round(max).toLocaleString()}{unit}</span></div>
      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-surface2"><div className="h-full rounded-full bg-accent transition-[width] duration-700" style={{ width: `${Math.min(100, max ? (now / max) * 100 : 0)}%` }} /></div></div>
  )
  return (
    <Card className="rise border-accent/60!">
      <div role="status">
        <p className="flex items-center gap-2 font-bold"><span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-accent-ink"><Icon name="check" size={16} strokeWidth={3} /></span>{shakes.length > 1 ? `${shakes.length} shakes today` : 'You drank your shake'}</p>
        {note && <p className="mt-2 text-sm">{note}</p>}
      </div>
      {!hide && <div className="mt-3 space-y-3">{row('Calories', had.kcal, last.kcal, target.kcal, '')}{row('Protein', had.protein, last.protein, target.protein, ' g')}</div>}
      <p className="mt-4 text-sm font-semibold">Want to drink another one?</p>
      <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2"><Button variant="secondary" icon="plus" onClick={onAnother}>Make another</Button><Button variant="ghost" icon="undo" onClick={onUndo}>Undo the last one</Button></div>
    </Card>
  )
}
