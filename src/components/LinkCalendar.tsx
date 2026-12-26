import { useState } from 'react'
import { NAMES, linkKind, readLink, tidyLink, whyNot, type CalLink } from '../lib/callinks'
import { pushServer } from '../lib/pushsync'
import { timeText } from '../lib/freetime'
import { toast } from '../lib/toast'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import Icon from './Icon'
import { refreshLinks } from './LinkSync'
import RemoveCalendar from './RemoveCalendar'
import { Button, Card, Field, inputCls } from './ui'

const STEPS: ['google' | 'apple' | 'outlook', string[]][] = [
  ['google', ['On a computer, open calendar.google.com.', 'Tap the gear, then Settings. On the left, pick your calendar.', 'Under Integrate calendar, copy "Secret address in iCal format".', 'Email it to yourself, and paste it here.', 'Each calendar has its own link. For one that someone shares with you, only they can copy it.']],
  ['apple', ['On your iPhone, open Calendar and tap Calendars at the bottom.', 'Tap the i next to an iCloud calendar and turn on Public Calendar.', 'Tap Share Link, Copy, and paste it here.', 'Good to know: anyone who has that link can see that calendar. Do this for each calendar you want.']],
  ['outlook', ['On a computer, open Outlook on the web, Settings, Calendar, Shared calendars.', 'Under Publish a calendar, pick yours and "Can view all details", then Publish.', 'Copy the ICS link, send it to yourself, and paste it here.']],
]
const when = (at: number): string => {
  const d = new Date(at), t = timeText(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`)
  return ymd(d) === ymd(new Date()) ? t : `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${t}`
}

/** Connect Google, Apple or Outlook once. After that new events come over by themselves. */
export default function LinkCalendar() {
  const { profile, planner, setPlanner } = useStore(), links = planner.links ?? []
  const [url, setUrl] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [add, setAdd] = useState(false)
  if (!pushServer()) return null
  const save = async () => {
    const no = whyNot(url, links)
    if (no) return setMsg(no)
    setBusy(true); setMsg('')
    const link = tidyLink(url), kind = linkKind(link)!, r = await readLink(link)
    setBusy(false)
    if (!r.ok) return setMsg(r.gone ? `${NAMES[kind]} does not know that link. Copy it again and check that all of it is there.` : 'We could not reach that calendar. Check your internet and try again.')
    const one: CalLink = { url: link, name: r.name ?? NAMES[kind], at: Date.now(), events: r.events }
    setPlanner((s) => ({ links: [...(s.links ?? []).filter((x) => x.url !== link), one] }))
    setUrl(''); setAdd(false)
    toast(r.events.length ? `Connected. ${r.events.length} ${r.events.length === 1 ? 'event is' : 'events are'} in your Muscle calendar.` : 'Connected. That calendar has no events in the next 8 weeks.')
  }
  const again = async () => { setBusy(true); await refreshLinks(true); setBusy(false); toast('Your calendars are up to date.') }
  const first = (k: string) => Number(profile.calendar === k)
  return (
    <Card>
      <h2 className="font-bold">{links.length ? 'Connected calendars' : 'Connect your own calendar'}</h2>
      <p className="mt-1 text-sm text-muted">{links.length ? 'New events come over by themselves every few minutes while the app is open, and each time you open it. Remove a calendar you do not need anymore.' : 'Paste its link once, and everything you add in Google, Apple or Outlook shows here too. Nothing ever changes in that calendar.'}</p>
      {links.length > 0 && <ul className="mt-2 divide-y divide-line">{links.map((l) => (
        <li key={l.url} className="py-3">
          <RemoveCalendar name={l.name} events={l.events} note={planner.file && l.events.some((e) => planner.file!.events.some((x) => x.t === e.t && x.s === e.s && x.e === e.e)) ? 'Some of its events are also in the file you imported, and those stay until you remove that too.' : undefined}
            onRemove={() => { setPlanner((s) => ({ links: (s.links ?? []).filter((x) => x.url !== l.url) })); toast(`${l.name} is removed from the app.`) }}>
            <Icon name="calendar" size={18} className="shrink-0 text-accent" />
            <span className="min-w-0 flex-1 break-words"><b>{l.name}</b><span className={`block text-sm ${l.gone ? 'text-danger' : 'text-muted'}`}>{l.gone ? 'This link stopped working. Remove it and paste a new one.' : `Updated ${when(l.at)}`}</span></span>
          </RemoveCalendar></li>
      ))}</ul>}
      {(add || !links.length) ? (
        <div className="mt-3 space-y-3">
          <Field label="Your calendar link"><input className={inputCls} type="url" inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} value={url} placeholder="https:// or webcal://" onChange={(e) => { setUrl(e.target.value); setMsg('') }} /></Field>
          <p role="alert" className="text-sm text-danger empty:hidden">{msg}</p>
          <Button block icon="calendar" disabled={busy} onClick={() => void save()}>{busy ? 'Connecting' : 'Connect'}</Button>
          {[...STEPS].sort((a, b) => first(b[0]) - first(a[0])).map(([k, list]) => (
            <details key={k} className="rounded-2xl bg-surface2 px-4 py-1"><summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-sm font-semibold">Get the link from {NAMES[k]}<Icon name="down" size={16} /></summary>
              <ol className="list-decimal space-y-1.5 pb-3 pl-5 text-sm">{list.map((x) => <li key={x}>{x}</li>)}</ol></details>
          ))}
          <p className="text-xs text-muted">Keep the link to yourself. It is saved on your phone. Our server only passes the calendar on to you and keeps nothing.</p>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
          <Button variant="secondary" disabled={busy} onClick={() => void again()}>{busy ? 'Updating' : 'Update now'}</Button>
          <Button variant="secondary" icon="plus" onClick={() => setAdd(true)}>Add another</Button>
        </div>
      )}
    </Card>
  )
}
