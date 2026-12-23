import { useState } from 'react'
import { useStore } from '../store'
import { Button, Card, Chip, Segmented, inputCls } from './ui'
import TrainTimes from './TrainTimes'
import { TimeBanner } from './TimeBanner'
import { activeTimes, cleanTimes, overrideState, thisWeekOverride, totalOf, untilOverride, type Times } from '../lib/timeset'
import { toast } from '../lib/toast'
import { ymd } from '../lib/week'

const WARM = [0, 5, 10, 15, 20]
const WORK = [20, 30, 45, 60, 75, 90]
const COOL = [0, 5, 10, 15]
type Mode = 'week' | 'until' | 'default'

/** Change warm-up, workout and cool-down times for this week, until a date, or as the new default. */
export default function TimeSettings() {
  const { profile, timeOverride, setTimeOverride, setAnswer } = useStore()
  const today = new Date()
  const state = overrideState(timeOverride, ymd(today))
  const cur = activeTimes(profile, timeOverride, ymd(today))
  const [t, setT] = useState<Times>(cur)
  const [mode, setMode] = useState<Mode>('week')
  const [until, setUntil] = useState('')
  const [msg, setMsg] = useState<string | undefined>()
  const [open, setOpen] = useState(true)
  const done = (text: string) => { setMsg(text); setOpen(false); toast('Workout times saved') }
  const set = setAnswer as (k: string, v: unknown) => void

  const apply = () => {
    const c = cleanTimes(t)
    if (mode === 'default') {
      set('warmupMins', c.warmup); set('workoutMins', c.workout); set('cooldownMins', c.cooldown); set('sessionMins', totalOf(c))
      setTimeOverride(undefined)
      done('Saved as your new default times.')
    } else if (mode === 'week') {
      setTimeOverride(thisWeekOverride(c, today))
      done('Changed for this week only. Your default comes back on Monday.')
    } else {
      const o = untilOverride(c, today, until)
      if (!o) return setMsg('Pick a date that is today or later.')
      setTimeOverride(o)
      done(`Changed until ${until}. Your default comes back after that.`)
    }
  }
  const pick = (label: string, list: number[], key: keyof Times) => (
    <div>
      <p className="mb-1.5 text-sm font-semibold">{label}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {list.map((n) => <Chip key={n} on={t[key] === n} onClick={() => setT({ ...t, [key]: n })}>{n === 0 ? 'None' : `${n} min`}</Chip>)}
      </div>
    </div>
  )
  return (
    <Card>
      {state !== 'none' && <TimeBanner />}
      <div className="space-y-3">
        {!open && <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-accent/60 bg-accent/10 p-3"><p className="min-w-0 flex-1 basis-48 text-sm"><b className="block text-base">{t.warmup} + {t.workout} + {t.cooldown} min</b>{msg}</p><Button size="sm" variant="secondary" onClick={() => { setMsg(undefined); setOpen(true) }}>Change</Button></div>}
        {open && <>
        {pick('Warm-up', WARM, 'warmup')}
        {pick('Workout', WORK, 'workout')}
        {pick('Cool-down', COOL, 'cooldown')}
        <div>
          <p className="mb-1.5 text-sm font-semibold">How long does this last?</p>
          <Segmented label="How long the change lasts" value={mode} onChange={(m: Mode) => setMode(m)} options={[{ v: 'week', label: 'This week' }, { v: 'until', label: 'Until a date' }, { v: 'default', label: 'New default' }]} />
          {mode === 'until' && <input type="date" aria-label="Last day of this change" min={ymd(today)} value={until} onChange={(e) => setUntil(e.target.value)} className={`${inputCls} mt-2`} />}
        </div>
        <Button block onClick={apply}>Save times</Button>
        {msg && <p role="alert" className="text-sm text-danger">{msg}</p>}
        </>}
        <TrainTimes />
        <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
          <span>Check these times with me every Sunday</span>
          <input type="checkbox" className="size-6 accent-[var(--color-accent)]" checked={!!profile.checkTimes} onChange={(e) => set('checkTimes', e.target.checked)} />
        </label>
      </div>
    </Card>
  )
}
