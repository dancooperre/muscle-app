import { useState } from 'react'
import { useStore } from '../store'
import { ACTIVITY_LABEL } from '../lib/plan'
import { SPENT_KCAL, SPENT_PROTEIN, changesPlan, ymd } from '../lib/week'
import { isMinor } from '../lib/shakes'
import { toast } from '../lib/toast'
import { Button, Card, Chip, inputCls } from './ui'

/** "I'm spent today": one tap moves or shortens today's workout. Then, if they like, what they did and for how long. */
export default function SpentButton() {
  const { profile, logs, addLog, updateLog, removeLog, food } = useStore()
  const today = ymd(new Date())
  const log = logs.filter((l) => l.date === today && changesPlan(l)).at(-1)
  const mine = (profile.activities ?? []).map((a) => (a === 'other' && profile.activityOther ? profile.activityOther : ACTIVITY_LABEL[a]))
  const [text, setText] = useState('')
  const [mins, setMins] = useState('')
  const [open, setOpen] = useState(false)
  if (!log) return <Button variant="secondary" block icon="moon" onClick={() => { addLog({ date: today, activity: '', feel: 'spent', adjust: true }); setOpen(true) }}>I'm spent today</Button>
  return (
    <Card>
      <p role="status" className="font-bold">You are spent today, and that is fine</p>
      <p className="mt-1 text-sm text-muted">If a workout was planned, it moved to a free day or got shorter. {isMinor(profile) || food.hideNumbers ? 'Have an extra snack today.' : `Eat ${SPENT_KCAL} kcal and ${SPENT_PROTEIN} g protein more today.`}</p>
      {open && !log.lift ? (
        <div className="mt-3">
          <p className="text-sm font-semibold">What did you do? (optional)</p>
          <div className="mt-2 flex flex-wrap gap-2">{mine.map((m) => <Chip key={m} on={text === m} onClick={() => setText(m)}>{m}</Chip>)}</div>
          <div className="mt-2 flex gap-2">
            <input value={text} onChange={(e) => setText(e.target.value.slice(0, 40))} placeholder="Sport or activity" aria-label="Sport or activity" className={inputCls} />
            <input inputMode="numeric" value={mins} onChange={(e) => setMins(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder="min" aria-label="Minutes" className={`${inputCls} w-20! px-3!`} />
          </div>
          <Button block className="mt-3" disabled={!text.trim()} onClick={() => { updateLog(log.id, { activity: text.trim(), ...(Number(mins) > 0 ? { mins: Number(mins) } : {}) }); setOpen(false); toast('Saved what you did') }}>Save what I did</Button>
        </div>
      ) : (
        <p className="mt-2 text-sm">{log.activity ? `Logged: ${log.activity}${log.mins ? `, ${log.mins} min` : ''}.` : ''}</p>
      )}
      <div className="mt-1 flex gap-2">
        {!open && !log.lift && <Button size="sm" variant="ghost" onClick={() => { setText(log.activity); setMins(log.mins ? String(log.mins) : ''); setOpen(true) }}>{log.activity ? 'Edit' : 'Add what I did'}</Button>}
        <Button size="sm" variant="ghost" icon="undo" onClick={() => { removeLog(log.id); setOpen(false) }}>Undo, I'm fine</Button>
      </div>
    </Card>
  )
}
