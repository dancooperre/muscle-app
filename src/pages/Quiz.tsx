import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { steps, type Step } from '../data/quiz'
import { useStore } from '../store'
import { detectPhone } from '../lib/detect'
import { heightUnit, readHeight, readWeight, showHeight, showWeight, weightUnit } from '../lib/units'
import type { Profile } from '../lib/types'
import { btnPrimary } from '../components/ui'

const chip = (on: boolean) =>
  `min-h-12 rounded-xl border px-4 text-left font-medium ${on ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-card'}`

export default function Quiz() {
  const nav = useNavigate()
  const { profile, step, done, units, setAnswer, setStep, finish } = useStore()

  const visible = useMemo(
    () =>
      steps.filter((s) => {
        if (s.id === 'plates') return profile.equipment?.includes('barbell')
        if (s.id === 'dumbbells') return profile.equipment?.includes('dumbbells')
        return true
      }),
    [profile.equipment],
  )
  const idx = Math.min(step, visible.length - 1)
  const s = visible[idx]
  const last = idx === visible.length - 1

  const next = () => {
    if (last) {
      finish()
      nav(done ? '/more' : '/plan')
    } else setStep(idx + 1)
  }
  const back = () => (idx === 0 ? nav(done ? '/more' : '/') : setStep(idx - 1))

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
      {s.hint && <p className="mt-2 text-muted">{s.hint}</p>}
      <div className="mt-6 flex-1">
        <StepBody key={s.id} s={s} profile={profile} units={units} setAnswer={setAnswer} next={next} last={last} />
      </div>
    </main>
  )
}

interface BodyProps {
  s: Step
  profile: Partial<Profile>
  units: 'metric' | 'imperial'
  setAnswer: <K extends keyof Profile>(k: K, v: Profile[K]) => void
  next: () => void
  last: boolean
}

function StepBody({ s, profile, units, setAnswer, next, last }: BodyProps) {
  const label = last ? 'Finish' : 'Next'
  const saved = profile[s.key]

  const [num, setNum] = useState(() => {
    if (s.kind !== 'number') return ''
    const v = (saved as number | undefined) ?? s.fallback
    return String(s.key === 'weightKg' ? showWeight(v, units) : s.key === 'heightCm' ? showHeight(v, units) : v)
  })
  const [list, setList] = useState<(string | number)[]>(() => {
    if (s.kind === 'chips') return (saved as number[] | undefined) ?? s.fallback
    if (s.kind === 'multi') return (saved as string[] | undefined) ?? []
    return []
  })
  const [text, setText] = useState((s.kind === 'text' && (saved as string)) || '')

  if (s.kind === 'choice') {
    const current = s.bool ? (saved === undefined ? undefined : saved ? 'yes' : 'no')
      : s.key === 'phone' && saved === undefined ? detectPhone()
      : saved === undefined ? undefined : String(saved)
    const pick = (v: string) => {
      if (s.bool) setAnswer(s.key as 'dairyFree', v === 'yes')
      else if (s.num) setAnswer(s.key as 'daysPerWeek', Number(v))
      else setAnswer(s.key as 'sex', v as never)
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
    const v = Number(num)
    const unit = s.key === 'weightKg' ? weightUnit(units) : s.key === 'heightCm' ? heightUnit(units) : 'years'
    const toMetric = (x: number) => (s.key === 'weightKg' ? readWeight(x, units) : s.key === 'heightCm' ? readHeight(x, units) : x)
    const kg = toMetric(v)
    const ok = num !== '' && kg >= s.min && kg <= s.max
    const save = () => { setAnswer(s.key, Math.round(kg * 10) / 10); next() }
    return (
      <div>
        <div className="flex items-center gap-3">
          <input
            autoFocus inputMode="decimal" value={num} aria-label={s.title}
            onChange={(e) => setNum(e.target.value.replace(',', '.'))}
            onKeyDown={(e) => e.key === 'Enter' && ok && save()}
            className="min-h-14 w-40 rounded-xl border border-line bg-card px-4 text-3xl font-bold"
          />
          <span className="text-lg text-muted">{unit}</span>
        </div>
        {!ok && num !== '' && <p className="mt-2 text-sm text-red-400">That looks off. Check the number.</p>}
        <button disabled={!ok} onClick={save} className={`${btnPrimary} mt-8`}>{label}</button>
      </div>
    )
  }

  if (s.kind === 'chips') {
    const toggle = (n: number) => setList((l) => (l.includes(n) ? l.filter((x) => x !== n) : [...l, n].sort((a, b) => Number(a) - Number(b))))
    return (
      <div>
        <div className="flex flex-wrap gap-2">
          {s.values.map((n) => (
            <button key={n} onClick={() => toggle(n)} aria-pressed={list.includes(n)} className={`${chip(list.includes(n))} min-w-16 text-center`}>
              {n} kg
            </button>
          ))}
        </div>
        <button onClick={() => { setAnswer(s.key, list as number[]); next() }} className={`${btnPrimary} mt-8`}>{label}</button>
      </div>
    )
  }

  if (s.kind === 'multi') {
    const toggle = (v: string) => setList((l) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]))
    const needOne = s.key === 'equipment'
    return (
      <div className="space-y-3">
        {s.options.map((o) => (
          <button key={o.value} onClick={() => toggle(o.value)} aria-pressed={list.includes(o.value)} className={`${chip(list.includes(o.value))} block w-full`}>{o.label}</button>
        ))}
        {s.none && <button onClick={() => setList([])} aria-pressed={list.length === 0} className={`${chip(list.length === 0)} block w-full`}>{s.none}</button>}
        <button disabled={needOne && list.length === 0} onClick={() => { setAnswer(s.key as 'injuries', list as string[]); next() }} className={`${btnPrimary} mt-5`}>{label}</button>
      </div>
    )
  }

  return (
    <div>
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder={s.placeholder} aria-label={s.title} className="min-h-14 w-full rounded-xl border border-line bg-card px-4" />
      <button onClick={() => { setAnswer('dislikes', text.trim()); next() }} className={`${btnPrimary} mt-8`}>{text.trim() ? label : `Skip`}</button>
    </div>
  )
}
