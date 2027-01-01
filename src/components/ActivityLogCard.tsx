import { toast } from '../lib/toast'
import { useState } from 'react'
import { isComplete, useStore } from '../store'
import { ABS_NAME, isAbs } from '../lib/abs'
import { ACTIVITY_LABEL } from '../lib/plan'
import { addDays, parseYmd, weekKey, ymd, type ActivityLog, type DayPlan, type Feel, type LiftLog } from '../lib/week'
import { groupsOfFocus, groupsOfMuscles } from '../lib/restdays'
import type { Muscle } from '../data/exercises'
import { weekDays } from '../lib/daytarget'
import { saveLog } from '../lib/history'
import { shortDate } from '../lib/timeset'
import { okDay } from '../lib/typedmax'
import LiftSets, { entriesToSets, setsToEntries, type LiftEntry } from './LiftSets'
import { Day } from './QuickAdd'
import { Button, Card, Chip, LinkButton, Why, inputCls } from './ui'

const FEELS: { v: Feel; label: string; hint: string }[] = [
  { v: 'fresh', label: 'Fresh', hint: 'Easy, could do more' },
  { v: 'okay', label: 'Okay', hint: 'A normal effort' },
  { v: 'hard', label: 'Hard', hint: 'But I could do more' },
  { v: 'spent', label: 'Spent', hint: 'Nothing left, a note only' },
]
const TRAINED = ['Full body', 'Upper', 'Lower', 'Push', 'Pull', 'Legs'] as const
const MUSCLES: Muscle[] = ['chest', 'shoulders', 'triceps', 'lats', 'upper back', 'biceps', 'quads', 'hamstrings', 'glutes', 'calves', 'core']
const LIFTING = 'Lifting', ABS = 'Abs'

/** Sport stays a note unless they say so, and a run or something of their own counts unless they say not. */
const countsBy = (activity: string) => activity === 'Running' || activity === 'Other'
/** Log a workout or sport done outside the app, on any day that has come. `lifting` opens it on Lifting, `edit` changes one from before. */
export default function ActivityLogCard({ lifting, onSaved, edit }: { lifting?: boolean; onSaved?: () => void; edit?: ActivityLog }) {
  const store = useStore(), { profile, logs, units, editBook, moveWorkout } = store
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
  const mine = (profile.activeNow ? profile.activities ?? [] : []).filter((a) => a !== 'lifting').map((a) => cap(a === 'other' && profile.activityOther ? profile.activityOther : ACTIVITY_LABEL[a]))
  const options = [...new Set([LIFTING, ABS, ...mine, 'Running', 'Sports', 'Other'])]
  // an "Abs" they once typed themselves stays their own words
  const known = !!edit && options.includes(edit.activity) && edit.activity !== ABS
  const [activity, setActivity] = useState(edit ? (edit.lift ? LIFTING : isAbs(edit) ? ABS : known ? edit.activity : 'Other') : lifting ? LIFTING : mine[0] ?? LIFTING)
  const [other, setOther] = useState(edit && !edit.lift && !isAbs(edit) && !known ? edit.activity : '')
  const [mins, setMins] = useState(edit?.mins ? String(edit.mins) : '')
  const today = ymd(new Date()), yesterday = ymd(addDays(new Date(), -1))
  const [date, setDate] = useState(edit?.date ?? today), [pick, setPick] = useState(!!edit)
  const [feel, setFeel] = useState<Feel | null>(edit?.feel ?? null)
  const [asWorkout, setAsWorkout] = useState<boolean | undefined>(edit && !edit.lift ? !!edit.workout : undefined)
  const named = TRAINED.find((t) => t === edit?.lift?.what)
  const [what, setWhat] = useState<(typeof TRAINED)[number] | 'muscles' | undefined>(named ?? (edit?.lift ? 'muscles' : undefined))
  const [muscles, setMuscles] = useState<Muscle[]>(edit?.lift && !named ? MUSCLES.filter((m) => edit.lift!.what.toLowerCase().split(', ').includes(m)) : [])
  const [entries, setEntries] = useState<LiftEntry[]>(edit?.lift?.exercises ? setsToEntries(edit.lift.exercises, units) : [])
  const [more, setMore] = useState(!!edit?.lift)
  const [count, setCount] = useState<'yes' | 'move' | 'both' | undefined>(edit?.lift ? (edit.lift.counts ? 'yes' : 'both') : undefined)
  const [saved, setSaved] = useState('')

  const isLift = activity === LIFTING, isAb = activity === ABS
  const good = okDay(date), ago = date === today ? 'today' : date === yesterday ? 'yesterday' : good ? shortDate(date) : ''
  // the plan of the week it was done in, without the one they are changing
  const days: DayPlan[] = good && isComplete(profile) ? weekDays({ ...store, logs: logs.filter((l) => l.id !== edit?.id) }, profile, weekKey(parseYmd(date)), date).days : []
  const planned = days.find((d) => d.date === date && d.focus !== 'Rest' && !d.doneBy && !store.sessions[date]?.finishedAt)
  const free = planned && days.find((d) => d.date > date && d.date >= today && d.focus === 'Rest' && !d.off && !d.busy)
  const trained = what === 'muscles' ? muscles.length > 0 : !!what
  const ready = good && !!feel && (!isLift || (trained && (!planned || !!count))) && (activity !== 'Other' || !!other.trim())
  const recent = edit ? [] : logs.filter((l) => l.date >= weekKey(new Date()) && l.date <= today).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 4)
  // abs are an extra, logged like a quick ab workout: for the streak, never as a workout of the week
  const counting = !isAb && (asWorkout ?? countsBy(activity))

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
    }
    const log = { date, activity: activity === 'Other' ? other.trim().slice(0, 40) : isAb ? ABS_NAME : activity, ...(m > 0 ? { mins: Math.round(m) } : {}), feel, adjust: edit?.adjust ?? false, ...(lift ? { lift } : counting ? { workout: true } : {}) }
    const id = edit?.id ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
    editBook((b) => saveLog(b, id, log))
    if (lift && planned && count === 'move' && free) moveWorkout(date, free.date)
    const text = (lift && planned && count === 'yes' ? `Saved. The planned workout of ${ago} is marked done.`
      : lift && count === 'move' && free ? `Saved. The planned workout moved to ${free.name}.`
      : feel === 'spent' ? 'Saved. Your plan is unchanged. If you want today’s plan to change, tap “I’m spent today”.' : isAb ? 'Saved. Your abs are an extra, so your week stays the same.' : lift || counting ? 'Saved. It counts as a workout.' : 'Saved.')
    toast(text)
    if (edit) return onSaved?.()
    setSaved(text); setDate(today); setPick(false); setAsWorkout(undefined)
    setFeel(null); setMins(''); setEntries([]); setCount(undefined); setWhat(undefined); setMuscles([]); setMore(false)
    onSaved?.()
  }

  return (
    <Card>
      <h2 className="text-lg font-bold">{edit ? 'What did you do?' : 'Log a workout or sport'}</h2>
      {saved ? <div className="mt-3 rounded-2xl border border-accent/60 bg-accent/10 p-3"><p className="text-sm font-semibold">{saved}</p><Button size="sm" variant="secondary" className="mt-2" icon="plus" onClick={() => setSaved('')}>Log something else</Button></div> : <>
      {!edit && <p className="mt-1 text-sm text-muted">Did something outside this plan, or forgot to log it? Add it here.</p>}
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Activity">
        {options.map((o) => <Chip key={o} on={activity === o} onClick={() => { setActivity(o) }}>{o}</Chip>)}
      </div>
      {activity === 'Other' && <input value={other} onChange={(e) => setOther(e.target.value)} placeholder="What did you do?" aria-label="What did you do?" className={`${inputCls} mt-3`} />}
      {isAb && !edit && (
        <div className="mt-4">
          <p className="text-sm">Already did your abs? Fill this in. Not yet? We can lead you through it.</p>
          <LinkButton to="/abs" size="sm" variant="secondary" icon="play" className="mt-2">Pick an ab workout</LinkButton>
        </div>
      )}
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
          <Chip on={!pick && date === today} onClick={() => { setPick(false); setDate(today) }}>Today</Chip>
          <Chip on={!pick && date === yesterday} onClick={() => { setPick(false); setDate(yesterday) }}>Yesterday</Chip>
          <Chip on={pick} onClick={() => setPick(true)}>Another day</Chip>
        </div>
        <input inputMode="numeric" value={mins} onChange={(e) => setMins(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder="min" aria-label="Minutes" className={`${inputCls} min-h-11! w-20! px-3!`} />
      </div>
      {pick && <div className="mt-3"><Day value={date} onChange={setDate} /></div>}
      <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))] gap-2" role="group" aria-label="How hard was it">
        {FEELS.map((f) => (
          <Chip key={f.v} on={feel === f.v} onClick={() => setFeel(f.v)} className="flex flex-col items-center px-1! py-2">
            {f.label}<span className="text-center text-xs font-normal text-muted">{f.hint}</span>
          </Chip>
        ))}
      </div>
      {isLift && (more ? <LiftSets units={units} value={entries} onChange={setEntries} /> : <Button size="sm" variant="ghost" icon="plus" className="mt-2" onClick={() => setMore(true)}>Add exercises and weights (optional)</Button>)}
      {isLift && planned && (
        <div className="mt-4" role="group" aria-label="Does this count?">
          <p className="font-semibold">Is this the workout planned for {ago} ({planned.label ?? planned.focus})?</p>
          <div className="mt-2 grid gap-2">
            <Chip on={count === 'yes'} className="text-left" onClick={() => setCount('yes')}>Yes, mark it done</Chip>
            {free && <Chip on={count === 'move'} className="text-left" onClick={() => setCount('move')}>No, move the workout to {free.name}</Chip>}
            <Chip on={count === 'both'} className="text-left" onClick={() => setCount('both')}>No, keep both</Chip>
          </div>
        </div>
      )}
      {!isLift && !isAb && <label className="mt-3 flex min-h-11 items-center justify-between gap-3 text-sm font-semibold"><span>Count it as a workout</span><input type="checkbox" className="size-6 shrink-0 accent-[var(--color-accent)]" checked={counting} onChange={(e) => setAsWorkout(e.target.checked)} /></label>}
      <Button block className="mt-4" disabled={!ready} onClick={save}>{edit ? 'Save the change' : 'Save'}</Button>
      </>}
      {recent.length > 0 && (
        <ul className="mt-3 divide-y divide-line text-sm">
          {recent.map((l) => (
            <li key={l.id} className="flex min-h-11 items-center justify-between gap-2">
              <span className="min-w-0">{l.date.slice(5)} · {l.activity || 'Spent day'}{l.lift ? ` (${l.lift.what})` : ''}{l.mins ? ` ${l.mins} min` : ''} · <b>{l.feel}</b>{l.lift || l.workout ? ' · counts' : ''}</span>
              {l.activity ? <LinkButton to={`/history?w=log:${l.id}`} variant="ghost" size="sm" aria-label={`Change ${l.activity} on ${l.date}`}>Change</LinkButton> : <Button variant="ghost" size="sm" aria-label={`Remove Spent day on ${l.date}`} onClick={() => store.removeLog(l.id)}>Remove</Button>}
            </li>
          ))}
        </ul>
      )}
      {!edit && <LinkButton to="/history" size="sm" variant="ghost" icon="list" className="mt-2">All my workouts</LinkButton>}
      <Why>A logged lift counts as a workout, and so does anything you tick. Abs are an extra on top. It never changes your schedule by itself, and sport never moves your workouts. To change today, tap “I’m spent today”. After a lift we keep the same muscles off the next day.</Why>
    </Card>
  )
}
