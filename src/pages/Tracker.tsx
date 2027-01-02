import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Sheet } from '../components/food'
import { DayCard, HeartCard, WalkCard } from '../components/Heart'
import HoursPicker from '../components/HoursPicker'
import NightTimes from '../components/NightTimes'
import TrackedNight, { nightText } from '../components/TrackedNight'
import { refreshTracker } from '../components/TrackerSync'
import { Button, Card, Field, LinkButton, Screen, Why, cx, inputCls } from '../components/ui'
import { isBadDay } from '../lib/daycheck'
import { exactText } from '../lib/sleep'
import { toast } from '../lib/toast'
import { NUMBERS, TESTERS_ONLY, careful, codeOf, connectUrl, dayName, endTracker, isWaiting, lastDays, mayConnect, seenDays, setTrackerTest, takeCode, takeTrackerKey, trackerKey, type Numbers, type TrackDay } from '../lib/tracker'
import { okDay } from '../lib/typedmax'
import { ymd } from '../lib/week'
import { useStore } from '../store'

const leave = (to: string) => { window.location.assign(to) }
const NO: Record<string, string> = {
  denied: 'You did not connect, so nothing changed.',
  sleep: 'Sleep was not ticked on Google\'s page, so there is nothing we can fill in. Try again and leave sleep ticked.',
  failed: 'Google did not let us in this time. Try again in a minute.',
}

/** Connect a Fitbit or Pixel Watch, see what it measured, and disconnect with everything it brought. */
export default function Tracker({ go = leave }: { go?: (url: string) => void }) {
  const [q, setQ] = useSearchParams(), { tracker: t, setTracker } = useStore()
  const profile = useStore((s) => s.profile), [, again] = useState(0), on = mayConnect(profile), [note, setNote] = useState<string>(), [copy, setCopy] = useState<string>(), [busy, setBusy] = useState(false)
  const load = async () => {
    setBusy(true)
    const r = await refreshTracker(true), now = useStore.getState().tracker
    setBusy(false)
    setNote(r === 'busy' ? 'Nothing came from Google this time. Open the Google Health app once, so your watch can send its numbers, and try again.' : r === 'ok' && !Object.values(now?.days ?? {}).some((d) => d.night) ? 'Connected, but there are no nights yet. Wear your watch tonight and look again tomorrow.' : undefined)
  }
  const connected = () => { setTracker({ with: 'google', days: {}, ...useStore.getState().tracker, out: undefined }); setNote(undefined); toast('Your tracker is connected.'); void load() }
  // back from Google, with a key or a no. The address is cleaned at once, so the key does not stay in it
  useEffect(() => {
    const test = q.get('test'), state = q.get('state'), key = q.get('key'), no = q.get('no')
    if (test) { setTrackerTest(test === '1'); again((n) => n + 1) }
    if (no) setNote(NO[no] ?? NO.failed)
    else if (state && key) { if (takeTrackerKey(state, key) === 'in') connected(); else setCopy(codeOf(state, key)) }
    if (test || state) setQ({}, { replace: true })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, setQ])

  const top = { title: 'Sleep and heart rate', action: <LinkButton to="/progress?part=body" size="sm" icon="back">Progress</LinkButton> }
  if (copy) return <Screen {...top}><CopyCode code={copy} /></Screen>
  if (!on) return <Screen {...top}>{careful(profile) && <Card tone="flat"><p className="text-sm">Connecting a watch is open from 18 for now. Typing it in works at every age.</p></Card>}<HeartCard /><WalkCard /><Days /></Screen>
  return (
    <Screen {...top}>
      {note && <Card tone="flat"><p role="status" className="font-semibold">{note}</p></Card>}
      {t && !t.out && trackerKey() ? <Connected busy={busy} onLoad={() => void load()} /> : <Connect again={!!t} go={go} onIn={connected} />}
      {t && <DayCard />}
      <HeartCard /><WalkCard />
      <Days />
      {t && <Disconnect />}
    </Screen>
  )
}

function Connect({ again, go, onIn }: { again: boolean; go: (url: string) => void; onIn: () => void }) {
  const young = careful(useStore((s) => s.profile)), { tracker, setTracker } = useStore()
  const [parent, setParent] = useState(false), [code, setCode] = useState(''), [bad, setBad] = useState(false), [asked, setAsked] = useState(isWaiting)
  return <>
    <Card>
      <h2 className="text-lg font-bold leading-snug">{again ? 'Connect again' : 'Let your watch fill in your sleep'}</h2>
      {again && <p className="mt-1 text-sm">Google ended the connection. Your nights are still here. Sign in once more to get the new ones.</p>}
      <p className="mt-1 text-sm">Works with every Fitbit and the Google Pixel Watch. You see when you fell asleep, when you got up and how long you slept, to the minute.</p>
      <h3 className="mt-4 font-semibold">What we read</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
        <li><b>Sleep:</b> {young ? 'when you fell asleep, when you got up, and how long you slept.' : 'the times, how long you slept, and light, deep and REM sleep.'}</li>
        {!young && <li><b>Heart rate:</b> your resting heart rate, the average of every minute of the day, the lowest and highest, and how much the time between beats changes (HRV).</li>}
        {!young && <li><b>Movement:</b> your steps through the day, and the workouts your watch saw.</li>}
      </ul>
      <h3 className="mt-4 font-semibold">Where it goes</h3>
      <p className="mt-1 text-sm">It passes through our small server, which saves none of it, and is kept on this phone. It is also in a backup file if you make one. Nobody else gets it. We can only read, and you can disconnect and delete it at any time.</p>
      <HowOften />
      <p className="mt-3 text-sm">It never changes your plan by itself. After a short night, or when your heart beats faster than is regular for you, we ask first.</p>
      {TESTERS_ONLY && <p className="mt-3 rounded-2xl bg-surface2 p-3 text-sm"><b>Still in testing.</b> For now Google only lets in people on our test list, with the Gmail of their watch, and asks them to sign in again every 7 days. If Google says you have no access, you are not on the list yet. You can type in your numbers below.</p>}
      {young && <label className="mt-4 flex min-h-11 items-start gap-3 rounded-2xl bg-surface2 p-3 text-sm font-semibold"><input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-accent" checked={parent} onChange={(e) => setParent(e.target.checked)} />My parent or guardian is here, read this, and says yes.</label>}
      <Button size="lg" block className="mt-4" disabled={young && !parent} onClick={() => { if (young && tracker) setTracker({ ...tracker, parent: true }); const url = connectUrl(young); setAsked(true); go(url) }}>Agree and sign in with Google</Button>
      <p className="mt-3 text-sm">No watch, or rather not? Type it in below. That always works.</p>
      <Why label="Another watch or ring?">Oura, Garmin, Whoop, Withings, Polar and others are not connected yet. Apple Watch and Samsung can only be read by an app from the App Store or Google Play, and we are a website for now. Typing in your sleep always works.</Why>
    </Card>
    {asked && <Card>
      <h2 className="font-bold">Signed in, but still here?</h2>
      <p className="mt-1 text-sm text-muted">Sometimes Google opens in your browser and not in the app. Tap "Copy my code" there and paste it here.</p>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (takeCode(code)) onIn(); else setBad(true) }}>
        <input aria-label="Code from the browser" autoComplete="off" className={inputCls} value={code} onChange={(e) => { setCode(e.target.value); setBad(false) }} /><Button type="submit" disabled={!code.trim()}>Use it</Button>
      </form>
      {bad && <p role="alert" className="mt-2 text-sm font-semibold text-danger">That code does not work here. Sign in once more.</p>}
    </Card>}
  </>
}
/** This browser did not ask for the key, so it is only shown to take along. */
function CopyCode({ code }: { code: string }) {
  const [ok, setOk] = useState<boolean>()
  return (
    <Card>
      <h2 className="text-lg font-bold">Almost there</h2>
      <p className="mt-1 text-sm">Did you start this in the Muscle App on your home screen? Copy your code, go back to the app and paste it there.</p>
      <Button size="lg" block className="mt-4" onClick={() => void navigator.clipboard.writeText(code).then(() => setOk(true), () => setOk(false))}>{ok ? 'Copied' : 'Copy my code'}</Button>
      {ok === false && <textarea readOnly aria-label="Your code" className={cx(inputCls, 'mt-3 h-28 py-2 text-xs')} value={code} onFocus={(e) => e.target.select()} />}
      <p className="mt-3 text-sm font-semibold">Did someone send you a link to this page, or ask for this code? Close it. The code lets others see your sleep and heart rate.</p>
    </Card>
  )
}

function Connected({ busy, onLoad }: { busy: boolean; onLoad: () => void }) {
  const t = useStore((s) => s.tracker)!, last = lastDays(t, 999).find((d) => d.night)
  return (
    <Card>
      <p className="text-sm font-semibold text-accent">Fitbit or Pixel Watch, connected</p>
      {last?.night ? <><p className="mt-1 text-3xl font-extrabold">{exactText(last.night.mins / 60)}</p><p className="text-sm">{dayName(last.date)}: {nightText(last.night)}.</p></> : <p className="mt-1 text-sm">{busy ? 'Getting your nights.' : 'No nights yet.'}</p>}
      {last?.night?.deep !== undefined && <p className="mt-1 text-sm text-muted">{stages(last.night)}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-3"><Button size="sm" variant="secondary" disabled={busy} onClick={onLoad}>{busy ? 'Looking' : 'Look again'}</Button>{t.at && <span className="text-xs text-muted">Last looked {new Date(t.at).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</span>}</div>
      <HowOften />
      <LinkButton to="/progress?part=body" size="sm" className="mt-3">My sleep</LinkButton>
    </Card>
  )
}
/** Dan, January 2, 2027: "you can tell them how often they can get an updated heart rate". The times are Google's own. */
const HowOften = () => <div className="mt-4 text-sm"><h3 className="font-semibold">How often you get a new heart rate</h3><p className="mt-1">Your watch sends it to Google about every 15 minutes, and on an iPhone it can take up to an hour. We get it when you open the app, or tap Look again. You see every minute of your day, but it is not live. In a hurry? Open the Google Health app first, so your watch sends the newest.</p></div>
const stages = (n: NonNullable<TrackDay['night']>) => ([['Deep', n.deep], ['REM', n.rem], ['Light', n.light], ['Awake', n.awake]] as const).filter((x) => x[1] !== undefined).map(([k, m]) => `${k} ${exactText(m! / 60)}`).join(', ')

/** Everything they typed or a watch measured, as it is. What is regular for them is in HeartCard. */
function Days() {
  const { tracker, numbers, checks } = useStore(), [n, setN] = useState(7), [edit, setEdit] = useState<string>(), list = seenDays(tracker, numbers, checks)
  return (
    <Card>
      <h2 className="text-lg font-bold">Day by day</h2>
      <p className="mt-1 text-sm">No watch needed. Type in when you slept, your heart rate and your steps, and change any day later.</p>
      <Button block className="mt-3" onClick={() => setEdit(ymd(new Date()))}>Type in a day</Button>
      <ul className="mt-2 divide-y divide-line">{list.slice(0, n).map((d) => (
        <li key={d.date} className="flex items-start justify-between gap-3 py-3 text-sm">
          <div className="min-w-0">
            <p className="font-semibold">{dayName(d.date)}</p>
            {d.hours !== undefined && <p>Slept {d.bed && d.up ? nightText({ bed: d.bed, up: d.up, mins: d.hours * 60 }) : exactText(d.hours)}</p>}
            {heart(d) && <p>{heart(d)}</p>}
            {d.steps !== undefined && <p>{d.steps.toLocaleString('en-US')} steps</p>}
            {d.workouts?.map((w, i) => <p key={i}>{w.name}, {w.mins} min{w.avg ? `, heart rate ${w.avg}` : ''}</p>)}
          </div>
          <Button size="sm" variant="ghost" aria-label={`Change ${dayName(d.date)}`} onClick={() => setEdit(d.date)}>Change</Button>
        </li>
      ))}</ul>
      {list.length > n && <Button size="sm" variant="ghost" block onClick={() => setN(n + 14)}>Show more days</Button>}
      <p className="mt-2 text-xs text-muted">A watch makes a good guess, it is not a medical device. If a number worries you, ask a doctor.</p>
      {edit && <TypeIn first={edit} onClose={() => setEdit(undefined)} />}
    </Card>
  )
}
const heart = (d: Numbers): string => [d.rest !== undefined && `resting heart rate ${d.rest}`, d.avg !== undefined && `average ${d.avg}`, d.low !== undefined && `lowest ${d.low}`, d.high !== undefined && `highest ${d.high}`, d.move !== undefined && `while active ${d.move}`, d.hrv !== undefined && `HRV ${d.hrv} ms`].filter(Boolean).join(', ').replace(/^./, (x) => x.toUpperCase())

/** One day by hand: the night to the minute, and any number they know. Nothing is saved before Save. */
function TypeIn({ first, onClose }: { first: string; onClose: () => void }) {
  const [date, setDate] = useState(first), today = ymd(new Date())
  return (
    <Sheet title="Type in a day" onClose={onClose}>
      <Field label="Day"><input type="date" className={inputCls} max={today} value={date} onChange={(e) => { if (okDay(e.target.value)) setDate(e.target.value) }} /></Field>
      <DayForm key={date} date={date} onClose={onClose} />
    </Sheet>
  )
}
function DayForm({ date, onClose }: { date: string; onClose: () => void }) {
  const { checks, setCheck, tracker, numbers, setNumbers, sessions, dropDraft, profile } = useStore(), had = checks[date]
  const sent = tracker?.days[date], [c, setC] = useState(had), [text, setText] = useState<Record<string, string>>(() => Object.fromEntries(NUMBERS.map(({ id }) => [id, String(numbers[date]?.[id] ?? '')])))
  const value = (id: string) => (text[id].trim() ? Number(text[id].replace(/[, ]/g, '')) : undefined)
  const wrong = NUMBERS.filter(({ id, lo, hi }) => { const v = value(id); return v !== undefined && !(v >= lo && v <= hi) })
  const save = () => {
    if (c && c !== had) {
      if (date === ymd(new Date()) && sessions[date]?.trimmed && isBadDay(had, profile.age) !== isBadDay(c, profile.age)) dropDraft(date)
      setCheck(date, c)
    }
    setNumbers(date, Object.fromEntries(NUMBERS.map(({ id }) => [id, value(id)])))
    onClose(); toast(`${dayName(date)} saved.`)
  }
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); if (!wrong.length) save() }}>
      <h3 className="mt-5 font-bold">The night before</h3>
      <TrackedNight date={date} c={c} onChange={setC} />
      <NightTimes date={date} c={c} onChange={setC} />
      <p id="typed-hours" className="mt-3 text-sm font-semibold">How long you slept</p>
      <HoursPicker labelledBy="typed-hours" value={c?.hours} onChange={(hours) => setC({ ...c, hours, full: undefined })} />
      <h3 className="mt-5 font-bold">Heart rate and steps</h3>
      <p className="mt-1 text-sm text-muted">Only what you know. Resting means sitting still, an hour or two after you last trained. Just ran? Use "while active".</p>
      <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-3">{NUMBERS.map(({ id, label }) => <Field key={id} label={label}><input inputMode="numeric" autoComplete="off" className={inputCls} placeholder={sent?.[id] === undefined ? undefined : `${sent[id]} from your watch`} value={text[id]} onChange={(e) => setText({ ...text, [id]: e.target.value })} /></Field>)}</div>
      {wrong.length > 0 && <p role="alert" className="mt-3 text-sm font-semibold text-danger">{wrong.map((w) => `${w.label}: between ${w.lo} and ${w.hi.toLocaleString('en-US')}.`).join(' ')}</p>}
      <Button type="submit" size="lg" block className="mt-5" disabled={wrong.length > 0}>Save</Button>
    </form>
  )
}

function Disconnect() {
  const drop = useStore((s) => s.dropTracker), [open, setOpen] = useState(false)
  const end = async (all: boolean) => {
    const gone = await endTracker()
    setOpen(false); drop(all)
    toast(!gone ? 'Removed from this phone. Google did not answer, so also remove Muscle App at myaccount.google.com/connections.' : all ? 'Disconnected, and everything it brought is deleted.' : 'Disconnected. Your hours of sleep stay here.')
  }
  return <>
    <Button block variant="ghost" onClick={() => setOpen(true)}>Disconnect my watch</Button>
    {open && <Sheet title="Disconnect my watch" onClose={() => setOpen(false)}>
      <p className="text-sm">We stop reading, and Google takes our permission away. What should happen to what it brought?</p>
      <Button block size="lg" className="mt-4" onClick={() => void end(true)}>Disconnect and delete it all</Button>
      <Button block variant="secondary" className="mt-2" onClick={() => void end(false)}>Disconnect, keep my hours of sleep</Button>
      <p className="mt-3 text-sm text-muted">Nights you typed yourself always stay. A backup file you made before still has the old numbers.</p>
    </Sheet>}
  </>
}
