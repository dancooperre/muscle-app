import { toast } from '../lib/toast'
import { useState } from 'react'
import { useStore } from '../store'
import { ACTIVITY_LABEL } from '../lib/plan'
import { addDays, ymd, type DayPlan, type Feel, type LiftLog } from '../lib/week'
import { groupsOfFocus, groupsOfMuscles } from '../lib/restdays'
import type { Muscle } from '../data/exercises'
import { getExercise } from '../data/exercises'
import { rangeFor } from '../lib/program'
import { targetFromLog } from '../lib/fix'
import LiftSets, { entriesToSets, type LiftEntry } from './LiftSets'
import { Button, Card, Chip, Why, inputCls } from './ui'

const FEELS: { v: Feel; label: string; hint: string }[] = [
  { v: 'fresh', label: 'Fresh', hint: 'Easy, could do more' },
  { v: 'okay', label: 'Okay', hint: 'A normal effort' },
  { v: 'spent', label: 'Spent', hint: 'Hard, a note only' },
]
const TRAINED = ['Full body', 'Upper', 'Lower', 'Push', 'Pull', 'Legs'] as const
const MUSCLES: Muscle[] = ['chest', 'shoulders', 'triceps', 'lats', 'upper back', 'biceps', 'quads', 'hamstrings', 'glutes', 'calves', 'core']
const LIFTING = 'Lifting'

/** Log a workout or sport done outside the app. `days` is this week's plan, `lifting` opens it on Lifting. */
export default function ActivityLogCard({ days, lifting, onSaved }: { days: DayPlan[]; lifting?: boolean; onSaved?: () => void }) {
  const { profile, logs, units, addLog, removeLog, moveWorkout, setProgress } = useStore()
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
  const mine = (profile.activeNow ? profile.activities ?? [] : []).filter((a) => a !== 'lifting').map((a) => cap(a === 'other' && profile.activityOther ? profile.activityOther : ACTIVITY_LABEL[a]))
  const options = [...new Set([LIFTING, ...mine, 'Running', 'Sports', 'Other'])]
  const [activity, setActivity] = useState(lifting ? LIFTING : mine[0] ?? LIFTING)
  const [other, setOther] = useState('')
  const [mins, setMins] = useState('')
  const [when, setWhen] = useState<0 | 1>(0)
  const [feel, setFeel] = useState<Feel | null>(null)
  const [what, setWhat] = useState<(typeof TRAINED)[number] | 'muscles' | undefined>()
  const [muscles, setMuscles] = useState<Muscle[]>([])
  const [more, setMore] = useState(false)
  const [entries, setEntries] = useState<LiftEntry[]>([])
  const [count, setCount] = useState<'yes' | 'move' | 'both' | undefined>()
  const [saved, setSaved] = useState('')

  const isLift = activity === LIFTING
  const date = ymd(addDays(new Date(), -when))
  const planned = days.find((d) => d.date === date && d.focus !== 'Rest' && !d.doneBy)
  const today = ymd(new Date())
  const free = planned && days.find((d) => d.date > date && d.date >= today && d.focus === 'Rest' && !d.off && !d.busy)
  const trained = what === 'muscles' ? muscles.length > 0 : !!what
  const ready = !!feel && (!isLift || (trained && (!planned || !!count))) && (activity !== 'Other' || !!other.trim())
  const recent = logs.filter((l) => days.some((d) => d.date === l.date)).slice(-4).reverse()

  const save = () => {
    if (!ready || !feel) return
    const m = Number(mins)
    let lift: LiftLog | undefined
    if (isLift) {
      const sets = entriesToSets(entries, units)
      lift = {
        what: what === 'muscles' ? cap(muscles.join(', ')) : what!, groups: what === 'muscles' ? groupsOfMuscles(muscles) : groupsOfFocus(what!),
        ...(planned && count === 'yes' ? { counts: true } : {}), ...(sets.length ? { exercises: sets } : {}),
      }
      for (const e of sets) { const t = targetFromLog(e.exId, e.sets, rangeFor(getExercise(e.exId))); if (t) setProgress(e.exId, t) }
    }
    addLog({ date, activity: activity === 'Other' ? other.trim().slice(0, 40) : activity, ...(m > 0 ? { mins: Math.round(m) } : {}), feel, adjust: false, ...(lift ? { lift } : {}) })
    if (lift && planned && count === 'move' && free) moveWorkout(date, free.date)
    const text = (lift && planned && count === 'yes' ? 'Saved. Today’s planned workout is marked done.'.replace('Today’s', when ? 'Yesterday’s' : 'Today’s')
      : lift && count === 'move' && free ? `Saved. The planned workout moved to ${free.name}.`
      : feel === 'spent' ? 'Saved. Your plan is unchanged. If you want today’s plan to change, tap “I’m spent today”.' : 'Saved.')
    setSaved(text); toast(text)
    setFeel(null); setMins(''); setEntries([]); setCount(undefined); setWhat(undefined); setMuscles([]); setMore(false)
    onSaved?.()
  }

  return (
    <Card>
      <h2 className="text-lg font-bold">Log a workout or sport</h2>
      {saved ? <div className="mt-3 rounded-2xl border border-accent/60 bg-accent/10 p-3"><p className="text-sm font-semibold">{saved}</p><Button size="sm" variant="secondary" className="mt-2" icon="plus" onClick={() => setSaved('')}>Log something else</Button></div> : <>
      <p className="mt-1 text-sm text-muted">Did something outside this plan? Add it here.</p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Activity">
        {options.map((o) => <Chip key={o} on={activity === o} onClick={() => { setActivity(o) }}>{o}</Chip>)}
      </div>
      {activity === 'Other' && <input value={other} onChange={(e) => setOther(e.target.value)} placeholder="What did you do?" aria-label="What did you do?" className={`${inputCls} mt-3`} />}
      {isLift && (
        <div className="mt-4">
          <p className="text-sm font-semibold">What did you train?</p>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="What did you train?">
            {TRAINED.map((t) => <Chip key={t} on={what === t} onClick={() => setWhat(t)}>{t}</Chip>)}
            <Chip on={what === 'muscles'} onClick={() => setWhat('muscles')}>Pick muscles</Chip>
          </div>
          {what === 'muscles' && <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Muscles">{MUSCLES.map((m) => <Chip key={m} on={muscles.includes(m)} onClick={() => setMuscles(muscles.includes(m) ? muscles.filter((x) => x !== m) : [...muscles, m])}>{cap(m)}</Chip>)}</div>}
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Day">
          <Chip on={when === 0} onClick={() => setWhen(0)}>Today</Chip>
          <Chip on={when === 1} onClick={() => setWhen(1)}>Yesterday</Chip>
        </div>
        <input inputMode="numeric" value={mins} onChange={(e) => setMins(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder="min" aria-label="Minutes" className={`${inputCls} min-h-11! w-20! px-3!`} />
      </div>
      <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(4.9rem,1fr))] gap-2" role="group" aria-label="How hard was it">
        {FEELS.map((f) => (
          <Chip key={f.v} on={feel === f.v} onClick={() => setFeel(f.v)} className="flex flex-col items-center px-1! py-2">
            {f.label}<span className="text-center text-xs font-normal text-muted">{f.hint}</span>
          </Chip>
        ))}
      </div>
      {isLift && (more ? <LiftSets units={units} value={entries} onChange={setEntries} /> : <Button size="sm" variant="ghost" icon="plus" className="mt-2" onClick={() => setMore(true)}>Add exercises and weights (optional)</Button>)}
      {isLift && planned && (
        <div className="mt-4" role="group" aria-label="Does this count?">
          <p className="font-semibold">Does this count as {when ? 'yesterday' : 'today'}'s workout ({planned.label ?? planned.focus})?</p>
          <div className="mt-2 grid gap-2">
            <Chip on={count === 'yes'} className="text-left" onClick={() => setCount('yes')}>Yes, mark it done</Chip>
            {free && <Chip on={count === 'move'} className="text-left" onClick={() => setCount('move')}>No, move the workout to {free.name}</Chip>}
            <Chip on={count === 'both'} className="text-left" onClick={() => setCount('both')}>No, keep both</Chip>
          </div>
        </div>
      )}
      <Button block className="mt-4" disabled={!ready} onClick={save}>Save</Button>
      </>}
      {recent.length > 0 && (
        <ul className="mt-3 divide-y divide-line text-sm">
          {recent.map((l) => (
            <li key={l.id} className="flex min-h-11 items-center justify-between gap-2">
              <span className="min-w-0">{l.date.slice(5)} · {l.activity || 'Spent day'}{l.lift ? ` (${l.lift.what})` : ''}{l.mins ? ` ${l.mins} min` : ''} · <b>{l.feel}</b>{l.lift?.counts ? ' · counted' : ''}</span>
              <Button variant="ghost" size="sm" aria-label={`Remove ${l.activity || 'Spent day'} on ${l.date}`} onClick={() => removeLog(l.id)}>Remove</Button>
            </li>
          ))}
        </ul>
      )}
      <Why>Logging is a note: it never changes your schedule by itself, and sport never moves your workouts. To change today, tap “I’m spent today”. After a lift we keep the same muscles off the next day.</Why>
    </Card>
  )
}
