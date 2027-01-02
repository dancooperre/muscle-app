import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useNavigationType, useParams, useSearchParams } from 'react-router-dom'
import BodyPick from '../components/BodyPick'
import BuyInfo from '../components/BuyInfo'
import Demo, { DemoClip } from '../components/Demo'
import { Fold } from '../components/Simple'
import Icon from '../components/Icon'
import { planLifts } from '../lib/inplan'
import Thumb from '../components/Thumb'
import { hasBack } from '../lib/simple'
import { Badge, Button, Card, Chip, LinkButton, Screen, SectionTitle, Segmented, inputCls } from '../components/ui'
import { findCardio } from '../data/cardio'
import { clipFor } from '../data/demos'
import { EXERCISES, EXERCISE_BY_ID, type Exercise } from '../data/exercises'
import { partOf } from '../data/parts'
import { KIT, SKILL, VISITOR, VISITOR_LOADOUT, browse, gearText, ideasFor, like, partsOf, readBrowse, skillOf, writeBrowse, type Browse, type Skill } from '../lib/browse'
import type { Loadout } from '../lib/loading'
import { MUSCLE_TABS, caution } from '../lib/picker'
import type { GenProfile } from '../lib/program'
import type { Equipment } from '../lib/types'
import { lacks, nameOfGear } from '../lib/buying'
import { gearOf } from '../lib/equipment'
import { vestShown } from '../lib/vest'
import { isComplete, useStore } from '../store'

const cap = (s: string) => s && s[0].toUpperCase() + s.slice(1)
/** What this person can do. Without a plan yet, everything a gym has. */
function useMe(): { p: GenProfile; loadout: Loadout; known: boolean } {
  const { profile, units } = useStore()
  return useMemo(() => {
    if (!isComplete(profile)) return { p: VISITOR, loadout: VISITOR_LOADOUT, known: false }
    const p = { sex: profile.sex, weightKg: profile.weightKg, level: profile.level, focus: profile.focus, equipment: profile.equipment ?? [], gear: profile.gear, injuries: profile.injuries ?? [], sessionMins: 45 }
    return { p, loadout: { units, platesKg: profile.platesKg ?? [], dumbbellsKg: profile.dumbbellsKg ?? [], kettlebellsKg: profile.kettlebellsKg ?? [] }, known: true }
  }, [profile, units])
}

function Row({ e, p, loadout, onOpen }: { e: Exercise; p: GenProfile; loadout: Loadout; onOpen?: () => void }) {
  const warn = caution(e, p, loadout)
  return (
    <li>
      <Link to={`/exercises/${e.id}`} onClick={onOpen} className="flex min-h-16 items-center gap-3 p-2 pr-3">
        <Thumb ex={e} />
        <span className="min-w-0 flex-1"><span className="block font-semibold">{e.name}</span><span className="block text-sm text-muted">{cap(partOf(e) ?? '')}{warn ? ` · ${warn}` : ''}</span></span>
      </Link>
    </li>
  )
}
const LIST = 'divide-y divide-line rounded-2xl border border-line bg-surface'

function One({ ex }: { ex: Exercise }) {
  const nav = useNavigate(), { p, loadout, known } = useMe(), missing = known ? lacks(ex.id, gearOf(p)) : []
  const others = useMemo(() => like(ex.id, p, loadout), [ex.id, p, loadout])
  const back = () => (hasBack() ? nav(-1) : nav('/exercises', { replace: true }))
  return (
    <Screen title={ex.name} action={<Button size="sm" variant="secondary" icon="back" onClick={back}>Back</Button>}>
      <Card>
        <Demo ex={ex} />
        <dl className="mt-4 space-y-2 text-sm">
          <div><dt className="font-semibold">Works most</dt><dd className="text-muted">{cap([...new Set([partOf(ex)!, ...ex.primary])].join(', '))}</dd></div>
          {ex.secondary.length > 0 && <div><dt className="font-semibold">Also helps</dt><dd className="text-muted">{cap(ex.secondary.join(', '))}</dd></div>}
          <div><dt className="font-semibold">You need</dt><dd className="text-muted">{gearText(ex)}</dd></div>
        </dl>
        {missing.length > 0 && <div className="mt-3"><p className="text-sm">You do not have {missing.map((g) => nameOfGear(g)).join(' and ')} yet.</p>{missing.map((g) => <BuyInfo key={g} gear={g} />)}</div>}
        <p className="mt-3"><Badge>{SKILL[skillOf(ex)]}</Badge></p>
      </Card>
      <Card><h2 className="font-bold">How to do it</h2><ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted">{ex.steps.map((s) => <li key={s}>{s}</li>)}</ol></Card>
      {others.length > 0 && <section><SectionTitle>More like this</SectionTitle><ul className={LIST}>{others.map((e) => <Row key={e.id} e={e} p={p} loadout={loadout} />)}</ul></section>}
    </Screen>
  )
}

/** Cardio has no sets or weight, so it opens right here: the animation and what to watch. */
function Cardio({ q }: { q: string }) {
  const [open, setOpen] = useState<string>(), adult = useStore((s) => isComplete(s.profile) && vestShown(s.profile))
  const list = findCardio(q)
  if (!list.length) return null
  return (
    <section>
      <SectionTitle>Cardio</SectionTitle>
      <ul className={LIST} aria-label="Cardio">{list.map((c) => {
        const clip = clipFor(c.clip)!, on = open === c.clip
        return (
          <li key={c.clip}>
            <button type="button" aria-expanded={on} onClick={() => setOpen(on ? undefined : c.clip)} className="flex min-h-16 w-full items-center gap-3 p-2 pr-3 text-left">
              <img src={clip.poster} alt="" loading="lazy" width={48} height={48} className="size-12 shrink-0 rounded-xl object-cover" />
              <span className="min-w-0 flex-1"><span className="block font-semibold">{c.name}</span><span className="block text-sm text-muted">{c.needs}</span></span>
            </button>
            {on && <div className="space-y-2 p-3 pt-1"><DemoClip clip={clip} name={c.name} className="w-full" /><ul className="list-disc space-y-1 pl-5 text-sm text-muted">{c.cues.map((t) => <li key={t}>{t}</li>)}</ul>{c.clip === 'run' && adult && <LinkButton to="/vest" size="sm">Run with a weighted vest</LinkButton>}</div>}
          </li>
        )
      })}</ul>
    </section>
  )
}

/** Where they were in the list, so Back from an exercise returns to the same spot. */
let place = 0

/** Every exercise in the app, with its demo. */
export default function Exercises() {
  const { id } = useParams()
  const one = id ? EXERCISE_BY_ID[id] : undefined
  return one ? <One key={one.id} ex={one} /> : <Library />
}

/** Two tabs (Dan, January 2, 2027): everything there is, and what we recommend. The tab is in the address, so Back returns to it. */
type View = 'all' | 'you'
const VIEWS: { v: View; label: string }[] = [{ v: 'all', label: 'All exercises' }, { v: 'you', label: 'Recommended' }]
function Library() {
  const [params, setParams] = useSearchParams(), how = useNavigationType()
  const view: View = params.get('for') === 'you' ? 'you' : 'all'
  useEffect(() => {
    const y = how === 'POP' ? place : 0
    place = 0
    if (!y) return
    const t = requestAnimationFrame(() => window.scrollTo(0, y))
    return () => cancelAnimationFrame(t)
    // only when the page opens: filtering later is not going back
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const tabs = <Segmented label="Exercises to show" value={view} options={VIEWS} onChange={(v) => { setParams(v === 'you' ? { for: 'you' } : {}, { replace: true }); window.scrollTo(0, 0) }} />
  return view === 'you' ? <ForYou tabs={tabs} /> : <All tabs={tabs} />
}
const keepPlace = () => { place = window.scrollY }

function All({ tabs }: { tabs: ReactNode }) {
  const [params, setParams] = useSearchParams()
  const { p, loadout, known } = useMe()
  const f = readBrowse(params)
  const [q, setQ] = useState(f.q) // kept here too, so typing never waits for the address
  const groups = useMemo(() => browse({ ...readBrowse(params), q }, p, loadout), [params, q, p, loadout])
  const count = groups.reduce((n, g) => n + g.list.length, 0), parts = partsOf(f.muscle)
  const filtered = !!(q.trim() || f.muscle || f.kit || f.skill || f.mine)
  const onlyCardio = q.trim().toLowerCase() === 'cardio'
  const cardio = !(f.muscle || f.kit || f.skill || f.mine)
  const put = (x: Partial<Browse>) => setParams(writeBrowse({ ...f, q, ...x }), { replace: true })
  return (
    <Screen title="Exercises" subtitle={`All ${EXERCISES.length}, with a demo and how to do each one`}>
      <div data-help="library" className="space-y-3">
        {tabs}
        <input type="search" aria-label="Search exercises" placeholder="Search a name, muscle or equipment" className={inputCls} value={q} onChange={(e) => { setQ(e.target.value); put({ q: e.target.value }) }} autoComplete="off" />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Muscle">{MUSCLE_TABS.map((m) => <Chip key={m.id} on={f.muscle === m.id} onClick={() => { const n = onlyCardio ? '' : q; setQ(n); put({ q: n, muscle: f.muscle === m.id ? undefined : m.id, part: undefined }) }} className="px-3!">{m.label}</Chip>)}
          <Chip on={f.kit === 'kettlebells'} onClick={() => { const n = onlyCardio ? '' : q; setQ(n); put({ q: n, kit: f.kit === 'kettlebells' ? undefined : 'kettlebells' }) }} className="px-3!">Kettlebell</Chip>
          <Chip on={onlyCardio} onClick={() => { const n = onlyCardio ? '' : 'Cardio'; setQ(n); put({ q: n, muscle: undefined, part: undefined, kit: undefined, skill: undefined, mine: undefined }) }} className="px-3!">Cardio</Chip></div>
        {parts.length > 0 && <div className="flex flex-wrap gap-1.5" role="group" aria-label="Part of the muscle">{parts.map((x) => <Chip key={x} on={f.part === x} onClick={() => put({ part: f.part === x ? undefined : x })} className="px-3!">{x === f.muscle ? `Whole ${x}` : cap(x)}</Chip>)}</div>}
        {!onlyCardio && <Fold title="Filter" note={[KIT.find((k) => k.id === f.kit)?.label, f.skill && SKILL[f.skill], f.mine && 'What I can do now'].filter(Boolean).join(', ') || 'Equipment and level'} keep="filter">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-2">
            <select aria-label="Equipment" className={inputCls} value={f.kit ?? ''} onChange={(e) => put({ kit: (e.target.value || undefined) as Equipment | undefined })}><option value="">Any equipment</option>{KIT.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select>
            <select aria-label="Level" className={inputCls} value={f.skill ?? ''} onChange={(e) => put({ skill: (e.target.value || undefined) as Skill | undefined })}><option value="">Any level</option>{(Object.keys(SKILL) as Skill[]).map((k) => <option key={k} value={k}>{SKILL[k]}</option>)}</select>
          </div>
          {known && <Chip on={!!f.mine} onClick={() => put({ mine: !f.mine })}>Only what I can do now</Chip>}
        </Fold>}
        {!onlyCardio && <div className="flex min-h-11 flex-wrap items-center justify-between gap-2"><p role="status" className="text-sm font-semibold">{count} {count === 1 ? 'exercise' : 'exercises'}</p>{filtered && <Button size="sm" variant="ghost" onClick={() => { setQ(''); setParams({}, { replace: true }) }}>Clear filters</Button>}</div>}
      </div>
      {!onlyCardio && groups.map((g) => <section key={g.label ?? 'found'}>{g.label && <SectionTitle>{g.label}</SectionTitle>}<ul className={LIST} aria-label={g.label ?? 'Search results'}>{g.list.map((e) => <Row key={e.id} e={e} p={p} loadout={loadout} onOpen={keepPlace} />)}</ul></section>)}
      {cardio && <Cardio q={q} />}
      {!filtered && <section><SectionTitle>More ways to move</SectionTitle><div className="grid gap-2"><LinkButton to="/abs" variant="secondary" block>Ab workouts</LinkButton><LinkButton to="/recovery" variant="secondary" block>Stretches and foam rolling</LinkButton></div></section>}
      {count === 0 && !(cardio && findCardio(q).length) && <Card><p className="text-sm">Nothing fits all of that. Try one filter less, or a shorter word.</p></Card>}
    </Screen>
  )
}

/** Their plan, the best ones for a muscle they tap, and one new idea for each muscle. */
function ForYou({ tabs }: { tabs: ReactNode }) {
  const [params, setParams] = useSearchParams(), store = useStore()
  const { p, loadout, known } = useMe(), f = readBrowse(params), planned = params.get('plan') === '1'
  const mine = useMemo(() => (isComplete(store.profile) ? planLifts(store.profile, { ...store, rotate: store.prefs.rotate !== false }, new Date()) : []), [store])
  const ideas = useMemo(() => ideasFor(p, loadout, mine.map((e) => e.id)), [p, loadout, mine])
  const row = (e: Exercise) => <Row key={e.id} e={e} p={p} loadout={loadout} onOpen={keepPlace} />
  const go = (x: Record<string, string>) => { setParams(x); window.scrollTo(0, 0) }
  const open = (x: Partial<Browse>) => go({ ...writeBrowse({ q: '', ...x }), for: 'you' })
  const tile = (label: string, tap: () => void) => <button key={label} type="button" onClick={tap} className="min-h-11 min-w-0 rounded-2xl border border-line bg-surface px-1 text-sm font-bold active:scale-[.97]">{label}</button>
  const back = <Button size="sm" variant="secondary" icon="back" onClick={() => { setParams({ for: 'you' }, { replace: true }); window.scrollTo(0, 0) }}>All muscles</Button>
  if (planned) return <Screen title="In your plan" action={back}>{tabs}<ul className={LIST} aria-label="In your plan">{mine.map(row)}</ul></Screen>
  if (f.muscle || f.kit) {
    const name = MUSCLE_TABS.find((t) => t.id === f.muscle)?.label ?? KIT.find((k) => k.id === f.kit)!.label
    const every = browse({ q: '', muscle: f.muscle, kit: f.kit }, p, loadout).flatMap((g) => g.list), best = every.filter((e) => !known || !caution(e, p, loadout)).slice(0, 6)
    return (
      <Screen title={name} subtitle="The best ones for you" action={back}>
        {tabs}
        {best.length > 0 ? <ul className={LIST} aria-label="Best for you">{best.map(row)}</ul> : <Card><p className="text-sm">None of these fit your equipment or sore spots now. You can still look at all of them.</p></Card>}
        <Button block variant="secondary" onClick={() => go(writeBrowse({ q: '', muscle: f.muscle, kit: f.kit }))}>{`See all ${every.length} for ${name.toLowerCase()}`}</Button>
      </Screen>
    )
  }
  return (
    <Screen title="Exercises" subtitle="Picked for you">
      <div data-help="library" className="space-y-3">
        {tabs}
        {mine.length > 0 && <button type="button" onClick={() => go({ for: 'you', plan: '1' })} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line bg-surface p-2 pr-3 text-left active:scale-[.98]"><Thumb ex={mine[0]} /><span className="min-w-0 flex-1"><span className="block font-bold">In your plan</span><span className="block text-sm text-muted">{mine.length} exercises in a usual week</span></span><Icon name="chevron" size={18} className="shrink-0 text-muted" /></button>}
        <BodyPick onPick={(id) => open({ muscle: id })} />
        <p className="text-center text-sm text-muted">Tap a muscle on the body, or pick one here.</p>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Muscle">
          {MUSCLE_TABS.map((m) => tile(m.label, () => open({ muscle: m.id })))}
          {tile('Kettlebell', () => open({ kit: 'kettlebells' }))}
          {tile('Cardio', () => go({ q: 'Cardio' }))}
        </div>
      </div>
      {ideas.length > 0 && <section><SectionTitle>{mine.length ? 'Something new for you' : 'Good ones to start with'}</SectionTitle><ul className={LIST} aria-label="Ideas for you">{ideas.map(row)}</ul></section>}
    </Screen>
  )
}
