import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useNavigationType, useParams, useSearchParams } from 'react-router-dom'
import BuyInfo from '../components/BuyInfo'
import Demo, { DemoClip } from '../components/Demo'
import { Fold } from '../components/Simple'
import Icon from '../components/Icon'
import { planLifts } from '../lib/inplan'
import Thumb from '../components/Thumb'
import { hasBack, SIMPLE } from '../lib/simple'
import { Badge, Button, Card, Chip, LinkButton, Screen, SectionTitle, inputCls } from '../components/ui'
import { findCardio } from '../data/cardio'
import { clipFor } from '../data/demos'
import { EXERCISES, EXERCISE_BY_ID, type Exercise } from '../data/exercises'
import { partOf } from '../data/parts'
import { KIT, SKILL, VISITOR, VISITOR_LOADOUT, browse, gearText, like, partsOf, readBrowse, skillOf, writeBrowse, type Browse, type Skill } from '../lib/browse'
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
  return one ? <One key={one.id} ex={one} /> : <All />
}
function All() {
  const [params, setParams] = useSearchParams(), how = useNavigationType()
  const { p, loadout, known } = useMe()
  const f = readBrowse(params)
  const [q, setQ] = useState(f.q) // kept here too, so typing never waits for the address
  const groups = useMemo(() => browse({ ...readBrowse(params), q }, p, loadout), [params, q, p, loadout])
  const count = groups.reduce((n, g) => n + g.list.length, 0), parts = partsOf(f.muscle)
  const store = useStore(), planned = params.get('plan') === '1'
  const mine = useMemo(() => (SIMPLE && isComplete(store.profile) ? planLifts(store.profile, { ...store, rotate: store.prefs.rotate !== false }, new Date()) : []), [store])
  const filtered = !!(q.trim() || f.muscle || f.kit || f.skill || f.mine)
  const onlyCardio = q.trim().toLowerCase() === 'cardio'
  const cardio = !(f.muscle || f.kit || f.skill || f.mine)
  const put = (x: Partial<Browse>) => setParams(writeBrowse({ ...f, q, ...x }), { replace: true })
  useEffect(() => {
    const y = how === 'POP' ? place : 0
    place = 0
    if (!y) return
    const t = requestAnimationFrame(() => window.scrollTo(0, y))
    return () => cancelAnimationFrame(t)
    // only when the page opens: filtering later is not going back
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (SIMPLE) {
    const muscle = MUSCLE_TABS.find((t) => t.id === f.muscle), kettle = f.kit === 'kettlebells' && !muscle, home = !filtered && !planned
    const row = (e: Exercise) => <Row key={e.id} e={e} p={p} loadout={loadout} onOpen={() => { place = window.scrollY }} />
    const open = (x: Partial<Browse>) => { setQ(x.q ?? ''); setParams(writeBrowse({ q: '', ...x })); window.scrollTo(0, 0) }
    const tile = (label: string, pic: ReactNode, n: number, go: () => void) => (
      <button key={label} type="button" onClick={go} className="flex min-w-0 flex-col items-center gap-1 rounded-2xl border border-line bg-surface p-2 active:scale-[.97]">{pic}<span className="text-sm font-bold">{label}</span><span className="text-xs text-muted">{n} moves</span></button>
    )
    /** The best ones first, the rest one tap away. */
    const short = (list: Exercise[], key: string) => {
      const can = known ? list.filter((e) => !caution(e, p, loadout)) : list, rest = known ? list.filter((e) => caution(e, p, loadout)) : [], more = can.slice(6)
      return <div className="space-y-3">
        {can.length > 0 && <ul className={LIST} aria-label="Best for you">{can.slice(0, 6).map(row)}</ul>}
        {more.length > 0 && <Fold title={`${more.length} more`} keep={`${key}-more`}><ul className={LIST}>{more.map(row)}</ul></Fold>}
        {rest.length > 0 && <Fold title={`${rest.length} that do not fit you now`} note="Other equipment, or a sore spot" keep={`${key}-rest`}><ul className={LIST}>{rest.map(row)}</ul></Fold>}
      </div>
    }
    const key = `${f.muscle ?? ''}${f.part ?? ''}${f.kit ?? ''}${f.skill ?? ''}`
    return (
      <Screen title={planned && !filtered ? 'In your plan' : onlyCardio ? 'Cardio' : muscle?.label ?? (kettle ? 'Kettlebell' : 'Exercises')} subtitle={home ? `Pick a muscle, or search all ${EXERCISES.length}` : undefined} action={!home && <Button size="sm" variant="secondary" icon="back" onClick={() => { setQ(''); setParams({}, { replace: true }); window.scrollTo(0, 0) }}>All muscles</Button>}>
        <div data-help="library" className="space-y-3">
          {!onlyCardio && <input type="search" aria-label="Search exercises" placeholder="Search a name, muscle or equipment" className={inputCls} value={q} onChange={(e) => { setQ(e.target.value); put({ q: e.target.value }) }} autoComplete="off" />}
          {home && mine.length > 0 && <button type="button" onClick={() => { setParams({ plan: '1' }); window.scrollTo(0, 0) }} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line bg-surface p-2 pr-3 text-left active:scale-[.98]"><Thumb ex={mine[0]} /><span className="min-w-0 flex-1"><span className="block font-bold">In your plan</span><span className="block text-sm text-muted">{mine.length} exercises in a usual week</span></span><Icon name="chevron" size={18} className="shrink-0 text-muted" /></button>}
          {home && <div className="grid grid-cols-3 gap-2" role="group" aria-label="Muscle">
            {groups.map((g) => { const m = MUSCLE_TABS.find((t) => t.label === g.label)!; return tile(m.label, <Thumb ex={g.list.find((e) => e.demo?.type === 'clip') ?? g.list[0]} />, g.list.length, () => open({ muscle: m.id })) })}
            {tile('Kettlebell', <Thumb ex={EXERCISES.find((e) => e.equipment === 'kettlebells' && e.demo?.type === 'clip') ?? EXERCISES[0]} />, EXERCISES.filter((e) => e.equipment === 'kettlebells').length, () => open({ kit: 'kettlebells' }))}
            {tile('Cardio', <img src={clipFor(findCardio('cardio')[0].clip)!.poster} alt="" width={48} height={48} className="size-12 rounded-xl object-cover" />, findCardio('cardio').length, () => open({ q: 'Cardio' }))}
          </div>}
          {parts.length > 0 && <div className="flex flex-wrap gap-1.5" role="group" aria-label="Part of the muscle">{parts.map((x) => <Chip key={x} on={f.part === x} onClick={() => put({ part: f.part === x ? undefined : x })} className="px-3!">{x === f.muscle ? `Whole ${x}` : cap(x)}</Chip>)}</div>}
          {!onlyCardio && !home && !(planned && !filtered) && <Fold title="Filter" note={[KIT.find((k) => k.id === f.kit)?.label, f.skill && SKILL[f.skill]].filter(Boolean).join(', ') || 'Equipment and level'} keep="filter">
            <div className="grid grid-cols-2 gap-2">
              <select aria-label="Equipment" className={inputCls} value={f.kit ?? ''} onChange={(e) => put({ kit: (e.target.value || undefined) as Equipment | undefined })}><option value="">Any equipment</option>{KIT.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select>
              <select aria-label="Level" className={inputCls} value={f.skill ?? ''} onChange={(e) => put({ skill: (e.target.value || undefined) as Skill | undefined })}><option value="">Any level</option>{(Object.keys(SKILL) as Skill[]).map((k) => <option key={k} value={k}>{SKILL[k]}</option>)}</select>
            </div>
          </Fold>}
        </div>
        {planned && !filtered && <ul className={LIST} aria-label="In your plan">{mine.map(row)}</ul>}
        {filtered && !onlyCardio && (groups.length === 1 ? short(groups[0].list, `${key}${q.trim()}`) : groups.map((g) => <Fold key={g.label} title={g.label ?? ''} note={`${g.list.length} exercises`} keep={`${key}-${g.label}`}>{short(g.list, `${key}-${g.label}`)}</Fold>))}
        {filtered && cardio && <Cardio q={q} />}
        {!home && count === 0 && !(cardio && findCardio(q).length) && <Card><p className="text-sm">Nothing fits all of that. Try one filter less, or a shorter word.</p></Card>}
      </Screen>
    )
  }
  return (
    <Screen title="Exercises" subtitle={`All ${EXERCISES.length}, with a demo and how to do each one`}>
      <div data-help="library" className="space-y-3">
        <input type="search" aria-label="Search exercises" placeholder="Search a name, muscle or equipment" className={inputCls} value={q} onChange={(e) => { setQ(e.target.value); put({ q: e.target.value }) }} autoComplete="off" />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Muscle">{MUSCLE_TABS.map((m) => <Chip key={m.id} on={f.muscle === m.id} onClick={() => put({ muscle: f.muscle === m.id ? undefined : m.id, part: undefined })} className="px-3!">{m.label}</Chip>)}
          <Chip on={f.kit === 'kettlebells'} onClick={() => put({ kit: f.kit === 'kettlebells' ? undefined : 'kettlebells' })} className="px-3!">Kettlebell</Chip>
          <Chip on={onlyCardio} onClick={() => { const n = onlyCardio ? '' : 'Cardio'; setQ(n); put({ q: n, muscle: undefined, part: undefined, kit: undefined, skill: undefined, mine: undefined }) }} className="px-3!">Cardio</Chip></div>
        {parts.length > 0 && <div className="flex flex-wrap gap-1.5" role="group" aria-label="Part of the muscle">{parts.map((x) => <Chip key={x} on={f.part === x} onClick={() => put({ part: f.part === x ? undefined : x })} className="px-3!">{x === f.muscle ? `Whole ${x}` : cap(x)}</Chip>)}</div>}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-2">
          <select aria-label="Equipment" className={inputCls} value={f.kit ?? ''} onChange={(e) => put({ kit: (e.target.value || undefined) as Equipment | undefined })}><option value="">Any equipment</option>{KIT.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select>
          <select aria-label="Level" className={inputCls} value={f.skill ?? ''} onChange={(e) => put({ skill: (e.target.value || undefined) as Skill | undefined })}><option value="">Any level</option>{(Object.keys(SKILL) as Skill[]).map((k) => <option key={k} value={k}>{SKILL[k]}</option>)}</select>
        </div>
        {known && <Chip on={!!f.mine} onClick={() => put({ mine: !f.mine })}>Only what I can do now</Chip>}
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-2"><p role="status" className="text-sm font-semibold">{count} {count === 1 ? 'exercise' : 'exercises'}</p>{filtered && <Button size="sm" variant="ghost" onClick={() => { setQ(''); setParams({}, { replace: true }) }}>Clear filters</Button>}</div>
      </div>
      {groups.map((g) => <section key={g.label ?? 'found'}>{g.label && <SectionTitle>{g.label}</SectionTitle>}<ul className={LIST} aria-label={g.label ?? 'Search results'}>{g.list.map((e) => <Row key={e.id} e={e} p={p} loadout={loadout} onOpen={() => { place = window.scrollY }} />)}</ul></section>)}
      {cardio && <Cardio q={q} />}
      {count === 0 && !(cardio && findCardio(q).length) && <Card><p className="text-sm">Nothing fits all of that. Try one filter less, or a shorter word.</p></Card>}
    </Screen>
  )
}
