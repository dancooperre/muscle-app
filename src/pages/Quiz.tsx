import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { optionsFor, screenOf, visibleScreens, type Step } from '../data/quiz'
import { isComplete, useStore } from '../store'
import { whatChanged } from '../lib/ripple'
import { ymd } from '../lib/week'
import { detectPhone } from '../lib/detect'
import { toggleExclusive } from '../lib/reminders'
import { cleanName } from '../lib/name'
import { addWeight, parseCustomWeight } from '../lib/weights'
import { lbToKg, showPlate, weightUnit } from '../lib/units'
import type { Profile } from '../lib/types'
import { BottomBar, Button, inputCls, ProgressBar } from '../components/ui'
import Icon from '../components/Icon'
import { nextUnansweredScreen, sectionOf } from '../lib/answers'
import ConnectPanel from '../components/ConnectPanel'
import GearPicker from '../components/GearPicker'
import { SportStep } from '../components/SportPicker'
import { TasteStep } from '../components/TastePicker'
import QuizGroup from '../components/QuizGroup'

const chip = (on: boolean) =>
  `relative min-h-14 rounded-2xl border px-4 text-left font-semibold transition active:scale-[.99] ${on ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-surface'}`
/** Big tappable option with a radio / check mark on the right. */
function Option({ on, onClick, title, hint, multi }: { on: boolean; onClick: () => void; title: string; hint?: string; multi?: boolean }) {
  return (
    <button onClick={onClick} aria-pressed={on} className={`${chip(on)} flex w-full items-center gap-3 py-3`}>
      <span className="min-w-0 flex-1"><span className="block">{title}</span>{hint && <span className="block text-sm font-normal text-muted">{hint}</span>}</span>
      <span aria-hidden className={`flex size-6 shrink-0 items-center justify-center border-2 ${multi ? 'rounded-md' : 'rounded-full'} ${on ? 'border-accent bg-accent text-accent-ink' : 'border-line'}`}>{on && <Icon name="check" size={14} strokeWidth={3} />}</span>
    </button>
  )
}
const ActionBar = BottomBar

export default function Quiz() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const { profile, step, done, units, setStep, finish } = useStore()
  // edit mode: change one screen, then carry on only if the change opened new questions
  const [editing, setEditing] = useState(false)

  const visible = useMemo(() => visibleScreens(profile), [profile])
  const idx = Math.min(step, visible.length - 1)
  const sc = visible[idx]
  const last = idx === visible.length - 1
  const home = done ? '/answers' : '/'

  // /quiz?edit=age (or the older ?step=) jumps straight to the screen that asks that question.
  useEffect(() => {
    const want = params.get('edit') ?? params.get('step')
    if (!want) return
    const target = screenOf(want)
    const i = target ? visible.findIndex((v) => v.id === target.id) : -1
    if (i >= 0) setStep(i)
    setEditing(params.get('edit') !== null && done)
    setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // what everything looked like before the edit, to say what it changed
  const [was] = useState(() => useStore.getState())
  const saved = () => {
    const now = useStore.getState()
    const news = isComplete(was.profile) && isComplete(now.profile) ? whatChanged({ ...was, profile: was.profile }, { ...now, profile: now.profile }, ymd(new Date())) : []
    nav('/answers', { state: { news } })
  }
  const next = () => {
    if (editing) {
      const st = useStore.getState()
      const vis = visibleScreens(st.profile)
      const at = vis.findIndex((x) => x.id === sc.id)
      const n = nextUnansweredScreen(vis, at, st.profile, st.unitsSet)
      if (n >= 0) setStep(n)
      else saved()
      return
    }
    if (last) {
      finish()
      nav(done ? '/answers' : '/goals?first=1')
    } else setStep(idx + 1)
  }
  const back = () => (editing || idx === 0 ? nav(home) : setStep(idx - 1))
  const single = sc.members.length === 1 ? sc.members[0] : undefined
  const hint = sc.hint?.replace('{w}', weightUnit(units))
  const label = last && !editing ? 'Finish' : editing ? 'Save' : 'Next'

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))] md:max-w-xl">
      <div className="flex items-center gap-3">
        <button onClick={back} aria-label={editing ? 'Cancel and go back' : 'Back'} className="flex size-11 items-center justify-center rounded-full border border-line bg-surface"><Icon name={editing ? 'x' : 'back'} size={20} /></button>
        <div className="flex-1"><ProgressBar value={idx + 1} max={visible.length} label="Quiz progress" /></div>
        <span className="w-12 text-right text-xs tabular-nums text-muted">{idx + 1} / {visible.length}</span>
      </div>
      <div key={sc.id} className="rise mt-8 flex flex-1 flex-col">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">{editing ? 'Editing answer' : sectionOf(sc.members[0].id)}</p>
        <h1 className="mt-2 text-[1.75rem] font-extrabold leading-tight tracking-tight">{sc.title}</h1>
        {hint && <p className="mt-2 text-muted">{hint}</p>}
        <div className="mt-6 flex flex-1 flex-col [&>*]:flex [&>*]:flex-1 [&>*]:flex-col">
          {single
            ? <StepBody s={single} next={next} last={last && !editing} editing={editing} />
            : <QuizGroup screen={sc} label={label} onDone={next} />}
        </div>
      </div>
    </main>
  )
}

const has = (arr: number[], n: number) => arr.some((x) => Math.abs(x - n) < 0.01)
const sortNum = (a: number[]) => [...a].sort((x, y) => x - y)

function StepBody({ s, next, last, editing }: { s: Step; next: () => void; last: boolean; editing: boolean }) {
  const { profile, units, setAnswer } = useStore()
  const label = last ? 'Finish' : editing ? 'Save' : 'Next'
  const set = setAnswer as (k: string, v: unknown) => void
  const saved = 'key' in s ? profile[s.key as keyof Profile] : undefined

  // ---- local state for the different step kinds ----
  const [list, setList] = useState<(string | number)[]>(() => {
    if (s.kind === 'chips') return (saved as number[] | undefined) ?? (units === 'imperial' ? s.fallbackLb.map(lbToKg) : s.fallbackKg)
    if (s.kind === 'multi') return (saved as string[] | undefined) ?? []
    return []
  })
  const [otherOpen, setOtherOpen] = useState(false)
  const [otherText, setOtherText] = useState('')
  const [otherErr, setOtherErr] = useState('')
  const [text, setText] = useState((s.kind === 'text' && (saved as string)) || '')

  if (s.kind === 'choice') {
    const current = s.bool ? (saved === undefined ? undefined : saved ? 'yes' : 'no')
      : s.key === 'phone' && saved === undefined ? detectPhone()
      : saved === undefined ? undefined : String(saved)
    const pick = (v: string) => {
      set(s.key, s.bool ? v === 'yes' : s.num ? Number(v) : v)
      next()
    }
    return (
      <div className="space-y-3">
        {optionsFor(s.options, profile).map((o) => (
          <Option key={o.value} on={current === o.value} onClick={() => pick(o.value)} title={o.label} hint={o.hint} />
        ))}
      </div>
    )
  }

  if (s.kind === 'chips') {
    const base = units === 'imperial' ? s.lb.map(lbToKg) : s.kg
    const kgList = list as number[]
    const all = sortNum([...base, ...kgList.filter((n) => !has(base, n))]) // keep anything saved in the other unit
    const addOther = () => {
      const r = parseCustomWeight(otherText, units, s.key)
      if ('error' in r) return setOtherErr(r.error)
      setList(addWeight(kgList, r.kg)); setOtherText(''); setOtherErr('')
    }
    const toggle = (n: number) => setList(has(kgList, n) ? kgList.filter((x) => Math.abs(x - n) >= 0.01) : sortNum([...kgList, n]))
    return (
      <div>
        <div className="flex flex-wrap gap-2">
          {all.map((n) => (
            <button key={n} onClick={() => toggle(n)} aria-pressed={has(kgList, n)} className={`${chip(has(kgList, n))} min-w-16 text-center`}>
              {showPlate(n, units)} {weightUnit(units)}
            </button>
          ))}
          <button onClick={() => setOtherOpen(!otherOpen)} aria-expanded={otherOpen} className={`${chip(otherOpen)} min-w-16 text-center`}>Other</button>
        </div>
        {otherOpen && (
          <div className="rise mt-4 rounded-3xl border border-line bg-surface p-4">
            <label htmlFor="other-weight" className="text-sm font-semibold">Type a weight you own</label>
            <p className="mt-1 text-xs text-muted">For example a special plate, dumbbell or kettlebell. In {weightUnit(units)}.</p>
            <div className="mt-3 flex gap-2">
              <input id="other-weight" inputMode="decimal" value={otherText} onChange={(e) => { setOtherText(e.target.value); setOtherErr('') }}
                onKeyDown={(e) => e.key === 'Enter' && addOther()} placeholder={`e.g. ${units === 'imperial' ? '12.5' : '7.5'}`} aria-label={`Weight in ${weightUnit(units)}`}
                className="min-h-12 min-w-0 flex-1 rounded-2xl border border-line bg-surface2 px-4 text-lg font-bold outline-none focus:border-accent" />
              <Button onClick={addOther}>Add</Button>
            </div>
            {otherErr && <p role="alert" className="mt-2 text-sm text-danger">{otherErr}</p>}
          </div>
        )}
        <ActionBar><Button size="lg" block onClick={() => { set(s.key, kgList); next() }}>{label}</Button></ActionBar>
      </div>
    )
  }

  if (s.kind === 'multi') {
    const toggle = (v: string) =>
      setList((l) => s.exclusive
        ? toggleExclusive(l as string[], v, s.exclusive)
        : l.includes(v) ? l.filter((x) => x !== v) : [...l, v])
    return (
      <div className="space-y-3" role="group" aria-label={s.title}>
        {s.options.map((o) => (
          <Option key={o.value} multi on={list.includes(o.value)} onClick={() => toggle(o.value)} title={o.label} hint={o.hint} />
        ))}
        {s.none && <Option multi on={list.length === 0} onClick={() => setList([])} title={s.none} />}
        <ActionBar><Button size="lg" block disabled={!!s.required && list.length === 0} onClick={() => { set(s.key, list); next() }}>{label}</Button></ActionBar>
      </div>
    )
  }

  if (s.kind === 'sport') return <SportStep label={label} onDone={next} />
  if (s.kind === 'tastes') return <TasteStep label={label} onDone={next} />
  if (s.kind === 'gear') return <GearPicker label={label} onDone={next} />

  if (s.kind === 'connect') {
    return <ConnectPanel target={s.target} nameKey={s.key} label={s.label} placeholder={s.placeholder} nextLabel={label} onContinue={next} />
  }

  if (s.kind !== 'text') return null // units, number and weekday questions live on grouped screens (QuizGroup)
  return (
    <div>
      <input value={text} maxLength={s.key === 'name' ? 30 : undefined} autoFocus={s.key === 'name'} autoComplete={s.key === 'name' ? 'given-name' : undefined} onChange={(e) => setText(e.target.value)} placeholder={s.placeholder} aria-label={s.title} className={`${inputCls} min-h-14`} />
      <ActionBar><Button size="lg" block disabled={!!s.required && !text.trim()} onClick={() => { set(s.key, s.key === 'name' ? cleanName(text) : text.trim()); next() }}>{text.trim() || s.required ? label : 'Skip'}</Button></ActionBar>
    </div>
  )
}
