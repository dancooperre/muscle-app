import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store'
import { Card, Page, btnGhost } from '../components/ui'
import { fmtHeight, fmtWeight } from '../lib/units'
import { buildIcs, downloadIcs, testEvent } from '../lib/ics'
import { isOk } from '../lib/connect'
import { cleanName } from '../lib/name'
import ReminderSettings from '../components/ReminderSettings'

export default function More() {
  const nav = useNavigate()
  const { profile: p, units, setUnits, setStep, reset, connections, setAnswer } = useStore()
  const [confirm, setConfirm] = useState(false)
  const seg = (on: boolean) => `min-h-11 flex-1 rounded-lg font-medium ${on ? 'bg-accent text-black' : 'text-muted'}`

  const named = (v: string | undefined, other?: string) => (v === 'other' ? other || 'Other' : v ? v[0].toUpperCase() + v.slice(1) : 'Not set')
  const rows = [
    { id: 'phone', title: 'Phone', value: named(p.phone, p.phoneOther), result: p.phone === 'other' ? connections.phone : undefined },
    { id: 'calendar', title: 'Calendar', value: named(p.calendar, p.calendarOther), result: p.calendar === 'other' ? connections.calendar : undefined },
  ]

  return (
    <Page title="Settings">
      <Card>
        <h2 className="font-bold"><label htmlFor="name">Your name</label></h2>
        <input
          id="name" value={p.name ?? ''} maxLength={30} autoComplete="given-name" placeholder="First name"
          onChange={(e) => setAnswer('name', e.target.value)}
          onBlur={(e) => setAnswer('name', cleanName(e.target.value))}
          className="mt-3 min-h-12 w-full rounded-xl border border-line bg-card px-4"
        />
        <p className="mt-2 text-xs text-muted">Used for greetings and reminders. Stored only on this phone.</p>
      </Card>

      <Card>
        <h2 className="font-bold">Units</h2>
        <div className="mt-3 flex gap-1 rounded-xl border border-line p-1" role="group" aria-label="Units">
          <button className={seg(units === 'imperial')} aria-pressed={units === 'imperial'} onClick={() => setUnits('imperial')}>US (lb, ft, in)</button>
          <button className={seg(units === 'metric')} aria-pressed={units === 'metric'} onClick={() => setUnits('metric')}>Metric (kg, cm)</button>
        </div>
      </Card>

      <Card>
        <h2 className="font-bold">Quiz answers</h2>
        {p.weightKg ? (
          <p className="mt-2 text-sm text-muted">
            {p.sex}, {p.age}, {p.heightCm && fmtHeight(p.heightCm, units)}, {fmtWeight(p.weightKg, units)} · {p.goal === 'hard' ? 'hard gainer' : 'lean bulk'} · {p.level} · {p.daysPerWeek} days
          </p>
        ) : <p className="mt-2 text-sm text-muted">Not finished yet.</p>}
        <button className={`${btnGhost} mt-3 w-full`} onClick={() => { setStep(0); nav('/quiz') }}>
          {p.weightKg ? 'Edit quiz answers' : 'Start quiz'}
        </button>
      </Card>

      <Card>
        <h2 className="font-bold">Phone and calendar</h2>
        <ul className="mt-2 divide-y divide-line text-sm">
          {rows.map((r) => (
            <li key={r.id} className="py-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-muted">{r.title}</p>
                  <p className="font-medium">{r.value}</p>
                </div>
                <button className={btnGhost} onClick={() => { setStep(0); nav(`/quiz?step=${r.id}`) }}>Change</button>
              </div>
              {r.result && (
                <p className={`mt-1 ${isOk(r.result) ? 'text-accent' : 'text-red-400'}`}>
                  {r.result.status === 'failed' ? 'Failed' : r.result.status === 'skipped' ? 'Skipped' : 'Success'}: {r.result.message}
                </p>
              )}
            </li>
          ))}
        </ul>
        {Object.values(connections).some((c) => c && c.method === 'ics-file') && (
          <button className={`${btnGhost} mt-3 w-full`} onClick={() => downloadIcs('muscle-app-test.ics', buildIcs([testEvent()]))}>Download a test calendar file</button>
        )}
      </Card>

      <ReminderSettings />

      <Card>
        <h2 className="font-bold">Reset all data</h2>
        <p className="mt-1 text-sm text-muted">Deletes everything saved on this phone. This cannot be undone.</p>
        {confirm ? (
          <div className="mt-3 flex gap-2">
            <button className={`${btnGhost} flex-1`} onClick={() => setConfirm(false)}>Cancel</button>
            <button className="min-h-11 flex-1 rounded-xl bg-red-500 font-semibold text-white" onClick={() => { reset(); nav('/') }}>Yes, delete</button>
          </div>
        ) : (
          <button className={`${btnGhost} mt-3 w-full text-red-400`} onClick={() => setConfirm(true)}>Reset all data</button>
        )}
      </Card>
    </Page>
  )
}
