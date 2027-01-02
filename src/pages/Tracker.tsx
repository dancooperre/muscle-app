import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Sheet } from '../components/food'
import { nightText } from '../components/TrackedNight'
import { refreshTracker } from '../components/TrackerSync'
import { Button, Card, LinkButton, Screen, Why, cx, inputCls } from '../components/ui'
import { exactText } from '../lib/sleep'
import { toast } from '../lib/toast'
import { careful, codeOf, connectUrl, dayName, endTracker, isWaiting, lastDays, setTrackerTest, takeCode, takeTrackerKey, trackerKey, trackerOn, type TrackDay } from '../lib/tracker'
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
  const [on, setOn] = useState(trackerOn), [note, setNote] = useState<string>(), [copy, setCopy] = useState<string>(), [busy, setBusy] = useState(false)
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
    if (test) { setTrackerTest(test === '1'); setOn(trackerOn()) }
    if (no) setNote(NO[no] ?? NO.failed)
    else if (state && key) { if (takeTrackerKey(state, key) === 'in') connected(); else setCopy(codeOf(state, key)) }
    if (test || state) setQ({}, { replace: true })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, setQ])

  const top = { title: 'My watch or band', action: <LinkButton to="/progress" size="sm" icon="back">Progress</LinkButton> }
  if (copy) return <Screen {...top}><CopyCode code={copy} /></Screen>
  if (!on) return <Screen {...top}><Card><h2 className="font-bold">Not open yet</h2><p className="mt-1 text-sm text-muted">Connecting a watch is still being tested. You can type in your sleep for now.</p><LinkButton to="/progress" block className="mt-3">My sleep</LinkButton></Card></Screen>
  return (
    <Screen {...top}>
      {note && <Card tone="flat"><p role="status" className="font-semibold">{note}</p></Card>}
      {t && !t.out && trackerKey() ? <Connected busy={busy} onLoad={() => void load()} /> : <Connect again={!!t} go={go} onIn={connected} />}
      {t && <Days />}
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
        {!young && <li><b>Heart rate:</b> your resting heart rate, the average, lowest and highest of the day, and how much the time between beats changes (HRV).</li>}
        {!young && <li><b>Movement:</b> your steps and the workouts your watch saw.</li>}
      </ul>
      <h3 className="mt-4 font-semibold">Where it goes</h3>
      <p className="mt-1 text-sm">It passes through our small server, which saves none of it, and is kept on this phone. It is also in a backup file if you make one. Nobody else gets it. We can only read, and you can disconnect and delete it at any time.</p>
      <p className="mt-3 text-sm">It never changes your plan by itself. After a short night we ask first.</p>
      {young && <label className="mt-4 flex min-h-11 items-start gap-3 rounded-2xl bg-surface2 p-3 text-sm font-semibold"><input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-accent" checked={parent} onChange={(e) => setParent(e.target.checked)} />My parent or guardian is here, read this, and says yes.</label>}
      <Button size="lg" block className="mt-4" disabled={young && !parent} onClick={() => { if (young && tracker) setTracker({ ...tracker, parent: true }); const url = connectUrl(young); setAsked(true); go(url) }}>Agree and sign in with Google</Button>
      <LinkButton to="/progress" block variant="ghost" className="mt-2">No thanks, I will type it in</LinkButton>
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
      <p className="mt-3 text-sm">It looks by itself when you open the app. A new night shows up after your watch has sent it to the Google Health app.</p>
      <LinkButton to="/progress" size="sm" className="mt-3">My sleep</LinkButton>
    </Card>
  )
}
const stages = (n: NonNullable<TrackDay['night']>) => ([['Deep', n.deep], ['REM', n.rem], ['Light', n.light], ['Awake', n.awake]] as const).filter((x) => x[1] !== undefined).map(([k, m]) => `${k} ${exactText(m! / 60)}`).join(', ')

/** Everything it measured, as it is. No scores, no goals and no judging, at any age. */
function Days() {
  const t = useStore((s) => s.tracker)!, [n, setN] = useState(7), all = Object.keys(t.days).length, list = lastDays(t, n)
  if (!list.length) return null
  return (
    <Card>
      <h2 className="font-bold">Day by day</h2>
      <ul className="mt-2 divide-y divide-line">{list.map((d) => (
        <li key={d.date} className="py-3 text-sm">
          <p className="font-semibold">{dayName(d.date)}</p>
          {d.night && <p>Slept {nightText(d.night)}</p>}
          {(d.rest !== undefined || d.avg !== undefined || d.hrv !== undefined) && <p>{[d.rest !== undefined && `Resting heart rate ${d.rest}`, d.avg !== undefined && `average ${d.avg}`, d.low !== undefined && d.high !== undefined && `from ${d.low} to ${d.high}`, d.hrv !== undefined && `HRV ${d.hrv} ms`].filter(Boolean).join(', ').replace(/^./, (x) => x.toUpperCase())}</p>}
          {d.steps !== undefined && <p>{d.steps.toLocaleString('en-US')} steps</p>}
          {d.workouts?.map((w, i) => <p key={i}>{w.name}, {w.mins} min{w.avg ? `, heart rate ${w.avg}` : ''}</p>)}
        </li>
      ))}</ul>
      {all > n && <Button size="sm" variant="ghost" block onClick={() => setN(n + 14)}>Show more days</Button>}
      <p className="mt-2 text-xs text-muted">A watch makes a good guess, it is not a medical device. If a number worries you, ask a doctor.</p>
    </Card>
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
