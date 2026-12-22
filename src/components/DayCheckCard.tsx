import { useState } from 'react'
import { useStore } from '../store'
import { badReason, isBadDay, type DayCheck, type Sleep, type Sore } from '../lib/daycheck'
import { ymd } from '../lib/week'
import { Button, Card, Chip } from './ui'

const SLEEP: { v: Sleep; label: string }[] = [{ v: 'good', label: 'Good' }, { v: 'okay', label: 'Okay' }, { v: 'bad', label: 'Bad' }]
const SORE: { v: Sore; label: string }[] = [{ v: 'none', label: 'Not sore' }, { v: 'some', label: 'A little' }, { v: 'very', label: 'Very sore' }]

/** "How are you today?" A bad day makes the workout one set shorter. Always optional. */
export default function DayCheckCard({ workout }: { workout: boolean }) {
  const { checks, setCheck, prefs, dropDraft } = useStore()
  const today = ymd(new Date()), c = checks[today]
  const [open, setOpen] = useState(!c?.sleep || !c.sore)
  if (prefs.dayCheck === false) return null
  const save = (next: DayCheck) => {
    // a workout that was already made shorter is built again when the answer changes
    if (isBadDay(c) !== isBadDay(next)) { const d = useStore.getState().sessions[today]; if (d?.trimmed) dropDraft(today) }
    setCheck(today, next)
    if (next.sleep && next.sore && !(c?.sleep && c.sore)) setOpen(false)
  }
  const why = badReason(c)
  const result = why && workout ? (c?.full ? 'Full workout today. Stop early if you need to.' : `Because ${why}, each exercise has one set less today.`) : why ? 'Take it easy today, and try to get to bed early.' : 'You are good to go.'
  return (
    <Card help="check">
      <div className="flex items-center justify-between gap-2"><h2 className="font-bold">How are you today?</h2>{!open && <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>Change</Button>}</div>
      {open && (
        <>
          <p className="mt-2 text-sm font-semibold" id="dc-sleep">How did you sleep?</p>
          <div role="group" aria-labelledby="dc-sleep" className="mt-1 flex flex-wrap gap-2">{SLEEP.map((x) => <Chip key={x.v} on={c?.sleep === x.v} onClick={() => save({ ...c, sleep: x.v, full: undefined })}>{x.label}</Chip>)}</div>
          <p className="mt-3 text-sm font-semibold" id="dc-sore">How sore are you?</p>
          <div role="group" aria-labelledby="dc-sore" className="mt-1 flex flex-wrap gap-2">{SORE.map((x) => <Chip key={x.v} on={c?.sore === x.v} onClick={() => save({ ...c, sore: x.v, full: undefined })}>{x.label}</Chip>)}</div>
        </>
      )}
      {(c?.sleep || c?.sore) && (!open || why) && <p role="status" className="mt-2 text-sm">{result}</p>}
      {why && workout && <Button size="sm" variant="secondary" className="mt-2" onClick={() => save({ ...c, full: !c?.full || undefined })}>{c?.full ? 'Make it shorter again' : 'I want the full workout'}</Button>}
    </Card>
  )
}
