import { useState } from 'react'
import { Button, Card, inputCls } from './ui'

/** Give the shake a name, and next time it is one tap with their own amounts filled in. */
export default function NameShake({ taken, onSave, onClose }: { /** names they already use */ taken: string[]; onSave: (name: string) => void; onClose?: () => void }) {
  const [name, setName] = useState(''), n = name.trim(), same = taken.some((x) => x.toLowerCase() === n.toLowerCase())
  return (
    <Card className="border-accent/60!">
      <form onSubmit={(e) => { e.preventDefault(); if (n) onSave(n) }}>
        <label className="font-bold" htmlFor="shake-name">Name this shake</label>
        <p className="mt-1 text-sm">Next time you tap its name, and everything you put in is filled in already.</p>
        <input id="shake-name" className={`${inputCls} mt-3`} value={name} maxLength={40} placeholder="Morning shake" enterKeyHint="done" autoComplete="off" onChange={(e) => setName(e.target.value)} />
        {same && <p role="status" className="mt-2 text-sm text-muted">You have one called that. Saving gives it these amounts.</p>}
        <div className="mt-3 flex gap-2"><Button type="submit" className="flex-1" disabled={!n}>Save</Button>{onClose && <Button type="button" variant="secondary" className="flex-1" onClick={onClose}>Not now</Button>}</div>
      </form>
    </Card>
  )
}
