import { useCallback, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { MoveDemo } from '../components/Demo'
import HealthCheck, { HealthWait } from '../components/HealthCheck'
import Runner, { type Showing } from '../components/Runner'
import { Button, Card, Chip, LinkButton, Screen, Why } from '../components/ui'
import { FEELS, KINDS_OF, PARTS_OF, RECOVERY, RECOVERY_MOVES, type Feel, type MoveKind, type RecoveryOption } from '../data/recovery'
import { SORE_SPOTS } from '../data/sore'
import { startAbs, type AbsRun, type AbsStep } from '../lib/abs'
import { unlockAudio } from '../lib/audio'
import { fmtMinutes } from '../lib/blocks'
import { cardioGear } from '../lib/equipment'
import { EMERGENCY, mayStart } from '../lib/health'
import { RECOVERY_NAME, feelsOn, filterRecovery, isKind, isPart, lately, mustRest, recoveryList, recoveryMoves, recoveryPicks, recoverySecs, recoverySide, recoverySteps, restWords, tapFeel, type Person } from '../lib/recovery'
import { soreUrgent, soreWarning, tapSore } from '../lib/sore'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { planWeek, weekKey, ymd } from '../lib/week'
import { weekArgs } from '../lib/weekargs'
import { isComplete, useStore } from '../store'

export default function Recovery() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <Options p={profile} /> : <Navigate to="/quiz" replace />
}

const HOW: Record<MoveKind, string> = { stretch: 'Hold still and breathe', move: 'Slow and easy', roll: 'Roll slowly', breathe: 'Slow breaths' }
const get = () => useStore.getState().recovery, set = (r: AbsRun) => useStore.getState().setRecovery(r)
const show = (s: AbsStep): Showing => { const m = RECOVERY_MOVES[s.id]; return { name: m.name, side: recoverySide(s), how: HOW[m.kind], steps: m.steps, body: <MoveDemo key={s.id} id={s.id} name={m.name} /> } }

/** Recommended first, then all of them, like Quick abs. What feels off comes first, and without an answer what they trained lately. */
function Options({ p }: { p: Profile }) {
  const s = useStore(), { recovery: run, setRecovery, endRecovery, feelsOff, setFeelsOff, health, addLog } = s
  const [q, setQ] = useSearchParams(), [ask, setAsk] = useState<() => void>(), [mins, setMins] = useState<number>()
  const now = new Date(), today = ymd(now), key = weekKey(now)
  const day = planWeek({ ...weekArgs(s, key), profile: p, baseKcal: 0, baseProtein: 0 }).days.find((d) => d.date === today)!
  const me: Person = { age: p.age, injuries: p.injuries ?? [], gear: cardioGear(p) }
  const feels = feelsOn(feelsOff, today), stop = mustRest(feels), list = recoveryList(me)
  const picks = recoveryPicks(me, { feels, lately: lately(s, today), check: s.checks[today], rest: day.focus === 'Rest', hour: now.getHours() })
  const top = useRef<HTMLElement>(null), every = useRef<HTMLElement>(null)

  const part = isPart(q.get('part')) ? q.get('part') as keyof typeof PARTS_OF : undefined, kind = isKind(q.get('kind')) ? q.get('kind') as keyof typeof KINDS_OF : undefined
  const pick = (k: 'part' | 'kind', v?: string) => setQ((old) => { const n = new URLSearchParams(old); if (v) n.set(k, v); else n.delete(k); return n }, { replace: true })
  const found = filterRecovery(list, { part, kind }), hidden = RECOVERY.filter((o) => !o.gear).length - list.filter((o) => !o.gear).length

  const start = (o: RecoveryOption) => {
    const begin = () => { setMins(undefined); setAsk(undefined); setRecovery(startAbs(o.name, recoverySteps(recoveryMoves(o, me), me.age), Date.now())) }
    unlockAudio()
    if (mayStart(health, today)) begin(); else setAsk(() => begin)
  }
  const did = (o: RecoveryOption) => { addLog({ date: today, activity: RECOVERY_NAME, mins: o.mins, feel: 'okay', adjust: false }); setMins(o.mins); toast(`Saved. ${o.name}, ${o.mins} minutes.`) }
  const end = useCallback(() => {
    if (!useStore.getState().recovery) return
    const m = endRecovery(Date.now())
    setMins(m)
    toast(m ? `Saved. ${m} ${m === 1 ? 'minute' : 'minutes'} of recovery.` : 'Stopped. Under a minute is not saved.')
  }, [endRecovery])
  const go = (o: RecoveryOption, big: boolean, label: string) => o.kind === 'out'
    ? <Button block size={big ? 'lg' : 'md'} variant={big ? 'primary' : 'secondary'} icon="check" className="mt-3" aria-label={`I did it: ${label}`} onClick={() => did(o)}>I did it</Button>
    : <Button block size={big ? 'lg' : 'md'} variant={big ? 'primary' : 'secondary'} icon="play" className="mt-3" aria-label={`Start ${label}`} onClick={() => start(o)}>Start, {fmtMinutes(recoverySecs(o, me))}</Button>

  const rest = stop && restWords(stop, p.age)
  return (
    <Screen title="Recovery and stretching" subtitle="For rest days, or when you feel off" action={<LinkButton to="/workout" size="sm" icon="back">Workout</LinkButton>}>
      {run && <Runner run={run} onEnd={end} label="Recovery" get={get} set={set} show={show} words={{ rest: 'Relax' }} foot="It should feel easy. Stop when something hurts." />}
      {ask && <HealthCheck minor={p.age < 18} onOk={ask} onClose={() => setAsk(undefined)} />}
      <HealthWait />
      {mins !== undefined && !stop && (
        <Card tone="hero">
          <p className="text-lg font-extrabold">Done. {mins} {mins === 1 ? 'minute' : 'minutes'} of recovery.</p>
          <p className="mt-1 text-sm">It is in your log, and your week stays the same.</p>
          <LinkButton to="/plan" block className="mt-3">Back to my plan</LinkButton>
        </Card>
      )}

      <Card>
        <h2 className="font-bold" id="off-q">Does something feel off?</h2>
        <p className="mt-1 text-sm text-muted">Tap what fits. Or skip it, and we go by what you trained lately.</p>
        <div role="group" aria-labelledby="off-q" className="mt-3 flex flex-wrap gap-2">{(Object.keys(FEELS) as Feel[]).map((f) => <Chip key={f} on={feels.feels.includes(f)} onClick={() => setFeelsOff(tapFeel(feels, f))}>{FEELS[f]}</Chip>)}</div>
        {feels.feels.includes('sore') && !stop && (
          <>
            <p className="mt-4 text-sm font-semibold" id="off-where">Where are you sore?</p>
            <div role="group" aria-labelledby="off-where" className="mt-2 flex flex-wrap gap-2">{SORE_SPOTS.map((x) => <Chip key={x.id} on={feels.spots.includes(x.id)} onClick={() => setFeelsOff({ ...feels, spots: tapSore(feels.spots, x.id) ?? [] })}>{x.label}</Chip>)}</div>
          </>
        )}
      </Card>

      {rest ? (
        <Card tone="hero">
          <div role="status">
            <h2 className="text-xl font-extrabold">{rest.title}</h2>
            {rest.lines.map((l) => <p key={l} className="mt-2 text-sm">{l}</p>)}
            {stop === 'pain' && <><p className="mt-2 text-sm font-semibold">{soreWarning(p.age)}</p><p className="mt-2 text-sm">{soreUrgent(p.age)}</p></>}
            <p className="mt-2 text-sm font-semibold">{EMERGENCY}</p>
          </div>
          {day.focus !== 'Rest' && <LinkButton to="/workout" block className="mt-4">Move today&apos;s workout</LinkButton>}
          <p className="mt-3 text-sm text-muted">The recovery options are back when you take that answer off.</p>
        </Card>
      ) : (
        <>
          <nav aria-label="On this page" className="flex flex-wrap gap-2"><Jump to={top}>For you</Jump><Jump to={every}>All {list.length}</Jump></nav>
          <section ref={top} aria-label="Recommended for you" className="scroll-mt-4 space-y-4">
            <h2 className="text-lg font-bold">Recommended for you</h2>
            {picks.map(({ o, why }, i) => (
              <Card key={o.id} tone={!i && mins === undefined ? 'hero' : 'default'}>
                {!i && <p className="text-sm font-semibold text-accent">Best for today</p>}
                <h3 className={i ? 'font-bold' : 'text-xl font-extrabold'}>{o.name}</h3>
                <About o={o} me={me} />
                <p className="mt-1 text-sm">{why}{o.how && ` ${o.how}`}</p>
                {go(o, !i, `${o.name}, recommended`)}
                <Moves o={o} me={me} />
              </Card>
            ))}
          </section>

          <section ref={every} aria-label="All recovery options" className="scroll-mt-4 space-y-4">
            <h2 className="mt-6 text-lg font-bold">All recovery options</h2>
            <Row label="Body part" names={PARTS_OF} value={part} count={(v) => filterRecovery(list, { part: v, kind }).length} onChange={(v) => pick('part', v)} />
            <Row label="Kind" names={KINDS_OF} value={kind} count={(v) => filterRecovery(list, { part, kind: v }).length} onChange={(v) => pick('kind', v)} />
            <div className="flex flex-wrap items-center justify-between gap-2" role="status"><p className="font-semibold">{found.length} {found.length === 1 ? 'option' : 'options'}</p>{(part || kind) && <Button size="sm" variant="ghost" onClick={() => setQ({}, { replace: true })}>Show all</Button>}</div>
            {!found.length && <p className="text-sm">Nothing fits both. Take one off, or tap Show all.</p>}
            {hidden > 0 && <p className="text-sm text-muted">{hidden} {hidden === 1 ? 'option is' : 'options are'} left out because of the sore spots in your answers.</p>}
            {found.map((o) => (
              <Card key={o.id}>
                <h3 className="font-bold">{o.name}</h3>
                <About o={o} me={me} />
                <p className="mt-1 text-sm text-muted">{o.why}{o.how && ` ${o.how}`}</p>
                {go(o, false, o.name)}
                <Moves o={o} me={me} />
              </Card>
            ))}
          </section>

          <Card>
            <h2 className="font-bold">What helps most</h2>
            <p className="mt-1 text-sm">Sleep, enough food and an easy day. Everything on this page is a bonus on top.</p>
            <LinkButton to="/sleep" size="sm" className="mt-3">My sleep schedule</LinkButton>
            <div className="mt-3 rounded-2xl border border-line p-3 text-sm"><p className="font-semibold">{soreWarning(p.age)}</p><p className="mt-1">{soreUrgent(p.age)}</p></div>
            <Why>We look at your workouts and sports of the last 3 days, and what you say today. In studies, easy moving and stretching hardly changed soreness, and a foam roller eased it a little. They can still feel good and keep you moving. It never changes your plan and does not count as a workout. What you tap is only used today.</Why>
          </Card>
        </>
      )}
    </Screen>
  )
}

const About = ({ o, me }: { o: RecoveryOption; me: Person }) => <p className="text-sm font-semibold text-accent">{KINDS_OF[o.kind]} · {fmtMinutes(recoverySecs(o, me))}{o.kind === 'roll' && ' · needs a foam roller'}</p>

/** How to do it, closed until they tap. */
function Moves({ o, me }: { o: RecoveryOption; me: Person }) {
  const [open, setOpen] = useState(false), ids = recoveryMoves(o, me)
  if (o.kind === 'out') return null
  return (
    <>
      <Button block size="sm" variant="ghost" className="mt-1" icon={open ? 'up' : 'down'} aria-expanded={open} aria-label={`See the moves of ${o.name}`} onClick={() => setOpen(!open)}>{ids.length === 1 ? 'See how' : `See the ${ids.length} moves`}</Button>
      {open && <ul className="mt-1 space-y-3">{ids.map((id) => <li key={id} className="rounded-2xl bg-surface2 p-3 text-sm"><p className="font-semibold">{RECOVERY_MOVES[id].name}{RECOVERY_MOVES[id].sides && <span className="font-normal text-muted"> · both sides</span>}</p><MoveDemo id={id} name={RECOVERY_MOVES[id].name} className="mt-2" /><ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">{RECOVERY_MOVES[id].steps.map((x) => <li key={x}>{x}</li>)}</ol></li>)}</ul>}
    </>
  )
}

const Row = <T extends string>({ label, names, value, count, onChange }: { label: string; names: Record<T, string>; value?: T; count: (v: T) => number; onChange: (v?: T) => void }) => (
  <div><p className="mb-1 text-sm font-semibold">{label}</p><div className="flex flex-wrap gap-2" role="group" aria-label={label}><Chip on={!value} onClick={() => onChange()}>All</Chip>{(Object.keys(names) as T[]).map((v) => <Chip key={v} on={value === v} onClick={() => onChange(value === v ? undefined : v)}>{names[v]} {count(v)}</Chip>)}</div></div>
)
const Jump = ({ to, children }: { to: RefObject<HTMLElement | null>; children: ReactNode }) => <Button size="sm" variant="secondary" onClick={() => to.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>{children}</Button>
