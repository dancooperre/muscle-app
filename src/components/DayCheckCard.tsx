import { useState } from 'react'
import { useStore } from '../store'
import { asksFirst, badReason, isBadDay, type DayCheck, type Sleep, type Sore } from '../lib/daycheck'
import { dayAdvice, hoursText, needText, pepFor } from '../lib/sleep'
import { ymd } from '../lib/week'
import NightTimes from './NightTimes'
import TrackedNight from './TrackedNight'
import HoursPicker from './HoursPicker'
import { Button, Card, Chip, Why } from './ui'

const SLEEP: { v: Sleep; label: string }[] = [{ v: 'good', label: 'Good' }, { v: 'okay', label: 'Okay' }, { v: 'bad', label: 'Bad' }]
const SORE: { v: Sore; label: string }[] = [{ v: 'none', label: 'Not sore' }, { v: 'some', label: 'A little' }, { v: 'very', label: 'Very sore' }]
const all = (c?: DayCheck) => c?.hours !== undefined && !!c.sleep && !!c.sore

/** "How are you today?" A bad day makes the workout one set shorter. Always optional. */
export default function DayCheckCard({ workout }: { workout: boolean }) {
  const { checks, setCheck, prefs, dropDraft, profile } = useStore()
  const today = ymd(new Date()), c = checks[today], age = profile.age
  const [open, setOpen] = useState(!all(c))
  if (prefs.dayCheck === false) return null
  const save = (next: DayCheck) => {
    // a workout that was already made shorter is built again when the answer changes
    if (isBadDay(c, age) !== isBadDay(next, age)) { const d = useStore.getState().sessions[today]; if (d?.trimmed) dropDraft(today) }
    setCheck(today, next)
    if (all(next) && !all(c)) setOpen(false)
  }
  const why = badReason(c, age), pep = pepFor(c, age, today), advice = dayAdvice(c, age, workout)
  const result = why && workout && (c?.full || isBadDay(c, age)) ? (c?.full ? 'Full workout today. Stop early if you need to.' : `Because ${why}, each exercise has one set less today.`) : undefined
  // a short night from their watch never changes the workout by itself
  const ask = workout && asksFirst(c, age)
  const any = !!c && (c.hours !== undefined || !!c.sleep || !!c.sore)
  return (
    <Card help="check">
      <div className="flex items-center justify-between gap-2"><h2 className="font-bold">How are you today?</h2>{!open && <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>Change</Button>}</div>
      {open && (
        <>
          <TrackedNight date={today} c={c} onChange={save} />
          <NightTimes date={today} c={c} onChange={save} />
          <p className="mt-3 text-sm font-semibold" id="dc-hours">{c?.bed && c.up ? 'How long you slept, less 15 minutes to fall asleep. Fix it if you lay awake.' : 'Or just the hours you slept'}</p>
          <HoursPicker labelledBy="dc-hours" value={c?.hours} onChange={(hours) => save({ ...c, hours, full: undefined })} />
          <p className="mt-3 text-sm font-semibold" id="dc-sleep">How well did you sleep?</p>
          <div role="group" aria-labelledby="dc-sleep" className="mt-1 flex flex-wrap gap-2">{SLEEP.map((x) => <Chip key={x.v} on={c?.sleep === x.v} onClick={() => save({ ...c, sleep: x.v, full: undefined })}>{x.label}</Chip>)}</div>
          <p className="mt-3 text-sm font-semibold" id="dc-sore">How sore are you?</p>
          <div role="group" aria-labelledby="dc-sore" className="mt-1 flex flex-wrap gap-2">{SORE.map((x) => <Chip key={x.v} on={c?.sore === x.v} onClick={() => save({ ...c, sore: x.v, full: undefined })}>{x.label}</Chip>)}</div>
        </>
      )}
      {ask && <div className="mt-3 rounded-2xl bg-surface2 p-3"><p className="font-semibold">Your tracker says you slept {hoursText(c!.hours!)}. Want a shorter workout today?</p><div className="mt-2 flex flex-wrap gap-2"><Button size="sm" onClick={() => save({ ...c, ok: true, full: undefined })}>Yes, one set less</Button><Button size="sm" variant="secondary" onClick={() => save({ ...c, ok: true, full: true })}>No, keep it all</Button></div></div>}
      {any && (
        <div role="status" className="mt-3 space-y-1 text-sm">
          {pep && <p className="text-base font-semibold">{pep}</p>}
          {result && <p>{result}</p>}
          {advice && !c?.full && <p>{advice}</p>}
          {!pep && !result && <p>You are good to go.</p>}
        </div>
      )}
      {why && workout && !ask && <Button size="sm" variant="secondary" className="mt-2" onClick={() => save({ ...c, full: !c?.full || undefined })}>{c?.full ? 'Make it shorter again' : 'I want the full workout'}</Button>}
      {c?.hours !== undefined && <Why>People your age need {needText(age)} a night. After a short night strength drops a little and long sets drop more, so a shorter workout with good reps works better. Tests also suggest mornings suffer less than evenings.</Why>}
    </Card>
  )
}
