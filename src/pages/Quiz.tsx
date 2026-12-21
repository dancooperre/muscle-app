import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { steps, type Step } from '../data/quiz'
import { useStore } from '../store'
import { detectPhone } from '../lib/detect'
import { DAY_NAMES } from '../lib/plan'
import { toggleExclusive } from '../lib/reminders'
import { cleanName } from '../lib/name'
import { addWeight, parseCustomWeight } from '../lib/weights'
import { cmToFtIn, ftInToCm, heightUnit, lbToKg, readHeight, readWeight, showHeight, showPlate, showWeight, weightUnit } from '../lib/units'
import type { Profile, Units } from '../lib/types'
import { BottomBar, Button, inputCls, ProgressBar } from '../components/ui'
import Icon from '../components/Icon'
import { nextUnanswered, sectionOf } from '../lib/answers'
import ConnectPanel from '../components/ConnectPanel'

const chip = (on: boolean) =>
  `relative min-h-14 rounded-2xl border px-4 text-left font-semibold transition active:scale-[.99] ${on ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-surface'}`
const input = 'min-h-14 rounded-2xl border border-line bg-surface px-4 text-3xl font-bold outline-none focus:border-accent'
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
  // edit mode: change one answer, then carry on only if the change opened new questions
  const [editing, setEditing] = useState(false)

  const visible = useMemo(() => steps.filter((s) => !s.when || s.when(profile)), [profile])
  const idx = Math.min(step, visible.length - 1)
  const s = visible[idx]
  const last = idx === visible.length - 1
  const home = done ? '/answers' : '/'

  // /quiz?edit=calendar (or the older ?step=) jumps straight to one question.
  useEffect(() => {
    const want = params.get('edit') ?? params.get('step')
    if (!want) return
    const i = visible.findIndex((v) => v.id === want)
    if (i >= 0) setStep(i)
    setEditing(params.get('edit') !== null && done)
    setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const next = () => {
    if (editing) {
      const st = useStore.getState()
      const vis = steps.filter((x) => !x.when || x.when(st.profile))
      const at = vis.findIndex((x) => x.id === s.id)
      const n = nextUnanswered(vis, at, st.profile, st.unitsSet)
      if (n >= 0) setStep(n)
      else nav('/answers')
      return
    }
    if (last) {
      finish()
      nav(done ? '/answers' : '/plan')
    } else setStep(idx + 1)
  }
  const back = () => (editing || idx === 0 ? nav(home) : setStep(idx - 1))
  const hint = s.hint?.replace('{w}', weightUnit(units))

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))] md:max-w-xl">
      <div className="flex items-center gap-3">
        <button onClick={back} aria-label={editing ? 'Cancel and go back' : 'Back'} className="flex size-11 items-center justify-center rounded-full border border-line bg-surface"><Icon name={editing ? 'x' : 'back'} size={20} /></button>
        <div className="flex-1"><ProgressBar value={idx + 1} max={visible.length} label="Quiz progress" /></div>
        <span className="w-12 text-right text-xs tabular-nums text-muted">{idx + 1} / {visible.length}</span>
      </div>
      <div key={s.id} className="rise mt-8 flex flex-1 flex-col">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">{editing ? 'Editing answer' : sectionOf(s.id)}</p>
        <h1 className="mt-2 text-[1.75rem] font-extrabold leading-tight tracking-tight">{s.title}</h1>
        {hint && <p className="mt-2 text-muted">{hint}</p>}
        <div className="mt-6 flex flex-1 flex-col [&>*]:flex [&>*]:flex-1 [&>*]:flex-col">
          <StepBody s={s} next={next} last={last && !editing} editing={editing} />
        </div>
      </div>
    </main>
  )
}

const has = (arr: number[], n: number) => arr.some((x) => Math.abs(x - n) < 0.01)
const sortNum = (a: number[]) => [...a].sort((x, y) => x - y)

function StepBody({ s, next, last, editing }: { s: Step; next: () => void; last: boolean; editing: boolean }) {
  const { profile, units, setAnswer, setUnits } = useStore()
  const label = last ? 'Finish' : editing ? 'Save' : 'Next'
  const set = setAnswer as (k: string, v: unknown) => void
  const saved = 'key' in s ? profile[s.key as keyof Profile] : undefined

  // ---- local state for the different step kinds ----
  const [num, setNum] = useState(() => {
    if (s.kind !== 'number') return ''
    const v = (saved as number | undefined) ?? s.fallback
    return String(s.key === 'weightKg' ? showWeight(v, units) : s.key === 'heightCm' ? showHeight(v, units) : v)
  })
  const [ft, setFt] = useState(() => {
    if (s.kind !== 'number' || s.key !== 'heightCm') return ''
    return String(cmToFtIn((saved as number | undefined) ?? s.fallback).ft)
  })
  const [inch, setInch] = useState(() => {
    if (s.kind !== 'number' || s.key !== 'heightCm') return ''
    return String(cmToFtIn((saved as number | undefined) ?? s.fallback).inches)
  })
  const [list, setList] = useState<(string | number)[]>(() => {
    if (s.kind === 'chips') return (saved as number[] | undefined) ?? (units === 'imperial' ? s.fallbackLb.map(lbToKg) : s.fallbackKg)
    if (s.kind === 'multi') return (saved as string[] | undefined) ?? []
    if (s.kind === 'weekdays') return (saved as number[] | undefined) ?? []
    return []
  })
  const [otherOpen, setOtherOpen] = useState(false)
  const [otherText, setOtherText] = useState('')
  const [otherErr, setOtherErr] = useState('')
  const [text, setText] = useState((s.kind === 'text' && (saved as string)) || '')

  if (s.kind === 'units') {
    const cur = useStore.getState().unitsSet ? units : undefined
    const pick = (u: Units) => { setUnits(u); next() }
    return (
      <div className="space-y-3">
        <Option on={cur === 'imperial'} onClick={() => pick('imperial')} title="US" hint="lb, feet and inches" />
        <Option on={cur === 'metric'} onClick={() => pick('metric')} title="Metric" hint="kg, cm" />
      </div>
    )
  }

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
        {s.options.map((o) => (
          <Option key={o.value} on={current === o.value} onClick={() => pick(o.value)} title={o.label} hint={o.hint} />
        ))}
      </div>
    )
  }

  if (s.kind === 'number') {
    const isHeightUs = s.key === 'heightCm' && units === 'imperial'
    let metric: number
    let ok: boolean
    if (isHeightUs) {
      const f = Number(ft), i = Number(inch)
      metric = ftInToCm(f, i)
      ok = ft !== '' && inch !== '' && i >= 0 && i < 12 && metric >= s.min && metric <= s.max
    } else {
      const v = Number(num)
      metric = s.key === 'weightKg' ? readWeight(v, units) : s.key === 'heightCm' ? readHeight(v, units) : v
      ok = num !== '' && metric >= s.min && metric <= s.max
    }
    const unit = s.key === 'weightKg' ? weightUnit(units) : s.key === 'heightCm' ? heightUnit(units) : 'years'
    const save = () => { set(s.key, Math.round(metric * 10) / 10); next() }
    const clean = (v: string) => v.replace(',', '.')
    return (
      <div>
        {isHeightUs ? (
          <div className="flex items-end gap-3">
            <label className="text-sm text-muted">Feet
              <input autoFocus inputMode="numeric" value={ft} onChange={(e) => setFt(e.target.value.replace(/\D/g, ''))} aria-label="Feet" className={`${input} mt-1 block w-24`} />
            </label>
            <label className="text-sm text-muted">Inches
              <input inputMode="decimal" value={inch} onChange={(e) => setInch(clean(e.target.value))} onKeyDown={(e) => e.key === 'Enter' && ok && save()} aria-label="Inches" className={`${input} mt-1 block w-24`} />
            </label>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <input
              autoFocus inputMode="decimal" value={num} aria-label={s.title}
              onChange={(e) => setNum(clean(e.target.value))}
              onKeyDown={(e) => e.key === 'Enter' && ok && save()}
              className={`${input} w-40`}
            />
            <span className="text-lg text-muted">{unit}</span>
          </div>
        )}
        {!ok && (num !== '' || ft !== '') && <p className="mt-2 text-sm text-danger">That looks off. Check the number.</p>}
        <ActionBar><Button size="lg" block disabled={!ok} onClick={save}>{label}</Button></ActionBar>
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

  if (s.kind === 'weekdays') {
    const nums = list as number[]
    const toggle = (d: number) => setList(nums.includes(d) ? nums.filter((x) => x !== d) : sortNum([...nums, d]))
    return (
      <div>
        <div className="grid grid-cols-4 gap-2">
          {DAY_NAMES.map((n, d) => (
            <button key={n} onClick={() => toggle(d)} aria-pressed={nums.includes(d)} className={`${chip(nums.includes(d))} text-center`}>{n}</button>
          ))}
        </div>
        <ActionBar><Button size="lg" block onClick={() => { set(s.key, nums); next() }}>{nums.length ? label : 'Skip, not sure'}</Button></ActionBar>
      </div>
    )
  }

  if (s.kind === 'multi') {
    const toggle = (v: string) =>
      setList((l) => s.exclusive
        ? toggleExclusive(l as string[], v, s.exclusive)
        : l.includes(v) ? l.filter((x) => x !== v) : [...l, v])
    return (
      <div className="space-y-3">
        {s.options.map((o) => (
          <Option key={o.value} multi on={list.includes(o.value)} onClick={() => toggle(o.value)} title={o.label} hint={o.hint} />
        ))}
        {s.none && <Option multi on={list.length === 0} onClick={() => setList([])} title={s.none} />}
        <ActionBar><Button size="lg" block disabled={!!s.required && list.length === 0} onClick={() => { set(s.key, list); next() }}>{label}</Button></ActionBar>
      </div>
    )
  }

  if (s.kind === 'connect') {
    return <ConnectPanel target={s.target} nameKey={s.key} label={s.label} placeholder={s.placeholder} nextLabel={label} onContinue={next} />
  }

  return (
    <div>
      <input value={text} maxLength={s.key === 'name' ? 30 : undefined} autoFocus={s.key === 'name'} autoComplete={s.key === 'name' ? 'given-name' : undefined} onChange={(e) => setText(e.target.value)} placeholder={s.placeholder} aria-label={s.title} className={`${inputCls} min-h-14`} />
      <ActionBar><Button size="lg" block disabled={!!s.required && !text.trim()} onClick={() => { set(s.key, s.key === 'name' ? cleanName(text) : text.trim()); next() }}>{text.trim() || s.required ? label : 'Skip'}</Button></ActionBar>
    </div>
  )
}
