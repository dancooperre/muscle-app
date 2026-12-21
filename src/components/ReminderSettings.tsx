import { useState } from 'react'
import { useStore } from '../store'
import { detectEnv } from '../lib/connect'
import { METHOD_LABEL, effectiveMethods, kindsFor, normalizeMethods, reminderChannels, reminderText, toggleMethod, buildWeekIcs } from '../lib/reminders'
import { downloadIcs, buildIcs, testEvent } from '../lib/ics'
import { addDays, ymd } from '../lib/week'
import type { RemindCount, RemindMethod } from '../lib/types'
import { Card, btnGhost } from './ui'
import ConnectPanel from './ConnectPanel'

const OPTIONS: RemindMethod[] = ['push', 'calendar', 'inapp', 'other', 'off']
const COUNTS: { v: RemindCount; label: string }[] = [
  { v: 'morning', label: 'Morning plan only' }, { v: 'workouts', label: 'Plan plus workouts' }, { v: 'everything', label: 'Everything' },
]
const chip = (on: boolean) => `min-h-11 rounded-xl border px-4 font-medium ${on ? 'border-accent bg-accent/15 text-accent' : 'border-line'}`

export default function ReminderSettings() {
  const { profile, connections, setAnswer } = useStore()
  const methods = normalizeMethods(profile.remindMethods)
  const count = profile.remindCount ?? 'workouts'
  const [log, setLog] = useState<string[]>([])
  const env = detectEnv()
  const caps = { push: env.hasPush && env.hasNotification && env.hasServiceWorker, standalone: env.standalone, phone: profile.phone }
  const channels = reminderChannels(methods, caps, connections.reminder?.status !== 'failed' && !!connections.reminder)
  const used = effectiveMethods(methods, caps)

  const toggle = (m: RemindMethod) => setAnswer('remindMethods', toggleMethod(methods, m))

  async function test() {
    const out: string[] = []
    const text = reminderText('workout', profile.name, { workout: 'a test workout' })
    if (methods.length === 0 || methods.includes('off')) out.push('Reminders are off, so nothing was sent.')
    if (used.includes('inapp')) out.push(`In app: "${text}" (shown as a banner when you open the app).`)
    if (used.includes('calendar') || used.includes('other')) {
      const ev = testEvent()
      downloadIcs('muscle-app-test.ics', buildIcs([{ ...ev, description: text }]))
      out.push('Calendar: downloaded a test event with alerts. Open it in your calendar.')
    }
    if (methods.includes('push')) {
      if (!caps.push) out.push('Phone notifications: not supported in this browser, using calendar alerts instead.')
      else if (profile.phone === 'iphone' && !caps.standalone) out.push('Phone notifications: add the site to your Home Screen first (Share, then Add to Home Screen).')
      else {
        const perm = await Notification.requestPermission()
        if (perm === 'granted') {
          try { new Notification('Muscle App', { body: text }); out.push('Phone notifications: sent a test notification.') }
          catch { out.push('Phone notifications: allowed, but this browser can only show them from the installed app.') }
        } else out.push('Phone notifications: permission was not given.')
      }
    }
    setLog(out)
  }

  return (
    <Card>
      <h2 className="font-bold">Reminders</h2>
      <p className="mt-1 text-sm text-muted">Choose all that apply. Off can not be combined with anything else.</p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="How should we remind you">
        {OPTIONS.map((m) => <button key={m} aria-pressed={methods.includes(m)} onClick={() => toggle(m)} className={chip(methods.includes(m))}>{METHOD_LABEL[m]}</button>)}
      </div>
      {methods.includes('other') && (
        <div className="mt-4">
          <ConnectPanel target="reminder" nameKey="remindOther" label="Reminder app name" placeholder="e.g. Todoist, Reminders" />
        </div>
      )}
      <h3 className="mt-5 text-sm font-semibold">How many reminders</h3>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="How many reminders">
        {COUNTS.map((c) => <button key={c.v} aria-pressed={count === c.v} onClick={() => setAnswer('remindCount', c.v)} className={chip(count === c.v)}>{c.label}</button>)}
      </div>
      <h3 className="mt-5 text-sm font-semibold">Current setup</h3>
      {channels.length === 0 ? (
        <p className="mt-1 text-sm text-muted">{methods.includes('off') ? 'Reminders are off.' : 'Nothing chosen yet.'}</p>
      ) : (
        <ul className="mt-1 space-y-2 text-sm">
          {channels.map((c) => (
            <li key={c.id}><b>{c.label}</b> <span className={c.status === 'ready' ? 'text-accent' : c.status === 'unsupported' ? 'text-red-400' : 'text-muted'}>({c.status === 'ready' ? 'ready' : c.status === 'unsupported' ? 'not supported' : 'needs setup'})</span><br /><span className="text-muted">{c.note}</span></li>
          ))}
        </ul>
      )}
      {methods.length > 0 && !methods.includes('off') && (
        <p className="mt-3 text-xs text-muted">Sends: {kindsFor(count).join(', ')}.</p>
      )}
      <button className={`${btnGhost} mt-4 w-full`} onClick={test}>Test reminder</button>
      {(used.includes('calendar') || used.includes('other')) && (
        <button className={`${btnGhost} mt-2 w-full`} onClick={() => {
          const t = new Date()
          const days = Array.from({ length: 7 }, (_, i) => ({ date: ymd(addDays(t, i)), focus: (i % 2 === 0 ? 'Full body' : 'Rest') as 'Full body' | 'Rest' }))
          downloadIcs('muscle-app-sample.ics', buildWeekIcs(days, profile.name, profile.sessionMins ?? 60, count))
        }}>Download a sample week with alerts</button>
      )}
      <div aria-live="polite">{log.map((l) => <p key={l} className="mt-2 text-sm">{l}</p>)}</div>
    </Card>
  )
}
