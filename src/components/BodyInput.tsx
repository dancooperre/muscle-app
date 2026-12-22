import { useState } from 'react'
import { Button, inputCls } from './ui'
import type { Units } from '../lib/types'
import { heightUnit, readHeight, readWeight, showHeight, showWeight, weightUnit } from '../lib/units'

/** Type a body weight or a waist measurement, in the person's own units. */
export default function BodyInput({ kind, value, hint, units, onSave, id }: { kind: 'weight' | 'waist' | 'part'; value?: number; hint?: number; units: Units; onSave: (v: number) => void; id: string }) {
  const w = kind === 'weight'
  const show = (v: number) => String(w ? showWeight(v, units) : showHeight(v, units))
  const [text, setText] = useState(value === undefined ? '' : show(value))
  const [error, setError] = useState<string>()
  const [saved, setSaved] = useState(false)
  const unit = w ? weightUnit(units) : heightUnit(units)
  const save = () => {
    const n = Number(text.trim().replace(',', '.'))
    const v = w ? readWeight(n, units) : readHeight(n, units)
    if (!text.trim() || !Number.isFinite(n) || (w ? v < 20 || v > 400 : v < (kind === 'waist' ? 30 : 10) || v > 250)) return setError(`Type a number in ${unit}, like ${show(hint ?? (w ? 80 : kind === 'waist' ? 85 : 38))}.`)
    // re-saving the shown number must not lose the exact one
    onSave(value !== undefined && show(value) === String(n) ? value : Math.round(v * 100) / 100)
    setError(undefined); setSaved(true)
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); save() }}>
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <input id={id} inputMode="decimal" autoComplete="off" value={text} placeholder={hint === undefined ? '' : show(hint)} aria-describedby={`${id}-msg`} aria-invalid={!!error}
            onChange={(e) => { setText(e.target.value.replace(/[^\d.,]/g, '').slice(0, 6)); setSaved(false); setError(undefined) }} className={`${inputCls} pr-12 text-xl font-bold`} />
          <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-muted" aria-hidden>{unit}</span>
        </div>
        <Button type="submit" className="shrink-0" disabled={!text.trim()}>Save</Button>
      </div>
      <p id={`${id}-msg`} role="status" className={error ? 'mt-1 text-sm text-danger' : 'mt-1 text-sm text-accent'}>{error ?? (saved ? 'Saved' : '')}</p>
    </form>
  )
}
