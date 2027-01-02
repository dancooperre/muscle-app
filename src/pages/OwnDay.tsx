import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import AddSheet from '../components/AddSheet'
import Icon from '../components/Icon'
import { Stepper, WeightField } from '../components/PlanBuilder'
import { namesIn } from '../components/SaveWorkout'
import { Button, Card, Chip, LinkButton, Screen, Segmented, cx, inputCls } from '../components/ui'
import { getExercise, repUnit } from '../data/exercises'
import { editable, readyOnes, typedWeights } from '../lib/myworkouts'
import { addItems, dayName, daysToFill, meant, ownOn, readMoves, type Typed } from '../lib/ownday'
import { findExercises } from '../lib/picker'
import { dayTitle } from '../lib/plan'
import { MAX_SETS, emptyDay, moveBlock, newLift, patchLift, patchMove, removeItem, lifts, type DDay, type DItem } from '../lib/plandraft'
import { isStarted } from '../lib/session'
import { toast } from '../lib/toast'
import { fmtWeight } from '../lib/units'
import { useGp } from '../lib/useGp'
import { parseYmd, planWeek, weekKey, ymd } from '../lib/week'
import { weekArgs } from '../lib/weekargs'
import { isComplete, useStore } from '../store'
import type { Profile } from '../lib/types'

/** Pick a day, say what you do, save, and it is ready (Dan, January 1, 2027). The rules are in lib/ownday.ts. */
export default function OwnDay() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <Page p={profile} /> : <Navigate to="/quiz" replace />
}

const nameOf = (it: DItem) => (it.type === 'lift' ? getExercise(it.exId).name : it.name)
const count = (d: DDay) => d.blocks.reduce((n, b) => n + b.items.length, 0)

function Page({ p }: { p: Profile }) {
  const s = useStore(), { units, planner, myWorkouts, progress, sessions } = s, nav = useNavigate(), [q] = useSearchParams()
  const { gp, loadout } = useGp(p), owned = gp.equipment
  const today = ymd(new Date()), dates = daysToFill(today, isStarted(sessions[today])), asked = q.get('d')
  const [date, setDate] = useState(asked && dates.includes(asked) ? asked : dates[0])
  const [text, setText] = useState(''), [open, setOpen] = useState<string>(), [asks, setAsks] = useState<Record<string, string[]>>({})
  const [sheet, setSheet] = useState(false), [ready, setReady] = useState<string>(), [say, setSay] = useState('')
  const [everyPick, setEvery] = useState<boolean>(), [onlyPick, setOnly] = useState<boolean>()

  const own = planner.own, now = ownOn(own, myWorkouts, date), day = dayName(date)
  const before = now && editable(now.w, progress), list: DDay = own?.typing?.[date] ?? before ?? { ...emptyDay(''), id: `new-${date}` }
  const every = everyPick ?? (now ? !now.once : false), only = onlyPick ?? !!own?.only, n = count(list)
  const change = (d: DDay) => s.setPlanner((x) => {
    const typing = { ...x.own?.typing }
    if (count(d)) typing[date] = d
    else delete typing[date]
    return { own: { ...x.own, typing } }
  })
  const go = (d: string) => { setDate(d); setOpen(undefined); setAsks({}); setText(''); setEvery(undefined); setOnly(undefined); setReady(undefined); setSay('') }

  /** Puts moves in the list. Gives back the new list, and whether one of them needs an answer first. */
  const put = (found: Typed[]): { day: DDay; ask: boolean } => {
    const mine = found.flatMap((x) => x.own ?? [])
    if (mine.length) s.addOwnExercises(mine)
    const r = addItems(list, found.map((x) => x.item)), close = Object.fromEntries(found.flatMap((x) => (x.close ? [[x.item.id, x.close]] : [])))
    change(r.day)
    setAsks({ ...asks, ...close })
    const fresh = found.filter((x) => !(x.item.type === 'lift' && r.twice.includes(x.item.exId)))
    setSay(fresh.length ? `${fresh.map((x) => (x.own ? x.own.name : nameOf(x.item))).join(', ')} added` : 'That one is in your list already')
    if (!fresh.length && found.length) toast('That one is in your list already.')
    return { day: r.day, ask: Object.keys(close).length > 0 }
  }
  const add = () => {
    const found = readMoves(text, units, owned)
    if (!found.length) { if (text.trim()) toast('Type the name of an exercise, for example squats.'); return undefined }
    setText('')
    return put(found)
  }
  // what they are typing right now: everything before it stays
  const at = Math.max(text.lastIndexOf(','), text.lastIndexOf('\n')) + 1, last = text.slice(at).trim(), word = last.replace(/\d.*$/, '').trim()
  const ideas = word.length > 1 ? findExercises(word, gp, loadout).filter((e) => !lifts(list).some((l) => l.exId === e.id)).slice(0, 4) : []
  const take = (id: string) => {
    const said = readMoves(last, units, owned)[0]?.item, { sets, repsMin, repsMax, weight, workSec } = said?.type === 'lift' && /\d/.test(last) ? said : newLift(id)
    setText('')
    put([...readMoves(text.slice(0, at), units, owned), { item: newLift(id, { sets, repsMin, repsMax, weight, ...(workSec ? { workSec } : {}) }) }])
  }

  const save = () => {
    const r = text.trim() ? add() : undefined
    if (r?.ask || (text.trim() && !r)) { if (r) toast('Answer the question in your list, then save.'); return }
    const d = r?.day ?? list
    if (!count(d)) return
    for (const [ex, t] of Object.entries(typedWeights(before ?? emptyDay(''), d, loadout))) s.setProgress(ex, t)
    s.putOwn({ date, day: d, every, was: d.id })
    s.setPlanner((x) => { const o = { ...x.own }; if (every || Object.keys(o.weekly ?? {}).length) { if (only) o.only = o.only ?? date; else delete o.only } return { own: o } })
    setReady(date)
    window.scrollTo(0, 0)
  }
  const off = (all: boolean) => { s.dropOwn(date, all); toast(all ? `Your workout is off every ${day}.` : `Your workout is off this ${day}.`); go(date) }

  const week = planWeek({ ...weekArgs({ ...s, planner: { ...planner, own: undefined } }, weekKey(parseYmd(date))), profile: p, baseKcal: 0, baseProtein: 0 }).days.find((d) => d.date === date)!
  const days = (
    <div role="group" aria-label="Which day?" className="grid grid-cols-[repeat(auto-fit,minmax(2.6rem,1fr))] gap-1">
      {dates.map((d) => {
        const has = !!ownOn(own, myWorkouts, d), on = d === date
        return (
          <button key={d} type="button" aria-pressed={on} aria-label={`${dayName(d)}${d === today ? ', today' : ''}${has ? ', your workout is on it' : ''}`} onClick={() => go(d)}
            className={cx('flex min-h-16 min-w-0 flex-col items-center justify-center rounded-2xl border text-sm font-semibold transition active:scale-[.97]', on ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-surface2')}>
            <span>{dayName(d).slice(0, 3)}</span>
            {has ? <Icon name="check" size={18} strokeWidth={3} className="text-accent" /> : <span className="text-xs text-muted">{d === today ? 'Today' : Number(d.slice(8))}</span>}
          </button>
        )
      })}
    </div>
  )

  if (ready) {
    const w = ownOn(own, myWorkouts, ready), next = dates.find((d) => d > ready && !ownOn(own, myWorkouts, d))
    return (
      <Screen kicker="Your own workout" title={`${ready === today ? 'Today' : dayName(ready)} is ready`}>
        <Card tone="hero">
          <p className="flex items-center gap-2 font-bold"><Icon name="check" size={20} className="shrink-0 text-accent" />{w && !w.once ? `Every ${dayName(ready)}` : ready === today ? 'For today' : `For this ${dayName(ready)}`}</p>
          {w && <p className="mt-1 text-sm text-muted">{namesIn(w.w)}.</p>}
          {ready === today
            ? <LinkButton to="/workout" variant="primary" size="lg" block icon="bolt" className="mt-4">Go to my workout</LinkButton>
            : <p className="mt-3 text-sm">On {dayName(ready)}, open the app and tap Start. It leads you through every set.</p>}
        </Card>
        {next && <Button block variant={ready === today ? 'secondary' : 'primary'} icon="plus" onClick={() => { go(next); window.scrollTo(0, 0) }}>Fill in {dayName(next)} too</Button>}
        <Button block variant="secondary" icon="edit" onClick={() => go(ready)}>Change this one</Button>
        <Button block variant="ghost" onClick={() => nav('/plan')}>I am done</Button>
      </Screen>
    )
  }

  const saved = readyOnes(myWorkouts).filter((w) => w.id !== now?.w.id).sort((a, b) => b.at - a.at).slice(0, 3)
  return (
    <Screen kicker="Your own workout" title="What will you do?">
      <p className="sr-only" role="status" aria-live="polite">{say}</p>
      <section><h2 className="mb-2 font-bold">1. Tap a day</h2>{days}</section>

      <section>
        <h2 className="mb-2 font-bold">2. Type your exercises for {day}</h2>
        <textarea rows={2} className={cx(inputCls, 'h-auto! py-3')} value={text} aria-label={`Your exercises for ${day}`} placeholder="Bench press 3x10, squats, curls" enterKeyHint="done" autoComplete="off" maxLength={4000}
          onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); add() } }} />
        {ideas.length > 0 && <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Did you mean one of these?">{ideas.map((e) => <Chip key={e.id} on={false} onClick={() => take(e.id)}>{e.name}</Chip>)}</div>}
        <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2">
          <Button icon="plus" variant={text.trim() ? 'primary' : 'secondary'} disabled={!text.trim()} onClick={add}>Add</Button>
          <Button icon="list" variant="secondary" onClick={() => setSheet(true)}>Pick from a list</Button>
        </div>
      </section>

      {n === 0 && !text && saved.length > 0 && (
        <section><h2 className="mb-2 text-sm font-semibold text-muted">Or use one you made before</h2>
          <div className="flex flex-wrap gap-2">{saved.map((w) => <Chip key={w.id} on={false} onClick={() => change(editable(w, progress))}>{w.name}</Chip>)}</div></section>
      )}

      {n > 0 && (
        <Card className="py-1!">
          <ul className="divide-y divide-line" aria-label={`Your list for ${day}`}>
            {list.blocks.flatMap((b) => b.items.map((it) => {
              const name = nameOf(it), isOpen = open === it.id, unit = it.type === 'lift' ? repUnit(it.exId) : 'reps'
              const reps = it.type === 'lift' ? (it.repsMin === it.repsMax ? `${it.repsMin}` : `${it.repsMin} to ${it.repsMax}`) : ''
              const line = it.type === 'move' ? `${Math.max(1, Math.round(it.seconds / 60))} min` : `${b.rounds ?? it.sets} sets of ${reps}${unit === 'sec' ? ' seconds' : ''}${it.weight.kind === 'fixed' ? ` · ${fmtWeight(it.weight.kg, units)}` : ''}${it.note ? ` · ${it.note}` : ''}`
              const guess = asks[it.id]
              return (
                <li key={it.id} className="py-1">
                  <div className="flex items-center gap-1">
                    <button type="button" aria-expanded={isOpen} aria-label={`${name}, ${line}. Change`} onClick={() => setOpen(isOpen ? undefined : it.id)} className="flex min-h-14 min-w-0 flex-1 items-center gap-2 text-left">
                      <span className="min-w-0 flex-1"><span className="block break-words font-semibold">{name}</span><span className="block text-sm text-muted">{line}</span></span>
                      <Icon name={isOpen ? 'up' : 'edit'} size={18} className="shrink-0 text-accent" />
                    </button>
                    <button type="button" aria-label={`Take out ${name}`} onClick={() => { change(removeItem(list, it.id)); setSay(`${name} taken out`) }} className="flex size-11 shrink-0 items-center justify-center text-muted"><Icon name="x" size={18} /></button>
                  </div>
                  {guess && (
                    <div className="mb-2 rounded-2xl bg-accent/15 p-3">
                      <p className="text-sm font-semibold">Did you mean one of these?</p>
                      <div className="mt-2 flex flex-wrap gap-2">{guess.map((id) => <Chip key={id} on={false} onClick={() => { change(meant(list, it.id, id)); setAsks(Object.fromEntries(Object.entries(asks).filter(([k]) => k !== it.id))) }}>{getExercise(id).name}</Chip>)}
                        <Button size="sm" variant="ghost" onClick={() => setAsks(Object.fromEntries(Object.entries(asks).filter(([k]) => k !== it.id)))}>No, keep mine</Button></div>
                    </div>
                  )}
                  {isOpen && (
                    <div className="rise mb-2 space-y-3 rounded-2xl bg-surface2 p-3">
                      {it.type === 'lift' ? <>
                        <div className="flex flex-wrap gap-3">
                          {b.kind !== 'circuit' && <Stepper label="sets" value={it.sets} min={1} max={MAX_SETS} onChange={(v) => change(patchLift(list, it.id, { sets: v }))} />}
                          <Stepper label={unit === 'sec' ? 'seconds' : 'reps'} value={it.repsMax} min={1} max={200} step={unit === 'sec' ? 5 : 1} onChange={(v) => change(patchLift(list, it.id, { repsMin: v, repsMax: v, ...(unit === 'sec' ? { workSec: v } : {}) }))} />
                        </div>
                        {!getExercise(it.exId).custom && <WeightField key={it.exId} lift={it} units={units} onChange={(kg) => change(patchLift(list, it.id, { weight: kg === undefined ? { kind: 'none' } : { kind: 'fixed', kg } }))} />}
                      </> : <Stepper label="min" value={Math.max(1, Math.round(it.seconds / 60))} min={1} max={120} onChange={(v) => change(patchMove(list, it.id, { seconds: v * 60 }))} />}
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="secondary" icon="up" disabled={moveBlock(list, b.id, -1) === list} onClick={() => change(moveBlock(list, b.id, -1))}>Earlier</Button>
                        <Button size="sm" variant="secondary" icon="down" disabled={moveBlock(list, b.id, 1) === list} onClick={() => change(moveBlock(list, b.id, 1))}>Later</Button>
                      </div>
                    </div>
                  )}
                </li>
              )
            }))}
          </ul>
        </Card>
      )}

      {(n > 0 || text.trim()) && (
        <section className="space-y-3">
          <h2 className="font-bold">3. How often?</h2>
          <Segmented label="How often?" value={every ? 'every' : 'once'} onChange={(v) => setEvery(v === 'every')} options={[{ v: 'once', label: date === today ? 'Only today' : `Only this ${day}` }, { v: 'every', label: `Every ${day}` }]} />
          {every && <div><p className="mb-2 text-sm text-muted">And on days you leave empty?</p>
            <Segmented label="Days you leave empty" value={only ? 'rest' : 'plan'} onChange={(v) => setOnly(v === 'rest')} options={[{ v: 'plan', label: 'Keep my plan' }, { v: 'rest', label: 'Rest' }]} /></div>}
          {week.focus !== 'Rest' && <p className="text-sm text-muted">It takes the place of {dayTitle(week)} on {day}.</p>}
          <Button size="lg" block icon="check" onClick={save}>Save for {date === today ? 'today' : day}</Button>
        </section>
      )}
      {now && <div className="grid gap-1">
        {now.once ? <Button variant="ghost" size="sm" onClick={() => off(false)}>Take it off this {day}</Button>
          : <><Button variant="ghost" size="sm" onClick={() => off(false)}>Skip it this {day} only</Button><Button variant="ghost" size="sm" onClick={() => off(true)}>Take it off every {day}</Button></>}
      </div>}
      {n === 0 && !text && <LinkButton to="/mine" variant="ghost" size="sm" block>Have your whole week in a file? Import it</LinkButton>}

      {sheet && <AddSheet title={`Exercises for ${day}`} used={lifts(list).map((l) => l.exId)} have={0} one gp={gp} loadout={loadout} onClose={() => setSheet(false)} onAdd={(ids) => { put(ids.map((id) => ({ item: newLift(id) }))) }} />}
    </Screen>
  )
}
