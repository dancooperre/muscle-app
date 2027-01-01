import { Empty } from '../components/Simple'
import { STEP } from '../lib/simple'
import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import PlanBuilder from '../components/PlanBuilder'
import { TAKEN, namesIn } from '../components/SaveWorkout'
import { Badge, Button, Card, LinkButton, Screen, Why, cx, inputCls } from '../components/ui'
import { NAME_MAX, editable, nameTaken, sameWorkout, typedWeights } from '../lib/myworkouts'
import { emptyDay, exerciseCount, summary, type DDay } from '../lib/plandraft'
import { toast } from '../lib/toast'
import { useGp } from '../lib/useGp'
import { isComplete, useStore } from '../store'
import type { Profile } from '../lib/types'

/** The workouts they made and named: change, save again, rename or delete. */
export default function MyWorkouts() {
  const { profile } = useStore(), [q] = useSearchParams(), id = q.get('edit')
  if (!isComplete(profile)) return <Navigate to="/quiz" replace />
  return id ? <Editor key={id} id={id} p={profile} /> : <List />
}

function List() {
  const nav = useNavigate(), { myWorkouts, setMyWorkouts } = useStore(), [sure, setSure] = useState<string>()
  const list = [...myWorkouts].filter((w) => w.at > 0 || (w.edit && exerciseCount(w.edit) > 0)).sort((a, b) => b.at - a.at)
  const open = (id: string) => nav(`/workouts?edit=${encodeURIComponent(id)}`)
  const make = () => { const d = emptyDay(''); setMyWorkouts((l) => [...l.filter((w) => w.at > 0 || (w.edit && exerciseCount(w.edit) > 0)), { ...d, at: 0, edit: d }]); open(d.id) }
  return (
    <Screen kicker="Saved on this phone" title="My workouts" subtitle="To do one, open Workout and tap its name.">
      {!list.length && STEP.parts && <Empty icon="star" text="Save a workout once, then start it with one tap." />}
      {!list.length && !STEP.parts && <Card><p className="font-semibold">Nothing saved yet</p><p className="mt-1 text-sm text-muted">Make a workout here, or on the Workout tab, and give it a name. After that it is one tap.</p></Card>}
      {list.map((w) => {
        const d = w.at ? w : w.edit!, name = d.name || 'No name yet', n = summary(d)
        return (
          <Card key={w.id}>
            <div className="flex flex-wrap items-center gap-2"><h2 className="min-w-0 break-words text-lg font-bold">{name}</h2>{w.edit && <Badge tone="accent">Changes not saved yet</Badge>}</div>
            <p className="mt-1 text-sm text-muted">{namesIn(d)}. {n.sets} sets.</p>
            {sure === w.id ? (
              <div className="mt-3 space-y-2"><p className="text-sm font-semibold">Delete {name}? Workouts you already did stay in your history.</p>
                <Button block variant="danger" onClick={() => { setMyWorkouts((l) => l.filter((x) => x.id !== w.id)); setSure(undefined); toast(`${name} is deleted.`) }}>Yes, delete it</Button><Button block variant="ghost" onClick={() => setSure(undefined)}>Keep it</Button></div>
            ) : <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="secondary" icon="edit" aria-label={`Edit ${name}`} onClick={() => open(w.id)}>Edit</Button><Button size="sm" variant="ghost" aria-label={`Delete ${name}`} onClick={() => setSure(w.id)}>Delete</Button></div>}
          </Card>
        )
      })}
      <Button block icon="plus" onClick={make}>Make a new workout</Button>
      <LinkButton to="/workout" block>Go to Workout</LinkButton>
      <Why label="What about my weights?">A saved workout keeps the exercises, their order, sets and reps. The weights follow what you lift now, so an old workout never starts you too light.</Why>
    </Screen>
  )
}

function Editor({ id, p }: { id: string; p: Profile }) {
  const nav = useNavigate(), { units, progress, setProgress, myWorkouts, setMyWorkouts } = useStore(), { loadout } = useGp(p)
  const w = myWorkouts.find((x) => x.id === id)
  if (!w) return <Navigate to="/workouts" replace />
  const start = editable(w, progress), d = w.edit ?? start, name = d.name.trim(), taken = nameTaken(myWorkouts, name, id)
  const weights = typedWeights(start, d, loadout), changed = !w.at || d.name !== w.name || !sameWorkout(d, start) || Object.keys(weights).length > 0 || JSON.stringify(d) !== JSON.stringify(start)
  // kept after every change, so nothing is lost when the app closes. It counts only after Save.
  const change = (edit: DDay) => setMyWorkouts((l) => l.map((x) => (x.id === id ? { ...x, edit } : x)))
  const leave = () => nav('/workouts', { replace: true })
  const save = () => {
    for (const [ex, t] of Object.entries(weights)) setProgress(ex, t)
    setMyWorkouts((l) => l.map((x) => (x.id === id ? { ...d, id, name, at: Date.now() } : x)))
    toast(`${name} is saved.`)
    leave()
  }
  const drop = () => { setMyWorkouts((l) => (w.at ? l.map((x) => { if (x.id !== id) return x; const y = { ...x }; delete y.edit; return y }) : l.filter((x) => x.id !== id))); leave() }
  const empty = exerciseCount(d) === 0
  return (
    <Screen kicker="My workouts" title={w.at ? `Edit ${w.name}` : 'New workout'}>
      <Card>
        <label className="block text-sm"><span className="text-muted">Name of this workout</span>
          <input className={cx(inputCls, 'mt-1')} value={d.name} maxLength={NAME_MAX} placeholder="Push day" autoComplete="off" onChange={(e) => change({ ...d, name: e.target.value })} /></label>
        {taken && <p role="status" className="mt-2 text-sm">{TAKEN}</p>}
      </Card>
      <PlanBuilder day={d} units={units} profile={p} onChange={change} />
      <Card tone="hero">
        {(empty || !name) && <p className="mb-3 text-sm">{empty ? 'Add at least one exercise to save it.' : 'Give it a name to save it.'}</p>}
        <Button block size="lg" disabled={empty || !name || taken || !changed} onClick={save}>{w.at ? 'Save the changes' : 'Save this workout'}</Button>
        <Button block variant="ghost" className="mt-2" onClick={changed ? drop : leave}>{changed ? (w.at ? 'Undo my changes' : 'Do not keep it') : 'Back'}</Button>
      </Card>
    </Screen>
  )
}
