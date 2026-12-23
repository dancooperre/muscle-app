import { useState } from 'react'
import Icon from './Icon'
import { Button, inputCls } from './ui'
import { toast } from '../lib/toast'
import type { Units } from '../lib/types'
import { heightUnit, readHeight, readWeight, showHeight, showWeight, weightUnit } from '../lib/units'

/**
 * Type a body weight or a measurement, in the person's own units. After Save the box closes and shows the number,
 * so nobody has to wonder if it was saved. `onSave` can then go on to the next thing.
 */
export default function BodyInput({ kind, value, hint, units, onSave, id, name, open, focus }: { kind: 'weight' | 'waist' | 'part'; value?: number; hint?: number; units: Units; onSave: (v: number) => void; id: string; /** what it is, for the line that says it is saved */ name: string; /** start with the box open, also when there is a number already */ open?: boolean; focus?: boolean }) {
  const w = kind === 'weight'
  const show = (v: number) => String(w ? showWeight(v, units) : showHeight(v, units))
  const [text, setText] = useState(value === undefined ? '' : show(value))
  const [error, setError] = useState<string>()
  const [editing, setEditing] = useState(open || value === undefined)
  const unit = w ? weightUnit(units) : heightUnit(units)
  const save = () => {
    const n = Number(text.trim().replace(',', '.'))
    const v = w ? readWeight(n, units) : readHeight(n, units)
    if (!text.trim() || !Number.isFinite(n) || (w ? v < 20 || v > 400 : v < (kind === 'waist' ? 30 : 10) || v > 250)) return setError(`Type a number in ${unit}, like ${show(hint ?? (w ? 80 : kind === 'waist' ? 85 : 38))}.`)
    // re-saving the shown number must not lose the exact one
    const kept = value !== undefined && show(value) === String(n) ? value : Math.round(v * 100) / 100
    setError(undefined); setEditing(false); toast(`${name} saved: ${show(kept)} ${unit}`)
    onSave(kept)
  }
  if (!editing && value !== undefined) return (
    <div className="flex min-h-14 items-center gap-3 rounded-2xl border border-accent/60 bg-accent/10 px-4 py-2">
      <Icon name="check" size={22} strokeWidth={3} className="shrink-0 text-accent" />
      <p className="min-w-0 flex-1"><span className="text-xl font-bold tabular-nums">{show(value)} {unit}</span> <span className="text-sm text-muted">saved</span></p>
      <Button size="sm" variant="ghost" aria-label={`Change: ${name}`} onClick={() => { setText(show(value)); setEditing(true) }}>Change</Button>
    </div>
  )
  return (
    <form onSubmit={(e) => { e.preventDefault(); save() }}>
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <input id={id} autoFocus={focus} inputMode="decimal" autoComplete="off" value={text} placeholder={hint === undefined ? '' : show(hint)} aria-describedby={`${id}-msg`} aria-invalid={!!error}
            onChange={(e) => { setText(e.target.value.replace(/[^\d.,]/g, '').slice(0, 6)); setError(undefined) }} className={`${inputCls} pr-12 text-xl font-bold`} />
          <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-muted" aria-hidden>{unit}</span>
        </div>
        <Button type="submit" className="shrink-0" disabled={!text.trim()}>Save</Button>
      </div>
      <p id={`${id}-msg`} role="alert" className="mt-1 text-sm text-danger empty:hidden">{error}</p>
    </form>
  )
}
