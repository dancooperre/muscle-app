import { Empty, Fold } from '../components/Simple'
import { hasBack, STEP } from '../lib/simple'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import ActivityLogCard from '../components/ActivityLogCard'
import FixWorkout from '../components/FixWorkout'
import Icon from '../components/Icon'
import { Day } from '../components/QuickAdd'
import { Badge, Button, Card, LinkButton, Screen, SectionTitle } from '../components/ui'
import { entries, saveLog, weekCount, type Entry } from '../lib/history'
import { shortDate } from '../lib/timeset'
import { toast } from '../lib/toast'
import { okDay } from '../lib/typedmax'
import { useBook } from '../lib/useBook'
import { addDays, parseYmd, weekKey, ymd } from '../lib/week'
import type { SessionLog } from '../lib/session'
import { useStore } from '../store'

const many = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`
const nameOf = (e: Entry) => e.session ? `${e.session.focus === 'Rest' ? 'Extra' : e.session.focus}${/workout$/i.test(e.session.focus) ? '' : ' workout'}` : `${e.log!.activity || 'Workout'}${e.log!.lift ? ` (${e.log!.lift.what})` : ''}`
function aboutOf(e: Entry): string {
  if (e.log) return [e.log.mins && `${e.log.mins} min`, e.log.lift?.exercises?.length && many(e.log.lift.exercises.length, 'exercise'), 'you logged it'].filter(Boolean).join(', ')
  const did = e.session!.exercises.filter((x) => x.sets.length)
  return `${many(did.length, 'exercise')}, ${many(did.reduce((n, x) => n + x.sets.length, 0), 'set')}`
}

/** Every workout they did, newest first. Tap one to put a mistake right, or add one that was forgotten. */
export default function History() {
  const { sessions, logs } = useStore()
  const [params, setParams] = useSearchParams(), nav = useNavigate()
  const [adding, setAdding] = useState(params.get('add') === '1')
  const all = entries({ sessions, logs }), key = params.get('w'), one = key ? all.find((e) => e.key === key) : undefined
  const back = () => (hasBack() ? nav(-1) : nav('/history', { replace: true }))
  if (one) return <Change key={one.key} e={one} onMoved={(k) => setParams({ w: k }, { replace: true })} onClose={back} />
  const today = ymd(new Date()), week = weekKey(new Date()), last = ymd(addDays(parseYmd(week), -7))
  const weeks = [...new Set(all.map((e) => weekKey(parseYmd(e.date))))]
  const title = (w: string) => (w === week ? 'This week' : w === last ? 'Last week' : `Week of ${shortDate(w)}`)
  // long ago is one line a month, so nobody scrolls through years
  const months = [...new Set(weeks.filter((w) => w < last).map((w) => w.slice(0, 7)))]
  const weekPart = (w: string) => (
        <section key={w} aria-label={title(w)}>
          <SectionTitle>{title(w)}{w !== week && `, ${many(weekCount({ sessions, logs }, w), 'workout')}`}</SectionTitle>
          <Card className="py-2!"><ul className="divide-y divide-line">{all.filter((e) => weekKey(parseYmd(e.date)) === w).map((e) => (
            <li key={e.key}><button className="flex min-h-16 w-full items-center gap-3 py-2 text-left" onClick={() => setParams({ w: e.key })}>
              <span className="min-w-0 flex-1"><span className="block break-words font-semibold">{nameOf(e)}</span><span className="block text-sm text-muted">{e.date === today ? 'Today' : shortDate(e.date)}, {aboutOf(e)}</span></span>
              {!e.counts && <Badge>{e.session ? (e.session.finishedAt ? 'Nothing logged' : 'Not finished') : 'A note'}</Badge>}<Icon name="edit" size={18} className="shrink-0 text-accent" />
            </button></li>
          ))}</ul></Card>
        </section>
  )
  return (
    <Screen title="My workouts" subtitle="Tap one to change it" action={<LinkButton to="/progress?part=strength" size="sm" icon="back">Progress</LinkButton>}>
      <Card tone="hero"><p className="text-lg font-extrabold">{many(weekCount({ sessions, logs }, week), 'workout')} this week</p><p className="mt-1 text-sm text-muted">Planned, extra and logged workouts all count.</p>
        {!adding && <Button block icon="plus" className="mt-3" onClick={() => setAdding(true)}>Log a workout I did</Button>}</Card>
      {adding && <ActivityLogCard lifting onSaved={() => setAdding(false)} />}
      {(STEP.parts ? weeks.filter((w) => w >= last) : weeks).map(weekPart)}
      {STEP.parts && months.map((m) => { const list = weeks.filter((w) => w < last && w.startsWith(m)); return <Fold key={m} keep={`history-${m}`} title={parseYmd(`${m}-01`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} note={many(list.reduce((n, w) => n + weekCount({ sessions, logs }, w), 0), 'workout')}>{list.map(weekPart)}</Fold> })}
      {!all.length && STEP.parts && <Empty icon="list" text="Your workouts show up here when you finish or log one."><LinkButton to="/workout">Go to my workout</LinkButton></Empty>}
      {!all.length && !STEP.parts && <Card><p className="text-sm">Nothing here yet. Your workouts show up when you finish one, or log one you did.</p></Card>}
    </Screen>
  )
}

function Change({ e, onMoved, onClose }: { e: Entry; onMoved: (key: string) => void; onClose: () => void }) {
  return (
    <Screen title="Change it" subtitle={`${nameOf(e)}, ${shortDate(e.date)}`} action={<Button size="sm" variant="secondary" icon="back" onClick={onClose}>Back</Button>}>
      {e.session ? <Session s={e.session} id={e.key} onMoved={onMoved} onClose={onClose} /> : <><ActivityLogCard edit={e.log} onSaved={onClose} /><DeleteLog id={e.log!.id} onClose={onClose} /></>}
    </Screen>
  )
}
function Session({ s, id, onMoved, onClose }: { s: SessionLog; id: string; onMoved: (key: string) => void; onClose: () => void }) {
  const book = useBook(id), [date, setDate] = useState(s.date)
  const today = ymd(new Date())
  return (
    <>
      {!s.finishedAt && <Card className="border-accent/60!"><h2 className="font-bold">This one was never finished</h2><p className="mt-1 text-sm">{s.date === today ? 'Go on with it, or count it as it is.' : 'Count it, and it goes in your week and your badges.'}</p>
        <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" icon="check" onClick={() => { book.finish(); toast('It counts as a workout now.') }}>Count it as done</Button>{s.date === today && <LinkButton to="/workout" size="sm">Go on with it</LinkButton>}</div></Card>}
      <Card><Day value={date} onChange={setDate} />
        {date !== s.date && okDay(date) && <Button block className="mt-3" onClick={() => { onMoved(book.move(date)); toast(`Moved to ${shortDate(date)}.`) }}>Move it to {shortDate(date)}</Button>}</Card>
      <FixWorkout session={s} start />
      <Button block size="lg" icon="check" onClick={() => { toast('Your workout is saved.'); onClose() }}>Done</Button>
      <Delete onYes={() => { book.remove(); toast('Workout deleted.'); onClose() }} />
    </>
  )
}
function DeleteLog({ id, onClose }: { id: string; onClose: () => void }) {
  const editBook = useStore((s) => s.editBook)
  return <Delete onYes={() => { editBook((b) => saveLog(b, id, undefined)); toast('Deleted.'); onClose() }} />
}
function Delete({ onYes }: { onYes: () => void }) {
  const [sure, setSure] = useState(false)
  if (!sure) return <Button block variant="ghost" icon="x" onClick={() => setSure(true)}>Delete this workout</Button>
  return <Card><p className="font-semibold">Delete it for good?</p><p className="mt-1 text-sm text-muted">Its sets, records and place in your badges go too.</p><div className="mt-3 grid grid-cols-2 gap-2"><Button variant="secondary" onClick={() => setSure(false)}>Keep it</Button><Button onClick={onYes}>Delete it</Button></div></Card>
}
