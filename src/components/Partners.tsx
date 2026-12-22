import { useState } from 'react'
import { ME, MAX_CREW } from '../lib/crew'
import type { SessionLog } from '../lib/session'
import { Button } from './ui'

/** "Someone left" and "Someone joined". Logged sets always stay. */
export default function Partners({ session, onJoin, onLeave }: { session: SessionLog; onJoin: (name: string) => void; onLeave: (id: string) => void }) {
  const [open, setOpen] = useState<'left' | 'joined' | undefined>()
  const [name, setName] = useState('')
  const others = (session.crew?.people ?? []).filter((p) => p.id !== ME)
  const join = () => { onJoin(name); setName(''); setOpen(undefined) }
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        {others.length > 0 && <Button size="sm" variant="secondary" className="flex-1 px-2!" aria-expanded={open === 'left'} onClick={() => setOpen(open === 'left' ? undefined : 'left')}>Someone left</Button>}
        {others.length < MAX_CREW - 1 && <Button size="sm" variant="secondary" className="flex-1 px-2!" aria-expanded={open === 'joined'} onClick={() => setOpen(open === 'joined' ? undefined : 'joined')}>Someone joined</Button>}
      </div>
      {open === 'left' && (
        <div className="rounded-2xl bg-surface2 p-3">
          <p className="text-sm font-semibold">Who left?</p>
          <div className="mt-2 flex flex-wrap gap-2">{others.map((p) => <Button key={p.id} size="sm" variant="secondary" onClick={() => { onLeave(p.id); setOpen(undefined) }}>{p.name}</Button>)}</div>
        </div>
      )}
      {open === 'joined' && (
        <form className="rounded-2xl bg-surface2 p-3" onSubmit={(e) => { e.preventDefault(); join() }}>
          <label className="text-sm font-semibold">First name (optional)
            <input value={name} maxLength={20} autoComplete="off" onChange={(e) => setName(e.target.value)} className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-base font-normal" /></label>
          <p className="mt-1 text-xs text-muted">Stays on this phone. They start with the round you are on.</p>
          <Button size="sm" block className="mt-2" type="submit">Add them</Button>
        </form>
      )}
    </div>
  )
}
