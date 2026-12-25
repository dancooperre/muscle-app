import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getExercise } from '../data/exercises'
import { lifts, type DDay } from '../lib/plandraft'
import { NAME_MAX, nameTaken, type SavedWorkout } from '../lib/myworkouts'
import Icon from './Icon'
import { Button, Card, LinkButton, cx, inputCls } from './ui'

export const namesIn = (d: DDay): string => { const l = lifts(d); return `${l.length} ${l.length === 1 ? 'exercise' : 'exercises'}: ${l.slice(0, 3).map((x) => getExercise(x.exId).name).join(', ')}${l.length > 3 ? ' and more' : ''}` }

/** Two workouts with one name would be a guess every time, so a name is used once. */
export const TAKEN = 'You already have a workout with this name. Pick another one.'

function NameForm({ all, onSave, onClose }: { all: SavedWorkout[]; onSave: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(''), n = name.trim(), taken = nameTaken(all, n)
  return (
    <form className="mt-3" onSubmit={(e) => { e.preventDefault(); if (n && !taken) onSave(n) }}>
      <label className="block text-sm font-semibold" htmlFor="workout-name">Name of this workout</label>
      <input id="workout-name" autoFocus className={cx(inputCls, 'mt-1.5')} value={name} maxLength={NAME_MAX} placeholder="Push day" enterKeyHint="done" autoComplete="off" onChange={(e) => setName(e.target.value)} />
      {taken && <p role="status" className="mt-2 text-sm">{TAKEN}</p>}
      <div className="mt-3 flex gap-2"><Button type="submit" className="flex-1" disabled={!n || taken}>Save</Button><Button variant="secondary" className="flex-1" onClick={onClose}>Not now</Button></div>
    </form>
  )
}

/** Name it once and it is one tap from then on. After a change: save it again, or keep both. */
export function SaveWorkout({ all, saved, changed, onNew, onAgain, onUndo }: {
  all: SavedWorkout[]
  /** the saved workout this one was made from */
  saved?: SavedWorkout
  changed?: boolean
  onNew: (name: string) => void
  onAgain?: () => void
  onUndo?: () => void
}) {
  const [naming, setNaming] = useState(false)
  const form = <NameForm all={all} onSave={(n) => { setNaming(false); onNew(n) }} onClose={() => setNaming(false)} />
  if (saved && !changed) return (
    <Card>
      <p className="flex items-center gap-2 font-bold"><Icon name="check" size={18} className="shrink-0 text-accent" /><span className="min-w-0 break-words">Saved as {saved.name}</span></p>
      <p className="mt-1 text-sm text-muted">Change anything above and you can save it again.</p>
      <LinkButton to={`/workouts?edit=${encodeURIComponent(saved.id)}`} size="sm" className="mt-2">Edit name, sets and reps</LinkButton>
    </Card>
  )
  return (
    <Card tone={saved ? 'hero' : 'default'}>
      <h2 className="break-words text-lg font-bold">{saved ? `You changed ${saved.name}` : 'Want to use this workout again?'}</h2>
      {!naming && <p className="mt-1 text-sm text-muted">{saved ? 'Save it for next time, or use the changes only today.' : 'Give it a name. Next time it is one tap, and your weights are up to date.'}</p>}
      {naming ? form : saved ? (
        <div className="mt-3 grid gap-2">
          <Button block onClick={onAgain}>Save the changes</Button>
          <Button block variant="secondary" onClick={() => setNaming(true)}>Save as a new workout</Button>
          <Button block size="sm" variant="ghost" icon="undo" onClick={onUndo}>Undo my changes</Button>
        </div>
      ) : <Button block className="mt-3" variant="secondary" onClick={() => setNaming(true)}>Save this workout</Button>}
    </Card>
  )
}

const FEW = 4
/** Their own workouts on the Workout tab. One tap uses one. */
export function SavedPicks({ list, now, onPick, onUndo }: { list: SavedWorkout[]; now?: string; onPick: (w: SavedWorkout) => void; onUndo?: () => void }) {
  const [all, setAll] = useState(false)
  if (!list.length) return null
  const order = [...list].sort((a, b) => b.at - a.at), few = order.slice(0, FEW), current = order.find((w) => w.id === now)
  const shown = all ? order : current && !few.includes(current) ? [...few, current] : few
  return (
    <Card help="saved">
      <div className="flex flex-wrap items-center justify-between gap-x-3"><h2 className="text-lg font-bold">My workouts</h2><Link to="/workouts" className="inline-flex min-h-11 items-center text-sm font-semibold text-accent">Edit or delete</Link></div>
      <div className="mt-1 space-y-2" role="group" aria-label="My workouts">
        {shown.map((w) => {
          const on = w.id === now
          return (
            <button key={w.id} aria-pressed={on} onClick={() => !on && onPick(w)} className={cx('flex min-h-14 w-full items-center gap-3 rounded-2xl border p-3 text-left transition active:scale-[.99]', on ? 'border-accent bg-accent/15' : 'border-line bg-surface2')}>
              <span aria-hidden className={cx('flex size-6 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-accent bg-accent text-accent-ink' : 'border-muted')}>{on && <Icon name="check" size={14} strokeWidth={3} />}</span>
              <span className="min-w-0 flex-1"><span className="block break-words font-bold">{w.name}</span><span className="mt-0.5 block text-sm text-muted">{namesIn(w)}</span></span>
            </button>
          )
        })}
      </div>
      {!all && shown.length < order.length && <Button variant="ghost" size="sm" className="mt-1" onClick={() => setAll(true)}>Show all {order.length}</Button>}
      {onUndo && <Button variant="ghost" size="sm" icon="undo" className="mt-1" onClick={onUndo}>Undo</Button>}
    </Card>
  )
}
