import { useState } from 'react'
import { HEART_SOURCES as S } from '../data/heart'
import { isBadDay } from '../lib/daycheck'
import { NEED, TAPS, addTap, asksHeart, paceOf, pulseOf, regularOf, walkOf } from '../lib/heart'
import { toast } from '../lib/toast'
import { dayName, seenDays, type Half, type TrackDay } from '../lib/tracker'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import { Sheet } from './food'
import { Button, Card, IconButton, Stat, Why } from './ui'

const PATH = 'M12 21s-7.5-4.6-9.6-9.2C.9 8.400 2.900 4.500 6.600 4.500c2.300 0 4.100 1.300 5.400 3.200 1.300-1.900 3.100-3.200 5.400-3.200 3.700 0 5.700 3.900 4.200 7.300C19.500 16.400 12 21 12 21z'
/** Beats as fast as their own heart. It stands still when the phone asks for less motion. */
const Beating = ({ bpm }: { bpm?: number }) => <svg aria-hidden viewBox="0 0 24 24" className={`size-14 shrink-0 fill-accent ${bpm ? 'heartbeat' : 'opacity-40'}`} style={bpm ? { animationDuration: `${60 / bpm}s` } : undefined}><path d={PATH} /></svg>

const useSeen = () => { const { tracker, numbers, checks } = useStore(); return seenDays(tracker, numbers, checks) }

/** "Want a shorter workout today?" after a morning with a faster heart. It changes nothing before they answer. */
export function HeartAsk() {
  const { checks, setCheck, sessions, dropDraft, profile } = useStore(), today = ymd(new Date()), r = regularOf(useSeen(), today), c = checks[today], young = (profile.age ?? 0) < 18
  if (!r.up) return null
  const say = (heart: 'easy' | 'keep') => { const next = { ...c, heart }; if (sessions[today]?.trimmed && isBadDay(c, profile.age) !== isBadDay(next, profile.age)) dropDraft(today); setCheck(today, next); toast(heart === 'easy' ? 'One set less for each exercise today.' : 'Your workout stays the same.') }
  return (
    <Card>
      <h2 className="font-bold">Your heart beats faster than normal today</h2>
      <p className="mt-1 text-sm">{r.up.bpm} at rest, about {r.up.over} more than your regular{r.up.days > 1 ? `, for ${r.up.days} days in a row` : ''}. A short night, a hard workout, stress, heat or getting sick can do that. Want a shorter workout today?</p>
      <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" onClick={() => say('easy')}>Yes, one set less</Button><Button size="sm" variant="secondary" onClick={() => say('keep')}>No, keep it all</Button></div>
      <p className="mt-3 text-sm text-muted">Feeling sick, dizzy, short of breath or chest pain? Do not train. {young ? 'Tell a parent or another adult right away.' : 'Get medical help.'}</p>
    </Card>
  )
}
/** For Plan: is there something to ask this morning? */
export const useHeartAsk = (): boolean => { const { checks, profile } = useStore(), today = ymd(new Date()); return asksHeart(regularOf(useSeen(), today), checks[today], profile.age) }

/** What is normal for them, and what it is good for. */
export function HeartCard() {
  const { profile, health, checks } = useStore(), seen = useSeen(), today = ymd(new Date()), r = regularOf(seen, today), pace = paceOf(r, { age: profile.age, health }), [tap, setTap] = useState(false)
  const young = (profile.age ?? 0) < 18, doctor = young ? 'a parent and a doctor' : 'a doctor', left = NEED - r.days
  return <>
    {asksHeart(r, checks[today], profile.age) && <HeartAsk />}
    <Card>
      <h2 className="text-lg font-bold">Your regular heartbeat</h2>
      <div className="mt-3 flex items-center gap-4">
        <Beating bpm={r.bpm} />
        {r.bpm !== undefined ? <div><p className="text-3xl font-extrabold">{r.bpm} <span className="text-base font-semibold text-muted">beats a minute</span></p><p className="text-sm">At rest. {r.from} to {r.to} is a normal day for you.</p></div>
          : <p className="text-sm">{r.days ? `${left} more ${left === 1 ? 'day' : 'days'} with your resting heart rate, and we know what is regular for you.` : `Fill in your resting heart rate on ${NEED} days, and we learn what is regular for you.`}</p>}
      </div>
      {r.change !== undefined && <p className="mt-3 text-sm">{r.change < 0 ? `About ${-r.change} beats slower than a month ago. Regular training, mostly cardio, can do that: your heart moves more blood with each beat.` : `About ${r.change} beats faster than a month ago. Less sleep, less cardio, stress or heat can do that.`}</p>}
      {r.talk === 'high' && <p className="mt-3 rounded-2xl bg-surface2 p-3 text-sm font-semibold">Over 100 at rest, again and again, is a reason to talk to {doctor} before you train hard.</p>}
      {r.talk === 'low' && <p className="mt-3 text-sm">Under 60 is common when you are fit. If you hardly train, or feel dizzy, faint or short of breath, talk to {doctor}.</p>}
      {pace && <div className="mt-4 rounded-2xl bg-surface2 p-3"><h3 className="font-semibold">Your pace for cardio</h3><dl className="mt-2 grid grid-cols-2 gap-3"><div><dt className="text-sm text-muted">Easy</dt><dd className="text-lg font-extrabold">{pace.easy[0]} to {pace.easy[1]}</dd></div><div><dt className="text-sm text-muted">Hard</dt><dd className="text-lg font-extrabold">{pace.hard[0]} to {pace.hard[1]}</dd></div></dl><p className="mt-2 text-sm">Beats a minute, worked out from your age and your own resting heart rate. On easy days you can still talk in full sentences. Some medicines slow your heart, and then these numbers do not fit: ask your doctor.</p></div>}
      <Button block variant="secondary" className="mt-4" onClick={() => setTap(true)}>Measure it now, no watch</Button>
      <Why>We take the middle of your last 30 days, so one odd day does not count. Most people move about 3 beats in a week. We only hold you against yourself, never against others. Sources: {Object.values(S).map((x, i) => <span key={x.url}>{i > 0 && ', '}<a className="underline" href={x.url} target="_blank" rel="noreferrer">{x.name}</a></span>)}.</Why>
    </Card>
    {tap && <Pulse onClose={() => setTap(false)} />}
  </>
}

type Doing = 'rest' | 'after' | 'now'
const DOING: [Doing, string, string][] = [['rest', 'No, I am resting', 'Just woke up, or sitting still'], ['after', 'I just finished', 'A run, a workout, sport or play, in the last hour or two'], ['now', 'I am moving right now', 'Walking, running or training']]
/**
 * They feel their pulse and tap along. First we ask if they just moved (Dan, January 2, 2027: "if they just finished running,
 * their heart rate's higher"): only a pulse at rest counts for the regular heartbeat. Nothing is saved before Save.
 */
function Pulse({ onClose }: { onClose: () => void }) {
  const { numbers, setNumbers } = useStore(), [taps, setTaps] = useState<number[]>([]), beat = (t: number) => setTaps((l) => addTap(l, t)), today = ymd(new Date()), bpm = pulseOf(taps), [doing, setDoing] = useState<Doing>(), id = doing === 'rest' ? 'rest' as const : 'move' as const, had = numbers[today]?.[id]
  if (!doing) return (
    <Sheet title="Measure your heartbeat" onClose={onClose}>
      <p className="font-semibold">Did you just move, or are you moving now?</p>
      <p className="mt-1 text-sm">Moving makes your heart beat faster, so only a pulse at rest counts as your regular one.</p>
      <div className="mt-3 space-y-2">{DOING.map(([d, label, hint]) => <button key={d} type="button" onClick={() => setDoing(d)} className="block min-h-14 w-full rounded-2xl bg-surface2 p-3 text-left"><b className="block">{label}</b><span className="text-sm text-muted">{hint}</span></button>)}</div>
    </Sheet>
  )
  return (
    <Sheet title="Measure your heartbeat" onClose={onClose}>
      <p className="text-sm">{doing === 'rest' ? 'Best in the morning, before you get up. Else sit still for 5 minutes first.' : doing === 'now' ? 'Stop or slow down first, so you can feel it.' : 'Your heart can stay faster for an hour or two.'}{doing !== 'rest' && ' This one does not count for your regular heartbeat.'} Put two fingers on the inside of your wrist, below your thumb, until you feel the beat.</p>
      <button type="button" onPointerDown={(e) => { if (e.button === 0) beat(e.timeStamp) }} onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); beat(e.timeStamp) } }} className="mt-4 flex h-44 w-full touch-manipulation select-none flex-col items-center justify-center gap-2 rounded-3xl border-2 border-accent bg-accent/10 active:scale-[.98]">
        <svg aria-hidden viewBox="0 0 24 24" className="size-14 fill-accent"><path d={PATH} /></svg>
        <span className="text-lg font-bold">Tap with each beat</span>
      </button>
      <p role="status" className="mt-3 text-center">{bpm ? <><b className="text-3xl font-extrabold">{bpm}</b> beats a minute</> : taps.length >= TAPS ? 'That does not look like a heartbeat. Start again.' : `${TAPS - taps.length} more taps`}</p>
      {bpm && had !== undefined && <p className="mt-1 text-center text-sm text-muted">This replaces the {had} you have for today.</p>}
      <Button size="lg" block className="mt-4" disabled={!bpm} onClick={() => { setNumbers(today, { ...numbers[today], [id]: bpm }); onClose(); toast(id === 'rest' ? `${bpm} saved as today's resting heart rate.` : `${bpm} saved as your heart rate while active. Measure again when you are rested.`) }}>{id === 'rest' ? "Save as today's resting heart rate" : 'Save as heart rate while active'}</Button>
      {taps.length > 0 && <Button block variant="ghost" className="mt-1" onClick={() => setTaps([])}>Start again</Button>}
    </Sheet>
  )
}

/** Steps, for everyone who types or measures them. */
export function WalkCard() {
  const w = walkOf(useSeen(), ymd(new Date())), n = (x: number) => x.toLocaleString('en-US')
  if (w.today === undefined && w.usual === undefined) return null
  return (
    <Card>
      <h2 className="text-lg font-bold">Your walking</h2>
      <div className="mt-3 grid grid-cols-2 gap-3"><Stat label="Steps today" value={w.today === undefined ? '–' : n(w.today)} /><Stat label="Steps on a usual day" value={w.usual === undefined ? '–' : n(w.usual)} /></div>
      {w.usual === undefined ? <p className="mt-3 text-sm">3 days with steps in the last week show your usual day.</p>
        : w.change !== undefined && Math.abs(w.change) >= 500 ? <p className="mt-3 text-sm">{n(Math.abs(w.change))} {w.change > 0 ? 'more' : 'fewer'} a day than the week before.</p> : w.change !== undefined && <p className="mt-3 text-sm">About the same as the week before.</p>}
    </Card>
  )
}

const W = 480, clockOf = (k: number) => `${Math.floor(k / 2) % 12 || 12}:${k % 2 ? '30' : '00'} ${k < 24 ? 'AM' : 'PM'}`
const H = 120
/** The line, broken where the watch was off. */
const runs = (l: readonly Half[], gap = 1): [number, number][][] => l.reduce<[number, number][][]>((out, v, k) => { if (v === null) return out; const r = out[out.length - 1], last = r?.[r.length - 1]; if (last && k - last[0] <= gap) r.push([k, v]); else out.push([[k, v]]); return out }, [])
/** A whole day of a watch: the heart rate, and the steps below it on the same clock. */
export function DayCard() {
  const t = useStore((s) => s.tracker), seen = useSeen(), today = ymd(new Date()), days = Object.keys(t?.days ?? {}).filter((d) => t!.days[d].beats || t!.days[d].walk || t!.days[d].fine).sort()
  const [back, setBack] = useState(0), date = days[days.length - 1 - back]
  if (!date) return null
  return (
    <Card>
      <h2 className="text-lg font-bold">All day long</h2>
      <div className="mt-2 flex items-center gap-2"><IconButton icon="back" label="Earlier day" disabled={back >= days.length - 1} onClick={() => setBack(back + 1)} /><p role="status" className="flex-1 text-center font-semibold">{date === today ? 'Today' : dayName(date)}</p><IconButton icon="chevron" label="Later day" disabled={back === 0} onClick={() => setBack(back - 1)} /></div>
      <DayChart key={date} day={t!.days[date]} regular={regularOf(seen, today).bpm} />
    </Card>
  )
}
function DayChart({ day, regular }: { day: TrackDay; regular?: number }) {
  const beats = day.beats ?? [], walk = day.walk ?? [], fine = day.fine, N = fine ? 1440 : 48, per = N / 48, line = fine ?? beats, has = (k: number) => (beats[k] ?? null) !== null || (walk[k] ?? null) !== null, last = Array.from({ length: 48 }, (_, k) => k).filter(has).pop() ?? 0
  const [at, setAt] = useState(() => (fine ? Math.max(last * per, fine.reduce<number>((a, v, k) => (v === null ? a : k), 0)) : last)), [table, setTable] = useState(false), x = (k: number, n = 48) => ((k + 0.5) / n) * W, half = Math.floor(at / per)
  const nums = [...line.filter((v): v is number => v !== null), ...(regular ? [regular] : [])], lo = Math.floor((Math.min(...nums) - 4) / 10) * 10, hi = Math.ceil((Math.max(...nums) + 4) / 10) * 10, y = (v: number) => H - ((v - lo) / (hi - lo)) * H
  const most = Math.max(...walk.map((v) => v ?? 0), 1), said = (k: number) => (has(k) ? [(beats[k] ?? null) !== null && `heart rate ${beats[k]}`, (walk[k] ?? null) !== null && `${walk[k]!.toLocaleString('en-US')} steps`].filter(Boolean).join(', ') : 'nothing measured')
  const now = fine ? `${fine[at] === null ? 'no heart rate' : `heart rate ${fine[at]}`}${(walk[half] ?? null) === null ? '' : `, ${walk[half]!.toLocaleString('en-US')} steps this half hour`}` : said(at), time = fine ? `${Math.floor(at / 60) % 12 || 12}:${String(at % 60).padStart(2, '0')} ${at < 720 ? 'AM' : 'PM'}` : clockOf(at)
  const mark = <line x1={x(at, N)} x2={x(at, N)} y1="0" y2={H} className="stroke-muted" strokeWidth="1" vectorEffect="non-scaling-stroke" />
  return (
    <figure className="mt-3">
      <p className="text-sm"><b>{time}</b>: {now}</p>
      <div className="relative">
        {nums.length > (regular ? 1 : 0) && <>
          <p className="mt-2 flex justify-between text-xs text-muted"><span>Heart rate, {lo} to {hi}</span>{regular && <span className="flex items-center gap-1.5"><span aria-hidden className="w-4 border-t-2 border-dashed border-text" />Your regular, {regular}</span>}</p>
          <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-32 w-full overflow-visible border-b border-line">
            {mark}
            {regular && <line x1="0" x2={W} y1={y(regular)} y2={y(regular)} className="stroke-text" strokeWidth="1.5" strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />}
            {runs(line, fine ? 5 : 1).map((r) => <polyline key={r[0][0]} points={(r.length > 1 ? r : [[r[0][0] - 0.3, r[0][1]], [r[0][0] + 0.3, r[0][1]]]).map(([k, v]) => `${x(k, N)},${y(v)}`).join(' ')} className="fill-none stroke-accent" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}
          </svg>
        </>}
        {walk.some((v) => v !== null) && <>
          <p className="mt-3 text-xs text-muted">Steps in each half hour, up to {most.toLocaleString('en-US')}</p>
          <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-16 w-full border-b border-line">
            {mark}
            {walk.map((v, k) => (v ? <rect key={k} x={x(k) - 4} width="8" y={H - (v / most) * H} height={(v / most) * H} className={k === half ? 'fill-text' : 'fill-accent'} /> : null))}
          </svg>
        </>}
        <input type="range" min={0} max={N - 1} value={at} aria-label="Time of the day" aria-valuetext={`${time}, ${now}`} onChange={(e) => setAt(Number(e.target.value))} className="peer absolute inset-0 size-full cursor-pointer touch-pan-y opacity-0" />
        <span aria-hidden className="pointer-events-none absolute -inset-1 rounded-xl peer-focus-visible:outline-2 peer-focus-visible:outline-accent" />
      </div>
      <div aria-hidden className="mt-1 flex justify-between text-xs text-muted">{['12 AM', '6 AM', '12 PM', '6 PM', '12 AM'].map((h, i) => <span key={i}>{h}</span>)}</div>
      <p className="mt-2 text-xs text-muted">Slide over it to see {fine ? 'every minute' : 'a time'}. A gap means your watch was off.</p>
      <Button size="sm" variant="ghost" aria-expanded={table} onClick={() => setTable(!table)}>{table ? 'Hide the numbers' : 'Show the numbers'}</Button>
      {table && <div className="max-h-64 overflow-y-auto"><table className="w-full text-left text-sm tabular-nums"><thead><tr className="text-muted"><th className="py-1 font-medium">Time</th><th className="py-1 font-medium">Heart rate</th><th className="py-1 font-medium">Steps</th></tr></thead><tbody>{Array.from({ length: 48 }, (_, k) => k).filter(has).map((k) => <tr key={k} className="border-t border-line"><td className="py-1.5">{clockOf(k)}</td><td>{beats[k] ?? ''}</td><td>{walk[k]?.toLocaleString('en-US') ?? ''}</td></tr>)}</tbody></table></div>}
    </figure>
  )
}
