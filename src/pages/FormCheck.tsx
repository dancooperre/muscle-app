import { hasBack } from '../lib/simple'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import Thumb from '../components/Thumb'
import { Badge, Button, Card, Chip, Row, Screen, SectionTitle, Segmented } from '../components/ui'
import { EXERCISE_BY_ID, type Exercise } from '../data/exercises'
import { FORM_OF, UNSEEN, planFor, type FormPlan } from '../data/form'
import { beep, speak, unlockAudio } from '../lib/audio'
import { check, countReps, ready, type Checked, type Frame } from '../lib/form'
import { draw, openFollower, type Follower } from '../lib/pose'
import { closeCamera, openCamera } from '../lib/scanner'
import { useWakeLock } from '../lib/useWakeLock'
import { ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

export default function FormCheck() {
  const { id = '' } = useParams(), nav = useNavigate(), done = useStore((s) => isComplete(s.profile))
  const ex = EXERCISE_BY_ID[id], plan = planFor(id)
  if (!done) return <Navigate to="/quiz" replace />
  if (ex && plan) return <Check key={id} ex={ex} plan={plan} />
  return (
    <Screen title="Check my form" subtitle="Film a few reps, and hear the one thing to fix.">
      <p className="font-semibold">Which exercise is it?</p>
      <Card className="py-2!"><ul className="divide-y divide-line">{Object.keys(FORM_OF).map((k) => EXERCISE_BY_ID[k]).map((e) => (
        <li key={e.id} className="flex items-center gap-3 py-2"><Thumb ex={e} /><div className="min-w-0 flex-1"><Row title={e.name} onClick={() => nav(`/form/${e.id}`)} /></div></li>))}</ul></Card>
      <p className="text-sm text-muted">More exercises are coming. We add one when we know its right angles and have tested them.</p>
    </Screen>
  )
}

const REPS = 3, LONGEST = 60 // seconds
const NO_CAMERA = { denied: 'The camera is turned off for this app. You can allow it in your browser settings, or pick a video you already have.', none: 'No camera was found. You can pick a video you already have.', failed: 'The camera did not start. Another app may be using it.' }
const HELP = { unseen: 'Step back until I can see your whole body.', side: 'Turn sideways to the phone.', front: 'Face the phone.' }
interface Still { t: number; pic: string }
interface Taken { result: Checked; still?: { pic: string; frame: Frame; ring: number }; before?: string }

function Check({ ex, plan }: { ex: Exercise; plan: FormPlan }) {
  const nav = useNavigate(), { prefs, form, setForm } = useStore()
  const [aim, setAim] = useState(0), [who, setWho] = useState<'me' | 'friend'>('me')
  const [step, setStep] = useState<'ask' | 'film' | 'read'>('ask'), [file, setFile] = useState<File>(), [err, setErr] = useState<string>(), [got, setGot] = useState<Taken>()
  const pick = useRef<HTMLInputElement>(null), last = useRef<string>(undefined)
  const a = plan.aims[aim], say = useCallback((t: string) => { if (prefs.voice) speak(t) }, [prefs.voice])
  useEffect(() => () => { try { window.speechSynthesis?.cancel() } catch { /* not supported */ } }, [])
  const top = () => window.scrollTo({ top: 0 })
  const start = () => { unlockAudio(); setErr(undefined); setGot(undefined); setStep('film'); top(); say(`Okay. ${plan.setup[a.view]}`) }
  const end = useCallback((frames: Frame[], stills: Still[]) => {
    const result = check(frames, plan, a.view, a.rule), before = last.current
    if (result.ok) {
      const fix = result.faults[0], rule = plan.rules.find((r) => r.id === fix), w = fix ? result.when[fix] : undefined
      const near = <T extends { t: number }>(l: T[], t: number) => l.reduce<T | undefined>((b, x) => (!b || Math.abs(x.t - t) < Math.abs(b.t - t) ? x : b), undefined)
      const pic = w && near(stills, w.t), frame = pic && near(frames, pic.t)
      last.current = fix
      setForm(ex.id, { date: ymd(new Date()), reps: result.reps, ...(fix ? { fix } : {}) })
      setGot({ result, ...(pic && frame ? { still: { pic: pic.pic, frame, ring: w.joint } } : {}), before })
      say(rule ? `${rule.why} ${rule.fix}` : 'That looked good. I saw nothing to fix.')
    } else { setGot({ result, before }); say(UNSEEN[result.why]) }
    setFile(undefined); setStep('ask'); top()
  }, [a, plan, ex.id, say, setForm])
  const stop = useCallback((why?: string) => { setErr(why); setFile(undefined); setStep('ask') }, [])

  if (step === 'film') return <Film plan={plan} view={a.view} setup={plan.setup[a.view]!} friend={who === 'friend'} say={say} beeps={prefs.beep} onEnd={end} onStop={stop} />
  if (step === 'read' && file) return <ReadVideo file={file} onEnd={end} onStop={stop} />
  const back = <Button size="sm" variant="secondary" icon="back" onClick={() => (hasBack() ? nav(-1) : nav(`/exercises/${ex.id}`, { replace: true }))}>Back</Button>
  if (got) return <Screen title={ex.name} action={back}><Answer got={got} plan={plan} onAgain={start} onOther={() => { last.current = undefined; setGot(undefined) }} /></Screen>
  const note = form[ex.id], old = plan.rules.find((r) => r.id === note?.fix)
  return (
    <Screen title="Check my form" subtitle={ex.name} action={back}>
      <p><Badge tone="accent">Beta, still being tested</Badge></p>
      {err && <p role="status" className="text-sm font-semibold">{err}</p>}
      {old && <Card tone="hero"><p className="text-sm text-muted">Last time</p><p className="font-semibold">{old.fix}</p></Card>}
      <Card>
        <h2 className="font-bold" id="which">Which rep are you trying to fix?</h2>
        <div role="group" aria-labelledby="which" className="mt-3 flex flex-wrap gap-2">{plan.aims.map((x, k) => <Chip key={x.label} on={k === aim} onClick={() => setAim(k)}>{x.label}</Chip>)}</div>
        <p className="mt-4 text-sm">{plan.setup[a.view]} Your whole body must be in the picture.</p>
        <div className="mt-4"><Segmented label="Who films" value={who} onChange={setWho} options={[{ v: 'me', label: 'I film myself' }, { v: 'friend', label: 'A friend films' }]} /></div>
        <Button block size="lg" className="mt-4" onClick={start}>Start</Button>
        <Button block variant="ghost" size="sm" className="mt-2" onClick={() => pick.current?.click()}>Use a video I already have</Button>
        <input ref={pick} type="file" accept="video/*" className="hidden" aria-label="Pick a video" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { unlockAudio(); setErr(undefined); setFile(f); setStep('read'); top() } }} />
      </Card>
      <Card>
        <h2 className="font-bold">Good to know</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
          <li>The video stays on your phone and is thrown away right after. Only the tip is saved.</li>
          <li>The camera sees angles and movement. It can not feel a muscle, see if your lower back rounds, or see your grip.</li>
          <li>Use a light weight, and stop if something hurts. This is a training tip, not medical advice.</li>
          <li>The first time downloads about 24 MB.</li>
        </ul>
      </Card>
    </Screen>
  )
}

function Answer({ got, plan, onAgain, onOther }: { got: Taken; plan: FormPlan; onAgain: () => void; onOther: () => void }) {
  const { result: r, still, before } = got, [copied, setCopied] = useState(false)
  const again = <div className="grid gap-2"><Button block size="lg" onClick={onAgain}>Try again</Button><Button block variant="secondary" onClick={onOther}>Check something else</Button></div>
  if (!r.ok) return <><Card tone="hero"><h2 className="text-lg font-bold">No answer this time</h2><p role="status" className="mt-1">{UNSEEN[r.why]}</p></Card>{again}</>
  const rules = plan.rules.filter((x) => x.view === r.view), of = (id: string | undefined) => rules.find((x) => x.id === id), first = of(r.faults[0]), next = r.faults.slice(1).map(of), was = of(before)
  const copy = async () => { try { await navigator.clipboard.writeText(JSON.stringify({ view: r.view, faults: r.faults, reps: r.numbers })); setCopied(true) } catch { setCopied(false) } }
  return (
    <>
      {was && !r.faults.includes(was.id) && r.fine.includes(was.id) && <Card tone="hero"><p role="status" className="font-bold">You fixed it. {was.good}</p></Card>}
      <Card tone="hero">
        <p className="text-sm text-muted">{r.reps === 1 ? 'I saw 1 rep' : `I saw ${r.reps} reps`}</p>
        <h2 className="mt-1 text-xl font-extrabold">{first ? first.fix : 'That looked good'}</h2>
        <p className="mt-2">{first ? first.why : 'I saw nothing to fix from this side.'}</p>
      </Card>
      {still && <Picture {...still} />}
      {next.length > 0 && <Card><h2 className="font-bold">After that</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{next.map((x) => x && <li key={x.id}>{x.fix}</li>)}</ul></Card>}
      {plan.blind && <Card><h2 className="font-bold">Check this yourself</h2><p className="mt-1 text-sm">{plan.blind}</p></Card>}
      {r.fine.length > 0 && <Card><h2 className="font-bold">What went well</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{r.fine.map((id) => <li key={id}>{of(id)?.good}</li>)}</ul></Card>}
      {again}
      <div>
        <SectionTitle>This is still being tested</SectionTitle>
        <p className="text-sm text-muted">One camera can be off by a few degrees, so only clear mistakes are named. If a tip was wrong, copy the measurements. They are only angles and times, with no picture and nothing about you.</p>
        <Button size="sm" variant="secondary" className="mt-2" onClick={() => void copy()}>{copied ? 'Copied' : 'Copy the measurements'}</Button>
      </div>
    </>
  )
}

function Picture({ pic, frame, ring }: { pic: string; frame: Frame; ring: number }) {
  const c = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let gone = false
    const img = new Image()
    img.onload = () => { const e = c.current; if (gone || !e) return; e.width = img.width; e.height = img.height; e.getContext('2d')?.drawImage(img, 0, 0); draw(e, frame, ring) }
    img.src = pic
    return () => { gone = true }
  }, [pic, frame, ring])
  return <canvas ref={c} role="img" aria-label="The moment to fix, with a ring around the place to look at" className="mx-auto max-h-[60vh] max-w-full rounded-2xl" />
}

/** Small pictures of the last minute, only in memory, to show the moment of a mistake. */
function camera() {
  const c = document.createElement('canvas'), stills: Still[] = []
  return { stills, take: (v: HTMLVideoElement, t: number) => { if (t - (stills.at(-1)?.t ?? -1) < 0.1) return; const k = 480 / Math.max(v.videoWidth, v.videoHeight); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height); stills.push({ t, pic: c.toDataURL('image/jpeg', 0.7) }) } }
}
const NO_READER = 'The form checker could not be loaded. Check your internet and try again.'

interface FilmProps { plan: FormPlan; view: 'side' | 'front'; setup: string; friend: boolean; say: (t: string) => void; beeps: boolean; onEnd: (f: Frame[], s: Still[]) => void; onStop: (why?: string) => void }
/** Hands-free: it waits until it sees them, counts down, films 3 reps and stops by itself. */
function Film({ plan, view, setup, friend, say, beeps, onEnd, onStop }: FilmProps) {
  const video = useRef<HTMLVideoElement>(null), over = useRef<HTMLCanvasElement>(null), finish = useRef<() => void>(() => undefined)
  const [line, setLine] = useState('Getting the camera ready...'), [reps, setReps] = useState<number>()
  useWakeLock(true)
  useEffect(() => {
    const v = video.current
    if (!v) return
    let gone = false, stream: MediaStream | undefined, eye: Follower | undefined, raf = 0
    const frames: Frame[] = [], cam = camera()
    const quit = (why?: string) => { if (!gone) onStop(why) }
    void (async () => {
      const s = await openCamera(v, friend ? 'environment' : 'user')
      if (typeof s === 'string') return quit(NO_CAMERA[s])
      if (gone) return closeCamera(s)
      stream = s
      try { eye = await openFollower() } catch { return quit(NO_READER) }
      if (gone) return eye.close()
      setLine(setup)
      let mode: 'find' | 'count' | 'go' = 'find', since: number | undefined, told = '', toldAt = performance.now() + 4000, begin = 0, shown = 0, seen = -1
      const tell = (t: string, now: number) => { if (t === told && now - toldAt < 9000) return; if (now < toldAt && mode === 'find') return; told = t; toldAt = now; setLine(t); say(t) }
      const done = () => { if (!gone) onEnd(frames, cam.stills) }
      finish.current = () => (frames.length ? done() : quit())
      const tick = () => {
        if (gone || !eye) return
        raf = requestAnimationFrame(tick)
        if (v.currentTime === seen) return // the same picture as before
        seen = v.currentTime
        const now = performance.now(), f = eye.see(v, now), c = over.current
        if (c) { if (c.width !== v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight } c.getContext('2d')?.clearRect(0, 0, c.width, c.height); draw(c, f) }
        if (mode === 'find') {
          const r = ready(f, plan, view)
          if (r !== 'yes') { since = undefined; return tell(r === 'down' ? plan.lying ?? HELP.unseen : HELP[r], now) }
          since ??= now
          if (now - since > 800) { mode = 'count'; begin = now + 3000; setLine('I see you. Get ready.'); say('I see you. Get ready.') }
        } else if (mode === 'count') {
          const left = Math.ceil((begin - now) / 1000)
          if (left > 0) return setLine(`Starting in ${left}`)
          mode = 'go'; begin = now; setReps(0); setLine(`Do ${REPS} slow reps`); if (beeps) beep(1200, 250)
        } else {
          if (f) { frames.push(f); cam.take(v, f.t) }
          const n = countReps(frames, plan, view)
          if (n > shown) { shown = n; setReps(n); if (beeps) beep() }
          if (n >= REPS || now - begin > LONGEST * 1000) done()
        }
      }
      tick()
    })()
    const hidden = () => { if (document.hidden) quit() }
    document.addEventListener('visibilitychange', hidden)
    return () => { gone = true; cancelAnimationFrame(raf); closeCamera(stream); eye?.close(); document.removeEventListener('visibilitychange', hidden) }
  }, [plan, view, setup, friend, say, beeps, onEnd, onStop])
  const flip = friend ? '' : '-scale-x-100'
  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-bg safe-x text-text">
      <div className="relative min-h-0 flex-1">
        <video ref={video} muted playsInline autoPlay aria-label="Camera" className={`absolute inset-0 size-full object-contain ${flip}`} />
        <canvas ref={over} aria-hidden className={`absolute inset-0 size-full object-contain ${flip}`} />
        {reps !== undefined && <p className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] rounded-2xl bg-bg/80 px-4 py-2 text-5xl font-extrabold tabular-nums" aria-label={`${reps} reps`}>{reps}</p>}
      </div>
      <div className="space-y-3 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
        <p role="status" className="text-center text-2xl font-extrabold">{line}</p>
        <div className="grid grid-cols-2 gap-2"><Button variant="secondary" onClick={() => onStop()}>Cancel</Button><Button disabled={reps === undefined} onClick={() => finish.current()}>I am done</Button></div>
      </div>
    </div>
  )
}

/** A video from the phone, read picture by picture. */
function ReadVideo({ file, onEnd, onStop }: { file: File; onEnd: (f: Frame[], s: Still[]) => void; onStop: (why?: string) => void }) {
  const [part, setPart] = useState(0)
  useEffect(() => {
    let gone = false, eye: Follower | undefined
    const v = document.createElement('video'), url = URL.createObjectURL(file)
    v.muted = true; v.playsInline = true; v.preload = 'auto'
    const quit = (why?: string) => { if (!gone) onStop(why) }
    void (async () => {
      const wait = (type: string) => new Promise<void>((ok, no) => { v.addEventListener(type, () => ok(), { once: true }); v.addEventListener('error', () => no(new Error('video')), { once: true }) })
      try { const loaded = wait('loadeddata'); v.src = url; v.load(); await loaded } catch { return quit('This video could not be opened. Try another one.') }
      try { eye = await openFollower() } catch { return quit(NO_READER) }
      const frames: Frame[] = [], cam = camera(), end = Math.min(v.duration || 0, LONGEST)
      try {
        for (let t = 0; t < end && !gone; t += 1 / 12) {
          const there = wait('seeked'); v.currentTime = t; await there
          if (gone) return
          const f = eye.see(v, t * 1000)
          if (f) { frames.push(f); cam.take(v, f.t) }
          setPart(t / end)
        }
      } catch { return quit('This video could not be read. Try another one.') }
      if (!gone) onEnd(frames, cam.stills)
    })()
    return () => { gone = true; eye?.close(); v.removeAttribute('src'); URL.revokeObjectURL(url) }
  }, [file, onEnd, onStop])
  return (
    <Screen title="Looking at your reps">
      <Card><p role="status" className="font-semibold">Reading your video: {Math.round(part * 100)}%</p><p className="mt-1 text-sm text-muted">It stays on your phone. Keep the app open.</p><Button block variant="secondary" className="mt-4" onClick={() => onStop()}>Cancel</Button></Card>
    </Screen>
  )
}
