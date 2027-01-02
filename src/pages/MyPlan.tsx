import BuyInfo from '../components/BuyInfo'
import { nameOfGear, planLacks } from '../lib/buying'
import { gearOf } from '../lib/equipment'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { isComplete, useStore } from '../store'
import { Badge, Button, Card, Chip, LinkButton, Screen, Why, cx, inputCls } from '../components/ui'
import PlanBuilder from '../components/PlanBuilder'
import PlanImport from '../components/PlanImport'
import { DAY_NAMES } from '../lib/plan'
import { cardioGear } from '../lib/equipment'
import { addPart, assignWeekdays, emptyDay, hasPart, lifts, summary, type CustomPlan, type DDay } from '../lib/plandraft'
import type { Exercise } from '../data/exercises'

type Mode = 'home' | 'build' | 'import' | 'after'

export default function MyPlan() {
  const nav = useNavigate()
  const { profile, units, customPlan, setCustomPlan } = useStore()
  const [mode, setMode] = useState<Mode>('home')
  const [sel, setSel] = useState<string | undefined>()
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmDay, setConfirmDay] = useState(false)
  const [together, setTogether] = useState<Record<string, boolean>>({})
  if (!isComplete(profile)) return <Navigate to="/quiz" replace />
  const p = profile
  const equipment = p.equipment ?? []
  const days = customPlan?.days ?? [], lacking = planLacks(days.flatMap((d) => lifts(d).map((x) => x.exId)), gearOf(p))

  /** every change is saved at once, like every set in a workout */
  const commit = (next: DDay[]) => setCustomPlan(next.length ? { v: 1, days: assignWeekdays(next, p.daysPerWeek) } : undefined)
  const current = days.find((d) => d.id === sel) ?? days[0]
  const change = (d: DDay) => commit(days.map((x) => (x.id === d.id ? d : x)))
  const addDay = () => { const d = emptyDay(`Day ${days.length + 1}`); setSel(d.id); commit([...days, d]) }

  if (mode === 'import') {
    return (
      <Screen kicker="Your own plan" title="Import a plan">
        <PlanImport units={units} equipment={equipment} daysPerWeek={p.daysPerWeek} onCancel={() => setMode('home')}
          onSave={(plan: CustomPlan, own: Exercise[]) => { setCustomPlan(plan, own); setSel(plan.days[0]?.id); setMode('after') }} />
      </Screen>
    )
  }

  if (mode === 'after') {
    const list = days
    const pairs = list.slice(0, -1).map((d, i) => ({ a: d, b: list[i + 1] })).filter(({ a, b }) => (a.weekday ?? 0) + 1 === b.weekday)
    const needs = list.filter((d) => !hasPart(d, 'warmup') || !hasPart(d, 'cooldown'))
    const apply = () => {
      const next = list.map((d) => {
        const before = pairs.find((x) => x.b.id === d.id && together[x.a.id])
        const after = pairs.find((x) => x.a.id === d.id && together[x.a.id])
        let out = d
        if (!before) out = addPart(out, 'warmup', cardioGear(p))
        if (!after) out = addPart(out, 'cooldown', cardioGear(p))
        return out
      })
      commit(next)
      nav('/plan')
    }
    return (
      <Screen kicker="Your own plan" title="Plan saved">
        <Card tone="hero"><p className="font-semibold">{list.length} {list.length === 1 ? 'day' : 'days'} saved on this phone.</p><p className="mt-1 text-sm">They are on your Plan page now, and they run in gym mode.</p></Card>
        {pairs.length > 0 && (
          <Card>
            <h2 className="text-lg font-bold">Do you do any of these back to back?</h2>
            <p className="mt-1 text-sm text-muted">If you train two of these days straight after each other, the second needs no warm-up and the first no cool-down.</p>
            <div className="mt-2 flex flex-col gap-2">
              {pairs.map(({ a, b }) => <Chip key={a.id} on={!!together[a.id]} onClick={() => setTogether({ ...together, [a.id]: !together[a.id] })}>{a.name} and {b.name}</Chip>)}
            </div>
          </Card>
        )}
        {needs.length > 0 ? (
          <Card>
            <h2 className="text-lg font-bold">Add a warm-up or cool-down?</h2>
            <p className="mt-1 text-sm text-muted">{needs.map((d) => d.name).join(', ')} {needs.length === 1 ? 'has' : 'have'} no {needs.some((d) => !hasPart(d, 'warmup')) ? 'warm-up' : ''}{needs.some((d) => !hasPart(d, 'warmup')) && needs.some((d) => !hasPart(d, 'cooldown')) ? ' or ' : ''}{needs.some((d) => !hasPart(d, 'cooldown')) ? 'cool-down' : ''}. We can add short easy ones. You can shorten or skip them any time.</p>
            <Button block className="mt-3" onClick={apply}>Add them</Button>
            <Button block variant="ghost" className="mt-2" onClick={() => nav('/plan')}>No, keep my plan as it is</Button>
          </Card>
        ) : <Button block onClick={() => nav('/plan')}>See my plan</Button>}
      </Screen>
    )
  }

  if (mode === 'build') {
    if (!current) { addDay(); return null }
    return (
      <Screen kicker="Your own plan" title="Build my own" subtitle="Saved on this phone after every change.">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Days">
          {days.map((d) => <Chip key={d.id} on={d.id === current.id} onClick={() => { setSel(d.id); setConfirmDay(false) }}>{d.name}</Chip>)}
          {days.length < 7 && <Button variant="secondary" size="sm" icon="plus" onClick={addDay}>Add a day</Button>}
        </div>
        <Card>
          <label className="block text-sm"><span className="text-muted">Name of this day</span>
            <input className={cx(inputCls, 'mt-1')} value={current.name} maxLength={60} onChange={(e) => change({ ...current, name: e.target.value || 'Workout' })} /></label>
          <label className="mt-3 block text-sm"><span className="text-muted">Day of the week</span>
            <select className={cx(inputCls, 'mt-1')} value={current.weekday ?? 0} onChange={(e) => commit(days.map((x) => (x.id === current.id ? { ...x, weekday: Number(e.target.value) } : x)))}>
              {DAY_NAMES.map((n, i) => <option key={n} value={i}>{n}</option>)}
            </select></label>
          <p className="mt-2 text-xs text-muted">{summary(current).exercises} exercises · {summary(current).sets} sets{summary(current).timed ? ` · ${summary(current).timed} timed` : ''}</p>
        </Card>
        <PlanBuilder day={current} units={units} profile={p} onChange={change} />
        <div className="flex flex-wrap gap-2">
          <Button block onClick={() => nav('/plan')}>Done</Button>
          {confirmDay
            ? <Button block variant="danger" onClick={() => { const rest = days.filter((d) => d.id !== current.id); setConfirmDay(false); setSel(rest[0]?.id); commit(rest); if (!rest.length) setMode('home') }}>Yes, delete {current.name}</Button>
            : <Button block variant="ghost" onClick={() => setConfirmDay(true)}>Delete this day</Button>}
        </div>
      </Screen>
    )
  }

  return (
    <Screen kicker="Your plan" title="How do you want your plan?">
      {customPlan && (
        <Card tone="hero">
          <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-bold">Your own plan is on</h2><Badge tone="accent">In use</Badge></div>
          <ul className="mt-2 space-y-1 text-sm">{days.map((d) => <li key={d.id}><span className="font-semibold">{d.weekday !== undefined ? DAY_NAMES[d.weekday].slice(0, 3) : ''}</span> · {d.name} <span className="text-muted">({summary(d).exercises} exercises)</span></li>)}</ul>
          <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" onClick={() => setMode('build')}>Edit it</Button><LinkButton to="/plan" size="sm">See it on my plan</LinkButton></div>
        </Card>
      )}
      {customPlan && lacking.length > 0 && (
        <Card><h2 className="font-bold">Your plan needs things you do not have</h2><p className="mt-1 text-sm">{lacking.map((x) => nameOfGear(x.gear)).join(', ')}. You can swap those exercises, or see what to look for if you buy it.</p>
          {lacking.slice(0, 3).map((x) => <BuyInfo key={x.gear} gear={x.gear} />)}<LinkButton to="/buy" size="sm" className="mt-2">What to buy for home</LinkButton></Card>
      )}
      <Card tone={customPlan ? 'default' : 'hero'}>
        <h2 className="text-lg font-bold">Type in my own workout</h2>
        <p className="mt-1 text-sm text-muted">The quick way: tap a day, type what you do, and save.</p>
        <LinkButton to="/day" variant={customPlan ? 'secondary' : 'primary'} className="mt-3">Use my own workout</LinkButton>
      </Card>
      <Card>
        <h2 className="text-lg font-bold">Make me a plan</h2>
        <p className="mt-1 text-sm text-muted">We build it from your quiz answers and change it as you progress.{!customPlan && ' This is what you are using now.'}</p>
        {customPlan && (confirmReset
          ? <div className="mt-3 space-y-2"><p className="text-sm font-semibold">Go back to the plan we make? Your own plan is removed from the schedule. Workouts you already did stay in your history.</p>
              <Button block variant="danger" onClick={() => { setCustomPlan(undefined); setConfirmReset(false) }}>Yes, use the plan you make</Button><Button block variant="ghost" onClick={() => setConfirmReset(false)}>Keep my own plan</Button></div>
          : <Button className="mt-3" variant="secondary" onClick={() => setConfirmReset(true)}>Use the plan you make</Button>)}
      </Card>
      <Card>
        <h2 className="text-lg font-bold">Build a whole week</h2>
        <p className="mt-1 text-sm text-muted">For more control: rotations, warm-ups and notes, for every day of your week.</p>
        <Button className="mt-3" onClick={() => { if (!days.length) addDay(); setMode('build') }}>{customPlan ? 'Edit my plan' : 'Build my week'}</Button>
      </Card>
      <Card>
        <h2 className="text-lg font-bold">I have my plan in a file</h2>
        <p className="mt-1 text-sm text-muted">Paste it or upload a spreadsheet (.xlsx or .csv). It is read on this phone and never uploaded. You check it before anything is saved.</p>
        <Button className="mt-3" onClick={() => setMode('import')}>Import my plan</Button>
      </Card>
      <Why>All three save the same kind of workout, so gym mode, the rest timer, progression and your history work exactly the same. Your plan and notes stay on this phone.</Why>
    </Screen>
  )
}
