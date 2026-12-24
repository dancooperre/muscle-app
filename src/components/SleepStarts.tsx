import { useState } from 'react'
import { HIGH_START, MIDDLE_START } from '../data/schooltimes'
import { clock, minsOf } from '../lib/dayline'
import { isTime } from '../lib/freetime'
import { bellSearch, KINDS_FOR, nameOf, READY, stillOn, timeProblem, typicalSchool, whenFor, type SleepStart, type SportWhen } from '../lib/sleepplan'
import { shortDate } from '../lib/timeset'
import { toast } from '../lib/toast'
import { addDays, ymd } from '../lib/week'
import { useStore } from '../store'
import Icon from './Icon'
import { Button, Card, Chip, Field, inputCls } from './ui'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], WORKDAYS = [0, 1, 2, 3, 4], grid = 'grid grid-cols-[repeat(auto-fill,minmax(3.75rem,1fr))] gap-1.5'
const two = 'mt-4 grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-3'
const FIRST: Record<SleepStart['kind'], number[]> = { work: WORKDAYS, school: WORKDAYS, sport: [], other: [] }
const daysText = (d: number[]) => (d.length === 7 ? 'Every day' : d.join() === '0,1,2,3,4' ? 'Monday to Friday' : d.join() === '5,6' ? 'Weekends' : d.map((x) => DAYS[x]).join(', '))
const long = (m: number) => (m < 60 ? `${m} min` : m === 60 ? '1 hour' : m === 75 ? '1¼ hours' : m === 90 ? '1½ hours' : `${m / 60} hours`)
const pm = (t: string) => clock(minsOf(t))
/** From 2 PM nobody has to get up for it, so we do not ask how long before. */
const NOT_MORNING = 840
type First = Partial<SleepStart>

/** Everything they must be on time for: work, school, sports before or after it, games. Each one with its own days and times. */
export default function SleepStarts({ age }: { age: number }) {
  const { planner, setPlanner } = useStore(), today = ymd(new Date()), minor = age < 18, list = stillOn(planner.starts ?? [], today)
  const [open, setOpen] = useState<string>(), [fresh, setFresh] = useState<First>(), [ask, setAsk] = useState(false)
  const school = list.find((s) => s.kind === 'school'), props = { age, school, kinds: KINDS_FOR(minor), onCancel: () => { setOpen(undefined); setAsk(false) } }
  const has = (w: SportWhen) => list.some((s) => s.when === w)
  const save = (l: SleepStart[], say: string) => { setPlanner({ starts: l.length ? l : undefined, nights: undefined }); setOpen(undefined); toast(say) }
  const add = (x: SleepStart) => { save([...list, x], 'Saved. Your sleep schedule is ready.'); setAsk(!!school || x.kind === 'school') }
  const start = (f?: First) => { setFresh(f); setOpen('new'); setAsk(false) }
  const sport = (when: SportWhen) => start({ kind: 'sport', when, ...(when === 'before' ? { days: school?.days, ready: school?.ready } : {}) })
  return (
    <Card>
      <h2 className="font-bold">What do you have to be on time for?</h2>
      <p className="mt-1 text-sm text-muted">{minor ? 'School, sports before or after school, games or a job.' : 'Work, sports, school or taking the kids.'} We work out when to get up and when to go to bed.</p>
      <ul className="mt-2 divide-y divide-line">
        {list.map((s) => (
          <li key={s.id}>{open === s.id ? <Form {...props} first={s} onSave={(x) => save(list.map((y) => (y.id === s.id ? x : y)), 'Saved. Your sleep schedule is up to date.')} onDelete={() => save(list.filter((y) => y.id !== s.id), 'Deleted. Your sleep schedule is up to date.')} />
            : <button className="flex min-h-14 w-full items-center gap-3 py-2 text-left" onClick={() => setOpen(s.id)}><span className="min-w-0 flex-1"><span className="block font-semibold">{nameOf(s)}, {pm(s.start)}{s.end && ` to ${pm(s.end)}`}</span><span className="block text-sm text-muted">{s.date ? `Only ${shortDate(s.date)}` : daysText(s.days)}{minsOf(s.start) < NOT_MORNING && `, up ${long(s.ready)} before`}{s.from && s.from > today ? `. On a break until ${shortDate(s.from)}` : ''}</span>{s.guess && <span className="block text-sm">Usual time for schools near you. Tap to put in the real one.</span>}</span><Icon name="edit" size={18} className="shrink-0 text-accent" /></button>}</li>
        ))}
      </ul>
      {ask && !open && (
        <div className="mt-3 rounded-2xl bg-surface2 p-3">
          <p className="font-semibold">{list.some((s) => s.kind === 'sport') ? 'Any other sport times?' : 'Do you have a sport before or after school?'}</p>
          <p className="mt-1 text-sm text-muted">Early practice, weight room, after-school practice and late games all change your sleep.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {!has('before') && <Button size="sm" onClick={() => sport('before')}>Before school</Button>}{!has('after') && <Button size="sm" onClick={() => sport('after')}>After school</Button>}<Button size="sm" onClick={() => sport('game')}>Game</Button><Button size="sm" variant="ghost" onClick={() => setAsk(false)}>{list.some((s) => s.kind === 'sport') ? 'That is all' : 'No sport'}</Button>
          </div>
        </div>
      )}
      {open === 'new' ? <Form {...props} first={fresh} onSave={add} />
        : !open && !ask && list.length < 20 && <Button block variant={list.length ? 'secondary' : 'primary'} icon="plus" className="mt-3" onClick={() => start()}>{list.length ? 'Add another one' : 'Add a time'}</Button>}
    </Card>
  )
}

function Form({ first = {}, kinds, age, school, onSave, onCancel, onDelete }: { first?: First; kinds: ReturnType<typeof KINDS_FOR>; age: number; school?: SleepStart; onSave: (s: SleepStart) => void; onCancel: () => void; onDelete?: () => void }) {
  const [kind, setKind] = useState(first.kind), [when, setWhen] = useState(first.when), [days, setDays] = useState(first.days ?? []), [picked, setPicked] = useState(!!first.days?.length)
  const [once, setOnce] = useState(!!first.date || (!first.id && first.when === 'game')), [date, setDate] = useState(first.date ?? ''), [from, setFrom] = useState(first.from ?? '')
  const [start, setStart] = useState(first.start ?? ''), [end, setEnd] = useState(first.end ?? ''), [guess, setGuess] = useState(first.guess), [ready, setReady] = useState(first.ready ?? 60), [home, setHome] = useState(first.home ?? 60)
  const today = ymd(new Date()), last = ymd(addDays(new Date(), 366)), okDate = date >= today && date <= last, sport = kind === 'sport', team = sport ? whenFor(age < 18 || !!school) : []
  const need = sport && !when, wrong = kind && timeProblem({ kind, when, start, end }, school)
  const ok = !!kind && !need && !wrong && (once ? okDate : days.length > 0) && isTime(start) && (!end || (isTime(end) && end !== start))
  const lateEnd = isTime(end) && isTime(start) && (minsOf(end) >= 1080 || end < start), noEnd = !end && isTime(start) && minsOf(start) >= 1020
  const mins = (id: string, title: string, v: number, set: (n: number) => void) => <><p id={id} className="mt-4 text-sm font-semibold">{title}</p><div role="group" aria-labelledby={id} className={`mt-1.5 ${grid}`}>{READY.map((m) => <Chip key={m} className="px-1!" on={v === m} onClick={() => set(m)}>{long(m)}</Chip>)}</div></>
  const pickWhen = (w: SportWhen) => { setWhen(w); if (!first.id) setOnce(w === 'game'); if (w === 'before' && !picked && school) { setDays(school.days); setReady(school.ready) } }
  return (
    <div className="my-3 rounded-2xl bg-surface2 p-3">
      <p id="ss-kind" className="text-sm font-semibold">What is it?</p>
      <div role="group" aria-labelledby="ss-kind" className="mt-1.5 flex flex-wrap gap-1.5">{kinds.map((k) => <Chip key={k.value} on={kind === k.value} onClick={() => { setKind(k.value); if (k.value !== 'sport') setOnce(false); if (!picked) setDays(FIRST[k.value]) }}>{k.label}</Chip>)}</div>
      {sport && <><p id="ss-when" className="mt-4 text-sm font-semibold">When is it?</p>
        <div role="group" aria-labelledby="ss-when" className="mt-1.5 flex flex-wrap gap-1.5">{team.map((t) => <Chip key={t.value} on={when === t.value} onClick={() => pickWhen(t.value)}>{t.label}</Chip>)}</div>
        {when === 'before' && <p className="mt-2 text-sm text-muted">Practice, weight room or an early class.</p>}</>}
      {kind && !need && <>
        {(sport || kind === 'other') && <><p id="ss-once" className="mt-4 text-sm font-semibold">How often?</p><div role="group" aria-labelledby="ss-once" className="mt-1.5 flex flex-wrap gap-1.5"><Chip on={!once} onClick={() => setOnce(false)}>Every week</Chip><Chip on={once} onClick={() => setOnce(true)}>One day</Chip></div></>}
        {once ? <div className="mt-4"><Field label="Which day?"><input type="date" className={inputCls} min={today} max={last} value={date} onChange={(e) => setDate(e.target.value)} /></Field></div>
          : <><p id="ss-days" className="mt-4 text-sm font-semibold">Which days?</p>
            <div role="group" aria-labelledby="ss-days" className={`mt-1.5 ${grid}`}>{DAYS.map((d, i) => <Chip key={d} className="px-1!" on={days.includes(i)} onClick={() => { setPicked(true); setDays(days.includes(i) ? days.filter((x) => x !== i) : [...days, i].sort((a, b) => a - b)) }}>{d}</Chip>)}</div></>}
        <div className={two}>
          <Field label="Starts at"><input type="time" className={inputCls} value={start} onChange={(e) => { setStart(e.target.value); setGuess(undefined) }} /></Field>
          <Field label={noEnd ? 'Ends at' : 'Ends at (if you know)'}><input type="time" className={inputCls} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
        </div>
        {wrong && <p role="alert" className="mt-2 text-sm text-danger">{wrong}</p>}
        {noEnd && <p className="mt-2 text-sm">Add when it ends, even if it is a guess. Then we can move your bedtime.</p>}
        {kind === 'school' && <SchoolTime age={age} guess={!!guess} onUse={(t) => { setStart(t); setGuess(true) }} />}
        {!once && (kind === 'school' || sport) && <div className="mt-4"><Field label="On a break? Starts again on"><input type="date" className={inputCls} min={today} max={last} value={from} onChange={(e) => setFrom(e.target.value)} /></Field></div>}
        {!(isTime(start) && minsOf(start) >= NOT_MORNING) && mins('ss-ready', 'How long before do you get up? Count getting ready, eating and getting there.', ready, setReady)}
        {lateEnd && mins('ss-home', 'How long after it ends can you be in bed? Count getting home and winding down.', home, setHome)}
        <Button block className="mt-4" disabled={!ok} onClick={() => onSave({ id: first.id ?? `s${Date.now().toString(36)}`, kind, ...(sport && when ? { when } : {}), days: once ? [] : days, ...(once ? { date } : from > today && from <= last ? { from } : {}), ...(kind === 'school' && guess ? { guess } : {}), start, ...(end ? { end } : {}), ready, home })}>Save</Button>
      </>}
      <div className="mt-2 flex flex-wrap gap-2"><Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>{onDelete && <Button size="sm" variant="ghost" onClick={onDelete}>Delete</Button>}</div>
    </div>
  )
}

/** Two ways to a start time: a web search for their school's bell times, or what is usual in their state. */
function SchoolTime({ age, guess, onUse }: { age: number; guess: boolean; onUse: (t: string) => void }) {
  const [open, setOpen] = useState(false), [words, setWords] = useState(''), [state, setState] = useState(''), usual = typicalSchool(state, age)
  if (!open) return <Button size="sm" variant="secondary" className="mt-3" icon="search" onClick={() => setOpen(true)}>I don't know when school starts</Button>
  return (
    <div className="mt-3 rounded-2xl border border-line p-3">
      <Field label="Your school or district, and the town"><input className={inputCls} value={words} maxLength={100} autoComplete="off" placeholder="Oak High School, Springfield" onChange={(e) => setWords(e.target.value)} /></Field>
      {words.trim().length > 2 && <a className="mt-2 inline-flex min-h-11 items-center font-semibold text-accent underline" target="_blank" rel="noreferrer" href={bellSearch(words)}>Search for my school's times</a>}
      <p className="mt-1 text-xs text-muted">This opens a Google search with the words you typed. We do not save them. Look for "bell schedule", then type the time above.</p>
      {age < 19 && <div className="mt-4">
        {age >= 14 && <Field label="Or use the usual time in your state"><select className={inputCls} value={state} onChange={(e) => setState(e.target.value)}><option value="">Pick your state</option>{Object.keys(HIGH_START).map((s) => <option key={s}>{s}</option>)}</select></Field>}
        {usual && <><p className="mt-2 text-sm">{age < 14 ? `Middle schools in the US start at ${MIDDLE_START} AM on average.` : `High schools in ${state} start at ${HIGH_START[state]} AM on average.`} Yours can be an hour earlier or later.</p><Button size="sm" className="mt-2" onClick={() => onUse(usual)}>Use {pm(usual)} for now</Button></>}
        {guess && <p role="status" className="mt-2 text-sm">Filled in. Change it when you know the real time.</p>}
      </div>}
    </div>
  )
}
