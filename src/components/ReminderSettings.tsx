import { useState } from 'react'
import { useStore } from '../store'
import { detectEnv } from '../lib/connect'
import { downloadIcs } from '../lib/ics'
import { canInstallForPush, effectiveMethods, iosVersion, KIND_LABEL, KINDS, METHOD_LABEL, normalizeMethods, planIcs, reminderChannels, reminderText, toggleMethod, type Caps, type ReminderTimes } from '../lib/reminders'
import { disablePush, enablePush, pushServer, showNow, syncPush } from '../lib/pushsync'
import { isTime } from '../lib/freetime'
import { useSchedule } from '../lib/useSchedule'
import type { Profile, RemindMethod } from '../lib/types'
import { ymd } from '../lib/week'
import { isComplete } from '../store'
import { Button, Card, Chip } from './ui'
import ConnectPanel from './ConnectPanel'
import InstallCard from './InstallCard'

const OPTIONS: RemindMethod[] = ['push', 'calendar', 'inapp', 'other', 'off']

/** What this browser can do with notifications. */
export function pushCaps(p: Partial<Profile>, on?: boolean): Caps {
  const env = detectEnv()
  return {
    push: env.hasPush && env.hasNotification && env.hasServiceWorker, standalone: env.standalone, phone: p.phone, server: !!pushServer(),
    on: !!on && env.hasNotification && Notification.permission === 'granted', ios: iosVersion(navigator.userAgent),
  }
}

export default function ReminderSettings() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <Settings p={profile} /> : <Card><p className="text-sm text-muted">Finish the quiz first, then you can set up reminders here.</p></Card>
}

function Settings({ p }: { p: Profile }) {
  const { connections, setAnswer, prefs, setPrefs, planner, setPlanner } = useStore()
  const methods = normalizeMethods(p.remindMethods), active = methods.length > 0 && !methods.includes('off')
  const [log, setLog] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const { input, times, on, list, full, days } = useSchedule(p)
  const caps = pushCaps(p, planner.push)
  const channels = reminderChannels(methods, caps, !!connections.reminder && connections.reminder.status !== 'failed')
  const used = effectiveMethods(methods, caps)
  const file = used.includes('calendar') || used.includes('other')
  const push = methods.includes('push') && caps.push && caps.server !== false && !canInstallForPush(caps)

  const toggle = (m: RemindMethod) => {
    const next = toggleMethod(methods, m)
    setAnswer('remindMethods', next)
    if (planner.push && !next.includes('push')) { setPlanner({ push: undefined }); void disablePush() }
  }
  const setTime = (x: Partial<ReminderTimes>) => setPlanner((s) => ({ times: { ...s.times, ...x } }))
  const allow = async () => {
    setBusy(true)
    const r = await enablePush(list)
    if (r === 'on') setPlanner({ push: true })
    setLog([r === 'on' ? 'Success: notifications are on for this phone.' : r === 'denied' ? 'Failed: permission was not given. You can allow it in your phone settings, or use calendar alerts instead.' : 'Failed: we could not reach the reminder service. Try again, or use calendar alerts instead.'])
    setBusy(false)
  }
  async function test() {
    const out: string[] = [], text = reminderText('workout', p.name, { workout: 'a test workout' })
    if (!active) out.push('Reminders are off, so nothing was sent.')
    if (used.includes('inapp')) out.push(`In app: "${text}"`)
    if (methods.includes('push')) {
      if (caps.on && (await showNow(text))) {
        const at = Date.now() + 60_000
        const sent = await syncPush([{ id: `${ymd(new Date())}-test`, kind: 'workout', at, template: 'Hey {name}, this is your test reminder.', text: reminderText('workout', p.name, { workout: 'a test, and it worked' }) }, ...list])
        out.push(sent ? 'Phone notifications: one is showing now. Close the app, and another one comes in a minute or two.' : 'Phone notifications: one is showing now, but the reminder service did not answer. Try again later.')
      } else out.push(`Phone notifications: ${channels.find((c) => c.id === 'push')?.note}`)
    }
    if (file) out.push('Calendar: tap "Add my week to my calendar" and open the file. Every reminder in it has an alert.')
    setLog(out)
  }
  const time = (label: string, k: 'morning' | 'shake' | 'checkin' | 'quietFrom' | 'quietTo' | 'wake' | 'sleep') => (
    <label className="block text-sm text-muted">{label}<input type="time" value={times[k]} onChange={(e) => { if (isTime(e.target.value)) setTime({ [k]: e.target.value }) }} className={TIME} /></label>
  )
  return (
    <Card>
      <h2 className="font-bold">Reminders</h2>
      <p className="mt-1 text-sm text-muted">Choose all that apply. Off can not be combined with anything else.</p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="How should we remind you">
        {OPTIONS.map((m) => <Chip key={m} on={methods.includes(m)} onClick={() => toggle(m)}>{METHOD_LABEL[m]}</Chip>)}
      </div>
      {methods.includes('other') && <div className="mt-4"><ConnectPanel target="reminder" nameKey="remindOther" label="Reminder app name" placeholder="e.g. Todoist, Reminders" /></div>}

      <h3 className="mt-5 text-sm font-semibold">Current setup</h3>
      {channels.length === 0 ? (
        <p className="mt-1 text-sm text-muted">{methods.includes('off') ? 'Reminders are off.' : 'Nothing chosen yet.'}</p>
      ) : (
        <ul className="mt-1 space-y-2 text-sm">
          {channels.map((c) => (
            <li key={c.id}><b>{c.label}</b> <span className={c.status === 'ready' ? 'text-accent' : c.status === 'unsupported' ? 'text-danger' : 'text-muted'}>({c.status === 'ready' ? 'ready' : c.status === 'unsupported' ? 'not supported' : 'needs setup'})</span><br /><span className="text-muted">{c.note}</span></li>
          ))}
        </ul>
      )}
      {methods.includes('push') && canInstallForPush(caps) && <div className="mt-3"><InstallCard always /></div>}
      {push && !caps.on && <Button block className="mt-3" icon="bell" disabled={busy} onClick={() => void allow()}>{busy ? 'One moment' : 'Allow notifications'}</Button>}

      {active && (
        <>
          <h3 className="mt-5 text-sm font-semibold">Remind me about</h3>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Remind me about">
            {KINDS.map((k) => <Chip key={k} on={on.includes(k)} onClick={() => setTime({ on: KINDS.filter((x) => (x === k ? !on.includes(k) : on.includes(x))) })}>{KIND_LABEL[k]}</Chip>)}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {on.includes('morning') && time("The day's plan", 'morning')}
            {on.includes('shake') && time('Shake', 'shake')}
            {on.includes('checkin') && time('Sunday check-in', 'checkin')}
            <label className="block text-sm text-muted">Usual workout<input type="time" value={prefs.startTime} onChange={(e) => { if (isTime(e.target.value)) setPrefs({ startTime: e.target.value }) }} className={TIME} /></label>
            {on.includes('workout') && <label className="block text-sm text-muted">Tell me before<select value={times.lead} onChange={(e) => setTime({ lead: Number(e.target.value) })} className={TIME}>{[0, 10, 15, 30, 60, 90].map((n) => <option key={n} value={n}>{n ? `${n} min` : 'At the start'}</option>)}</select></label>}
            {time('I wake up at', 'wake')}{time('I go to bed at', 'sleep')}
            {time('Quiet from', 'quietFrom')}{time('Quiet until', 'quietTo')}
          </div>
          <p className="mt-2 text-xs text-muted">Nothing goes off in your quiet hours, except a bedtime reminder if you switch it on. Meal reminders are spread between waking up and 3 hours before bed.</p>
        </>
      )}
      <Button variant="secondary" block icon="bell" className="mt-4" onClick={() => void test()}>Test reminder</Button>
      {file && <Button variant="secondary" block icon="download" className="mt-2" onClick={() => downloadIcs('muscle-app-week.ics', planIcs({ ...input, days: days.filter((d) => d.today).slice(0, 7), full }))}>Add my week to my calendar</Button>}
      <div aria-live="polite">{log.map((l) => <p key={l} className="mt-2 text-sm">{l}</p>)}</div>
    </Card>
  )
}
const TIME = 'mt-1 block min-h-11 w-full rounded-2xl border border-line bg-surface2 px-3 text-base text-text outline-none focus:border-accent'
