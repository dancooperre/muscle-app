import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store'
import { addDays, parseYmd, ymd } from '../lib/week'

/** Only in the test version: the bar at the top picks which made-up person is on the phone. Their files come from src/lib/people.test.ts. */
const WHO = [['sam', 'Sam, 30, lean bulk, 14 months'], ['maya', 'Maya, 24, vegan at home, 7 months'], ['luis', 'Luis, 41, losing fat, 6 months'], ['tyler', 'Tyler, 16, football, 8 months'], ['zoe', 'Zoe, 12, no equipment, 3 months'], ['ruth', 'Ruth, 67, same weight, 5 months'], ['andre', 'Andre, 35, advanced, 2 years'], ['new', 'Someone new: start with the questions']] as const

/** Moves every date by whole weeks, so weekdays stay right and the last days are close to today. */
export function shiftDates(json: string, from: string, today: string): string {
  const days = Math.floor((parseYmd(today).getTime() - parseYmd(from).getTime()) / 86400e3 / 7 + 0.01) * 7
  if (days <= 0) return json
  return json.replace(/("birth":")?(\d{4}-\d\d-\d\d)/g, (m, birth, d) => (birth ? m : ymd(addDays(parseYmd(d), days)))).replace(/([:,[])(1[78]\d{11})(?=[,}\]])/g, (_, a, n) => a + (Number(n) + days * 86400e3))
}
export default function TestPeople() {
  const [who, setWho] = useState(() => localStorage.getItem('muscle-who') ?? ''), [busy, setBusy] = useState(false), [bad, setBad] = useState(false)
  const nav = useNavigate()
  const go = async (id: string) => {
    setBusy(true); setBad(false)
    try {
      let next = ''
      if (id !== 'new') { const r = await fetch(`./people/${id}.json`); if (!r.ok) throw new Error('missing'); const x = await r.json() as { today: string; state: unknown }; next = shiftDates(JSON.stringify({ version: 7, state: x.state }), x.today, ymd(new Date())) }
      // no reload: the page this runs in may not allow one
      nav('/credits', { replace: true }); useStore.getState().reset()
      if (next) { localStorage.setItem('muscle-app', next); await useStore.persist.rehydrate(); useStore.getState().refreshAge(); useStore.getState().slim() }
      localStorage.setItem('muscle-test', id === 'new' ? 'new' : '2'); localStorage.setItem('muscle-who', id); setWho(id)
      nav(next ? '/plan' : '/'); setBusy(false)
    } catch { setBusy(false); setBad(true) }
  }
  return (
    <label className="flex min-h-11 flex-wrap items-center justify-center gap-x-2 bg-surface2 px-4 text-sm text-muted" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <span>{busy ? 'Loading…' : bad ? 'That did not load. Try again:' : 'Test version. Made-up person:'}</span>
      <select value={who} disabled={busy} onChange={(e) => e.target.value && void go(e.target.value)} className="min-h-11 max-w-[60%] bg-transparent font-semibold text-text underline">
        <option value="">{who ? 'Pick one' : 'Sam (short)'}</option>
        {WHO.map(([id, t]) => <option key={id} value={id}>{t}</option>)}
      </select>
    </label>
  )
}
