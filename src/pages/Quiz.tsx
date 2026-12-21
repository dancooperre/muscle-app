import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { steps, type Step } from '../data/quiz'
import { useStore } from '../store'
import { detectPhone } from '../lib/detect'
import { DAY_NAMES } from '../lib/plan'
import { toggleExclusive } from '../lib/reminders'
import { cleanName } from '../lib/name'
import { cmToFtIn, ftInToCm, heightUnit, lbToKg, readHeight, readWeight, showHeight, showWeight, weightUnit } from '../lib/units'
import type { Profile, Units } from '../lib/types'
import { btnPrimary } from '../components/ui'
import ConnectPanel from '../components/ConnectPanel'

const chip = (on: boolean) =>
  `min-h-12 rounded-xl border px-4 text-left font-medium ${on ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-card'}`
const input = 'min-h-14 rounded-xl border border-line bg-card px-4 text-3xl font-bold'

export default function Quiz() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const { profile, step, done, units, setStep, finish } = useStore()

  const visible = useMemo(() => steps.filter((s) => !s.when || s.when(profile)), [profile])
  const idx = Math.min(step, visible.length - 1)
  const s = visible[idx]
  const last = idx === visible.length - 1

  // /quiz?step=calendar jumps straight to a question (used by Settings).
  useEffect(() => {
    const want = params.get('step')
    if (!want) return
    const i = visible.findIndex((v) => v.id === want)
    if (i >= 0) setStep(i)
    setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const next = () => {
    if (last) {
      finish()
      nav(done ? '/more' : '/plan')
    } else setStep(idx + 1)
  }
  const back = () => (idx === 0 ? nav(done ? '/more' : '/') : setStep(idx - 1))
  const hint = s.hint?.replace('{w}', weightUnit(units))

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-6 pt-5" style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}>
      <div className="flex items-center gap-3">
        <button onClick={back} aria-label="Back" className="flex size-11 items-center justify-center rounded-full border border-line text-lg">←</button>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={visible.length} aria-valuenow={idx + 1} aria-label="Quiz progress">
          <div className="h-full bg-accent transition-all" style={{ width: `${((idx + 1) / visible.length) * 100}%` }} />
        </div>
        <span className="w-10 text-right text-xs text-muted">{idx + 1}/{visible.length}</span>
      </div>
      <h1 className="mt-8 text-3xl font-bold leading-tight">{s.title}</h1>
      {hint && <p className="mt-2 text-muted">{hint}</p>}
      <div className="mt-6 flex-1">
        <StepBody key={s.id} s={s} next={next} last={last} />
      </div>
    </main>
  )
}

const has = (arr: number[], n: number) => arr.some((x) => Math.abs(x - n) < 0.01)
const sortNum = (a: number[]) => [...a].sort((x, y) => x - y)

function StepBody({ s, next, last }: { s: Step; next: () => void; last: boolean }) {
  const { profile, units, setAnswer, setUnits } = useStore()
  const label = last ? 'Finish' : 'Next'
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
  const [text, setText] = useState((s.kind === 'text' && (saved as string)) || '')

  if (s.kind === 'units') {
    const cur = useStore.getState().unitsSet ? units : undefined
    const pick = (u: Units) => { setUnits(u); next() }
    return (
      <div className="space-y-3">
        <button onClick={() => pick('imperial')} aria-pressed={cur === 'imperial'} className={`${chip(cur === 'imperial')} block w-full py-3`}>
          US<span className="block text-sm font-normal text-muted">lb, feet and inches</span>
        </button>
        <button onClick={() => pick('metric')} aria-pressed={cur === 'metric'} className={`${chip(cur === 'metric')} block w-full py-3`}>
          Metric<span className="block text-sm font-normal text-muted">kg, cm</span>
        </button>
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
          <button key={o.value} onClick={() => pick(o.value)} aria-pressed={current === o.value} className={`${chip(current === o.value)} block w-full py-3`}>
            {o.label}
            {o.hint && <span className="block text-sm font-normal text-muted">{o.hint}</span>}
          </button>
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
        {!ok && (num !== '' || ft !== '') && <p className="mt-2 text-sm text-red-400">That looks off. Check the number.</p>}
        <button disabled={!ok} onClick={save} className={`${btnPrimary} mt-8`}>{label}</button>
      </div>
    )
  }

  if (s.kind === 'chips') {
    const base = units === 'imperial' ? s.lb.map(lbToKg) : s.kg
    const kgList = list as number[]
    const all = sortNum([...base, ...kgList.filter((n) => !has(base, n))]) // keep anything saved in the other unit
    const toggle = (n: number) => setList(has(kgList, n) ? kgList.filter((x) => Math.abs(x - n) >= 0.01) : sortNum([...kgList, n]))
    return (
      <div>
        <div className="flex flex-wrap gap-2">
          {all.map((n) => (
            <button key={n} onClick={() => toggle(n)} aria-pressed={has(kgList, n)} className={`${chip(has(kgList, n))} min-w-16 text-center`}>
              {showWeight(n, units)} {weightUnit(units)}
            </button>
          ))}
        </div>
        <button onClick={() => { set(s.key, kgList); next() }} className={`${btnPrimary} mt-8`}>{label}</button>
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
        <button onClick={() => { set(s.key, nums); next() }} className={`${btnPrimary} mt-8`}>{nums.length ? label : 'Skip, not sure'}</button>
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
          <button key={o.value} onClick={() => toggle(o.value)} aria-pressed={list.includes(o.value)} className={`${chip(list.includes(o.value))} block w-full`}>
            {o.label}
            {o.hint && <span className="block text-sm font-normal text-muted">{o.hint}</span>}
          </button>
        ))}
        {s.none && <button onClick={() => setList([])} aria-pressed={list.length === 0} className={`${chip(list.length === 0)} block w-full`}>{s.none}</button>}
        <button disabled={!!s.required && list.length === 0} onClick={() => { set(s.key, list); next() }} className={`${btnPrimary} mt-5`}>{label}</button>
      </div>
    )
  }

  if (s.kind === 'connect') {
    return <ConnectPanel target={s.target} nameKey={s.key} label={s.label} placeholder={s.placeholder} nextLabel={label} onContinue={next} />
  }

  return (
    <div>
      <input value={text} maxLength={s.key === 'name' ? 30 : undefined} autoFocus={s.key === 'name'} autoComplete={s.key === 'name' ? 'given-name' : undefined} onChange={(e) => setText(e.target.value)} placeholder={s.placeholder} aria-label={s.title} className="min-h-14 w-full rounded-xl border border-line bg-card px-4" />
      <button disabled={!!s.required && !text.trim()} onClick={() => { set(s.key, s.key === 'name' ? cleanName(text) : text.trim()); next() }} className={`${btnPrimary} mt-8`}>{text.trim() || s.required ? label : 'Skip'}</button>
    </div>
  )
}
