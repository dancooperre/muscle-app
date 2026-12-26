import { useRef, useState } from 'react'
import { isTime, mins, timeText } from '../lib/freetime'
import { NotACalendar, eventsOn, icsTexts, isOld, readIcs, type MyEvent, type Occ } from '../lib/mycal'
import { pushServer } from '../lib/pushsync'
import { nextDays } from '../lib/reminders'
import { toast } from '../lib/toast'
import { addDays, parseYmd, ymd, weekdayIndex } from '../lib/week'
import { useStore } from '../store'
import { Sheet } from './food'
import Icon from './Icon'
import LinkCalendar from './LinkCalendar'
import RemoveCalendar from './RemoveCalendar'
import { Button, Card, Chip, Field, inputCls } from './ui'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const LEADS: [number | undefined, string][] = [[undefined, 'No reminder'], [0, 'At the start'], [10, '10 min before'], [30, '30 min before'], [60, '1 hour before'], [120, '2 hours before'], [1440, '1 day before']]
export const spanText = (e: Pick<Occ, 'start' | 'end' | 'day'>): string => {
  const t = (n: number) => { const d = new Date(n); return timeText(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`) }
  return e.day ? 'All day' : e.end > e.start ? `${t(e.start)} to ${t(e.end)}` : t(e.start)
}

/** Add an event of their own, or change one. After saving it closes. */
export function EventForm({ date, edit, shop, onClose }: { date: string; edit?: MyEvent; shop?: boolean; onClose: () => void }) {
  const setPlanner = useStore((s) => s.setPlanner), today = ymd(new Date())
  const [title, setTitle] = useState(edit?.title ?? (shop ? 'Grocery shopping' : '')), [on, setOn] = useState(edit?.date ?? (date < today ? today : date))
  const [weekly, setWeekly] = useState(!!edit?.days), [days, setDays] = useState<number[]>(edit?.days ?? [weekdayIndex(parseYmd(date))])
  const [start, setStart] = useState(edit?.start ?? '09:00'), [end, setEnd] = useState(edit?.end ?? (edit ? '' : '10:00')), [lead, setLead] = useState<number | undefined>(edit ? edit.lead : 30)
  const [err, setErr] = useState('')
  const isShop = edit?.shop ?? shop
  const save = () => {
    if (!title.trim()) return setErr('Give it a name first.')
    if (!isTime(start)) return setErr('Pick a start time.')
    if (weekly ? !days.length : !/^\d{4}-\d{2}-\d{2}$/.test(on)) return setErr('Pick a day.')
    const e: MyEvent = { id: edit?.id ?? Date.now().toString(36), title: title.trim().slice(0, 80), ...(weekly ? { days: [...days].sort() } : { date: on }), start, ...(isTime(end) && end !== start ? { end } : {}), ...(lead === undefined ? {} : { lead }), ...(isShop ? { shop: true } : {}) }
    setPlanner((s) => ({ mine: [...(s.mine ?? []).filter((x) => x.id !== e.id), e] }))
    toast(`${e.title} is in your calendar.`)
    onClose()
  }
  const drop = () => { setPlanner((s) => ({ mine: (s.mine ?? []).filter((x) => x.id !== edit!.id) })); toast(`${edit!.title} is deleted.`); onClose() }
  return (
    <Sheet title={edit ? 'Change event' : isShop ? 'Plan a shopping trip' : 'Add an event'} onClose={onClose}>
      <Field label="What is it?"><input className={inputCls} value={title} maxLength={80} placeholder="Such as work, dentist or a game" onChange={(e) => setTitle(e.target.value)} /></Field>
      <div className="flex flex-wrap gap-2" role="group" aria-label="How often"><Chip on={!weekly} onClick={() => setWeekly(false)}>One day</Chip><Chip on={weekly} onClick={() => setWeekly(true)}>Every week</Chip></div>
      {weekly
        ? <div className="flex flex-wrap gap-2" role="group" aria-label="On which days">{DAYS.map((d, i) => <Chip key={d} on={days.includes(i)} onClick={() => setDays((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i]))}>{d}</Chip>)}</div>
        : <Field label="Day"><input type="date" className={inputCls} value={on} min={today} onChange={(e) => setOn(e.target.value)} /></Field>}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-3">
        <Field label="Starts"><input type="time" className={inputCls} value={start} onChange={(e) => { const v = e.target.value; if (isTime(v) && isTime(start) && isTime(end)) { const m = (mins(v) + mins(end) - mins(start) + 1440) % 1440; setEnd(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`) } setStart(v) }} /></Field>
        <Field label="Ends"><input type="time" className={inputCls} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
      </div>
      <Field label="Remind me"><select className={inputCls} value={lead ?? ''} onChange={(e) => setLead(e.target.value === '' ? undefined : Number(e.target.value))}>{LEADS.map(([v, l]) => <option key={l} value={v ?? ''}>{l}</option>)}</select></Field>
      {isShop && <p className="text-sm text-muted">Your shopping list goes with it.</p>}
      <p role="alert" className="text-sm text-danger empty:hidden">{err}</p>
      <Button block size="lg" onClick={save}>Save</Button>
      {edit && <Button block variant="danger" onClick={drop}>Delete{edit.days ? ' it for every week' : ''}</Button>}
    </Sheet>
  )
}

/** Bring in everything from Google, Apple or Outlook with a file. It is read on the phone. */
export function ImportCalendar() {
  const { profile, planner, setPlanner } = useStore(), pick = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), today = ymd(new Date()), old = isOld(planner.file, today)
  const load = async (f?: File) => {
    if (!f) return
    setBusy(true); setMsg('')
    try {
      const events = await readIcs(await icsTexts(f.name, new Uint8Array(await f.arrayBuffer())), new Date())
      setPlanner({ file: { at: today, events } })
      setMsg(events.length ? '' : 'That calendar has no events in the next 8 weeks.')
      if (events.length) toast(`${events.length} ${events.length === 1 ? 'event is' : 'events are'} in your Muscle calendar.`)
    } catch (x) { setMsg(x instanceof NotACalendar ? 'That is not a calendar file. It ends in .ics or .zip.' : 'We could not read that file. Try to download it again.') }
    setBusy(false)
  }
  // with a link there is no need for a file
  if (planner.links?.length && !planner.file) return null
  const steps: [string, string[]][] = [
    ['Google Calendar', ['On a computer, open calendar.google.com.', 'Tap the gear, Settings, then Import and export.', 'Tap Export. You get a zip file.', 'Open this page on that computer, or send the file to your phone, and choose it here.']],
    ['Apple Calendar', ['On a Mac, open Calendar and click the calendar you want.', 'Choose File, Export, Export.', 'Send the file to your phone, such as with AirDrop, and choose it here.']],
    ['Outlook', ['On a computer, open Outlook on the web, Settings, Calendar, Shared calendars.', 'Publish the calendar and open the ICS link. The file downloads.', 'Choose it here.']],
  ]
  return (
    <Card>
      <h2 className="font-bold">{planner.file ? 'Your imported calendar' : pushServer() ? 'Or bring in a file' : 'Bring in your own calendar'}</h2>
      <p className="mt-1 text-sm text-muted">{planner.file ? `From ${parseYmd(planner.file.at).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}. ${old ? 'It is about a week old, so new events are missing. Choose a new file to update it.' : 'Choose a new file about once a week for new events. It takes the place of the old one.'}` : 'Choose a file from Google, Apple or Outlook, and your next 8 weeks show here next to your workouts. It is read on your phone and never sent.'}</p>
      <input ref={pick} type="file" accept=".ics,.zip,text/calendar,application/zip" className="sr-only" aria-label="Choose a calendar file" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = '' }} />
      <Button block variant={planner.file && !old ? 'secondary' : 'primary'} icon="calendar" className="mt-3" disabled={busy} onClick={() => pick.current?.click()}>{busy ? 'Reading' : planner.file ? 'Update with a new file' : 'Import my calendar'}</Button>
      <p role="status" className="mt-2 text-sm empty:hidden">{msg}</p>
      {planner.file && <div className="mt-2"><RemoveCalendar name="Your imported calendar" events={planner.file.events} onRemove={() => { setPlanner({ file: undefined }); setMsg(''); toast('Your imported calendar is removed from the app.') }}>
        <span className="min-w-0 flex-1 text-sm text-muted">Do not need it anymore?</span></RemoveCalendar></div>}

      {steps.sort((a, b) => Number(b[0].toLowerCase().startsWith(profile.calendar ?? '-')) - Number(a[0].toLowerCase().startsWith(profile.calendar ?? '-'))).map(([name, list]) => (
        <details key={name} className="mt-2 rounded-2xl bg-surface2 px-4 py-1"><summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-sm font-semibold">How to get the file from {name}<Icon name="down" size={16} /></summary>
          <ol className="list-decimal space-y-1.5 pb-3 pl-5 text-sm">{list.map((x) => <li key={x}>{x}</li>)}</ol></details>
      ))}
    </Card>
  )
}

/** Opens their events wherever a time or a bedtime is picked. */
export function CalendarButton() {
  const planner = useStore((s) => s.planner), [open, setOpen] = useState(false), [form, setForm] = useState<MyEvent | true>()
  const today = ymd(new Date()), has = !!planner.mine?.length || !!planner.file || !!planner.links?.length, list = open ? eventsOn(planner, nextDays(today, 14)) : []
  return (
    <>
      <Button size="sm" variant="secondary" block icon="calendar" className="mt-3" onClick={() => setOpen(true)}>{has ? 'My events' : 'Add or import my events'}</Button>
      <p className="mt-1 text-xs text-muted">{isOld(planner.file, today) ? 'Your imported calendar is about a week old. Bring in a new file.' : has ? 'We plan around them.' : 'Then we plan around the times you are busy.'}</p>
      {open && (
        <Sheet title="My events" onClose={() => setOpen(false)}>
          <Button block icon="plus" onClick={() => setForm(true)}>Add an event</Button>
          {list.length > 0 && <Card className="py-1!"><ul className="divide-y divide-line">{list.map((e, i) => <li key={i} className="flex min-h-12 items-center gap-3 py-1.5"><span className="min-w-0 flex-1 break-words"><b>{e.title}</b><span className="block text-sm text-muted">{new Date(e.start).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}, {spanText(e)}</span></span>
            {e.id && <button className="flex size-11 items-center justify-center text-muted" aria-label={`Change ${e.title}`} onClick={() => setForm(planner.mine!.find((x) => x.id === e.id))}><Icon name="edit" size={18} /></button>}</li>)}</ul></Card>}
          <LinkCalendar />
          <ImportCalendar />
        </Sheet>
      )}
      {form && <EventForm date={ymd(addDays(new Date(), 1))} edit={form === true ? undefined : form} onClose={() => setForm(undefined)} />}
    </>
  )
}
