import { useMemo, useState } from 'react'
import { EXERCISES, getExercise, repUnit } from '../data/exercises'
import { readWeight, weightUnit } from '../lib/units'
import type { Units } from '../lib/types'
import { Button, inputCls } from './ui'

export interface LiftEntry { exId: string; sets: string; reps: string; weight: string }
/** Typed rows to real sets. Rows without reps are left out. */
export const entriesToSets = (list: LiftEntry[], units: Units) =>
  list.map((e) => {
    const n = Math.min(20, Math.max(1, Math.round(Number(e.sets) || 1))), reps = Math.round(Number(e.reps)), w = Number(e.weight.replace(',', '.'))
    const kg = Number.isFinite(w) && w > 0 && w < 2000 ? Math.round(readWeight(w, units) * 1000) / 1000 : 0
    return { exId: e.exId, sets: reps >= 1 && reps <= 1000 ? Array.from({ length: n }, () => ({ reps, kg })) : [] }
  }).filter((e) => e.sets.length > 0)

/** Optional: which exercises, how many sets and how heavy. */
export default function LiftSets({ units, value, onChange }: { units: Units; value: LiftEntry[]; onChange: (v: LiftEntry[]) => void }) {
  const [q, setQ] = useState('')
  const found = useMemo(() => {
    const t = q.trim().toLowerCase()
    return t.length < 2 ? [] : EXERCISES.filter((e) => e.name.toLowerCase().includes(t) && !value.some((v) => v.exId === e.id)).slice(0, 6)
  }, [q, value])
  const patch = (i: number, p: Partial<LiftEntry>) => onChange(value.map((v, k) => (k === i ? { ...v, ...p } : v)))
  const num = `${inputCls} min-h-11! px-2! text-center`
  return (
    <div className="mt-3 space-y-3">
      {value.map((v, i) => {
        const name = getExercise(v.exId).name
        return (
          <div key={v.exId} className="rounded-2xl bg-surface2 p-3">
            <div className="flex items-center justify-between gap-2"><p className="min-w-0 font-semibold">{name}</p><Button size="sm" variant="ghost" aria-label={`Remove ${name}`} onClick={() => onChange(value.filter((_, k) => k !== i))}>Remove</Button></div>
            <div className="mt-1 grid grid-cols-3 gap-2 text-xs text-muted">
              <label>Sets<input inputMode="numeric" className={num} value={v.sets} onChange={(e) => patch(i, { sets: e.target.value.replace(/\D/g, '').slice(0, 2) })} aria-label={`${name} sets`} /></label>
              <label>{repUnit(v.exId) === 'sec' ? 'Seconds' : 'Reps'}<input inputMode="numeric" className={num} value={v.reps} onChange={(e) => patch(i, { reps: e.target.value.replace(/\D/g, '').slice(0, 3) })} aria-label={`${name} reps`} /></label>
              <label>Weight ({weightUnit(units)})<input inputMode="decimal" className={num} value={v.weight} onChange={(e) => patch(i, { weight: e.target.value.slice(0, 6) })} aria-label={`${name} weight`} /></label>
            </div>
          </div>
        )
      })}
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search an exercise to add" aria-label="Search an exercise to add" className={inputCls} />
      {found.map((e) => <Button key={e.id} block size="sm" variant="secondary" className="justify-start!" icon="plus" onClick={() => { onChange([...value, { exId: e.id, sets: '3', reps: '8', weight: '' }]); setQ('') }}>{e.name}</Button>)}
    </div>
  )
}
