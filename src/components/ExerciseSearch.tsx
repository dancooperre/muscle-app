import { useMemo, useState } from 'react'
import { VISITOR, VISITOR_LOADOUT } from '../lib/browse'
import { findExercises } from '../lib/picker'
import { Button, inputCls } from './ui'

/** Type a name, a nickname or a muscle, and tap the exercise. */
export default function ExerciseSearch({ used, label, onPick }: { used: readonly string[]; label: string; onPick: (id: string) => void }) {
  const [q, setQ] = useState('')
  const found = useMemo(() => (q.trim().length < 2 ? [] : findExercises(q, VISITOR, VISITOR_LOADOUT).filter((e) => !used.includes(e.id))), [q, used])
  return (
    <div className="space-y-2">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={label} aria-label={label} className={inputCls} />
      {found.length > 0 && <div className="grid max-h-80 gap-2 overflow-y-auto">{found.map((e) => <Button key={e.id} block size="sm" variant="secondary" className="justify-start! text-left" icon="plus" onClick={() => { onPick(e.id); setQ('') }}>{e.name}</Button>)}</div>}
      {q.trim().length >= 2 && !found.length && <p role="status" className="text-sm text-muted">Nothing found. Try a shorter word.</p>}
    </div>
  )
}
