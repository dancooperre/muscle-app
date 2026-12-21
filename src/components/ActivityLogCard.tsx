import { useState } from 'react'
import { useStore } from '../store'
import { ACTIVITY_LABEL } from '../lib/plan'
import { SPENT_KCAL, SPENT_PROTEIN, addDays, ymd, type Feel } from '../lib/week'
import { Card, Why, btnGhost, btnPrimary } from './ui'

const FEELS: { v: Feel; label: string; hint: string }[] = [
  { v: 'fresh', label: 'Fresh', hint: 'Easy, could do more' },
  { v: 'okay', label: 'Okay', hint: 'A normal effort' },
  { v: 'spent', label: 'Spent', hint: 'Hard, I am wiped' },
]
const chip = (on: boolean) => `min-h-11 rounded-xl border px-3 text-sm font-medium ${on ? 'border-accent bg-accent/15 text-accent' : 'border-line'}`

/** After a sports day: what did you do, and how hard was it? */
export default function ActivityLogCard({ weekLogsIds }: { weekLogsIds: string[] }) {
  const profile = useStore((s) => s.profile)
  const logs = useStore((s) => s.logs)
  const addLog = useStore((s) => s.addLog)
  const removeLog = useStore((s) => s.removeLog)
  const options = [...new Set((profile.activities ?? []).filter((a) => a !== 'lifting').map((a) => (a === 'other' && profile.activityOther ? profile.activityOther : ACTIVITY_LABEL[a])))]
  const [activity, setActivity] = useState(options[0] ?? 'activity')
  const [mins, setMins] = useState('')
  const [when, setWhen] = useState<0 | 1>(0)
  const [feel, setFeel] = useState<Feel | null>(null)
  const [saved, setSaved] = useState<Feel | null>(null)
  const recent = logs.filter((l) => weekLogsIds.includes(l.id)).slice(-4).reverse()

  const save = () => {
    if (!feel) return
    const m = Number(mins)
    addLog({ date: ymd(addDays(new Date(), -when)), activity, ...(m > 0 ? { mins: Math.round(m) } : {}), feel })
    setSaved(feel); setFeel(null); setMins('')
  }

  return (
    <Card>
      <h2 className="text-lg font-bold">Log your sport</h2>
      <p className="mt-1 text-sm text-muted">What did you do, and how hard was it?</p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Activity">
        {options.map((o) => <button key={o} aria-pressed={activity === o} onClick={() => setActivity(o)} className={chip(activity === o)}>{o}</button>)}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <div className="flex gap-2" role="group" aria-label="Day">
          <button aria-pressed={when === 0} onClick={() => setWhen(0)} className={chip(when === 0)}>Today</button>
          <button aria-pressed={when === 1} onClick={() => setWhen(1)} className={chip(when === 1)}>Yesterday</button>
        </div>
        <input inputMode="numeric" value={mins} onChange={(e) => setMins(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder="min" aria-label="Minutes" className="min-h-11 w-20 rounded-xl border border-line bg-card px-3" />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="How hard was it">
        {FEELS.map((f) => (
          <button key={f.v} aria-pressed={feel === f.v} onClick={() => setFeel(f.v)} className={`${chip(feel === f.v)} flex flex-col items-center py-2`}>
            {f.label}<span className="text-xs font-normal text-muted">{f.hint}</span>
          </button>
        ))}
      </div>
      <button disabled={!feel} onClick={save} className={`${btnPrimary} mt-4`}>Save</button>
      {saved && (
        <p role="status" className="mt-3 text-sm text-accent">
          {saved === 'spent'
            ? `Saved. Spent day: we skipped or moved that day's workout and added ${SPENT_KCAL} kcal and ${SPENT_PROTEIN} g protein. See the plan below.`
            : 'Saved. Thanks, this helps set next week’s calories.'}
        </p>
      )}
      {recent.length > 0 && (
        <ul className="mt-3 divide-y divide-line text-sm">
          {recent.map((l) => (
            <li key={l.id} className="flex min-h-11 items-center justify-between">
              <span>{l.date.slice(5)} · {l.activity}{l.mins ? ` ${l.mins} min` : ''} · <b>{l.feel}</b></span>
              <button className={btnGhost} aria-label={`Remove ${l.activity} on ${l.date}`} onClick={() => removeLog(l.id)}>Remove</button>
            </li>
          ))}
        </ul>
      )}
      <Why>Spent means the day was hard on your body. We shrink or move that day's lifting, add a little food, and two Spent days in a week add 150 kcal a day to the next week.</Why>
    </Card>
  )
}
