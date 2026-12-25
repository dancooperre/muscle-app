import { useState } from 'react'
import { optionsFor, type QuizScreen, type Step } from '../data/quiz'
import { useStore } from '../store'
import { detectPhone } from '../lib/detect'
import { toggleExclusive } from '../lib/reminders'
import { cleanName } from '../lib/name'
import { cmToFtIn, ftInToCm, heightUnit, readHeight, readWeight, showHeight, showWeight, weightUnit } from '../lib/units'
import type { Profile, Units } from '../lib/types'
import { BottomBar, Button, Chip, Segmented, cx, inputCls } from './ui'
import BirthField from './BirthField'
import DayChips, { ALL_DAYS } from './DayChips'
import Icon from './Icon'

type Val = string | number | boolean | string[] | number[] | undefined
type Num = Extract<Step, { kind: 'number' }>

/** Sensible starting picks so most people only change a few things. Shown selected, never hidden. */
const DEFAULTS: Record<string, string> = { appetite: 'normal', meals: '3', budget: 'medium', tastes: 'most', diet: 'no', days: '3', warmMins: '10', workMins: '45', coolMins: '5', checkTimes: 'no', remindCount: 'workouts' }

const toStr = (s: Extract<Step, { kind: 'choice' }>, v: unknown): string | undefined =>
  v === undefined ? undefined : s.bool ? (v ? 'yes' : 'no') : String(v)
const fromStr = (s: Extract<Step, { kind: 'choice' }>, v: string) => (s.bool ? v === 'yes' : s.num ? Number(v) : v)

function Hint({ children }: { children?: string }) {
  return children ? <p className="mt-0.5 text-sm text-muted">{children}</p> : null
}

/** One number field. Reports the metric value, or undefined while the text is empty or out of range. */
function NumberField({ s, units, initial, onChange }: { s: Num; units: Units; initial?: number; onChange: (metric: number | undefined) => void }) {
  const us = s.key === 'heightCm' && units === 'imperial'
  const start = initial === undefined ? undefined : s.key === 'weightKg' ? showWeight(initial, units) : showHeight(initial, units)
  const [num, setNum] = useState(us || start === undefined ? '' : String(start))
  const [ft, setFt] = useState(us && initial !== undefined ? String(cmToFtIn(initial).ft) : '')
  const [inch, setInch] = useState(us && initial !== undefined ? String(cmToFtIn(initial).inches) : '')
  const clean = (v: string) => v.replace(',', '.')
  const report = (n: string, f: string, i: string) => {
    let metric: number
    if (us) {
      metric = ftInToCm(Number(f), Number(i))
      return onChange(f !== '' && i !== '' && Number(i) >= 0 && Number(i) < 12 && metric >= s.min && metric <= s.max ? Math.round(metric * 10) / 10 : undefined)
    }
    metric = s.key === 'weightKg' ? readWeight(Number(n), units) : readHeight(Number(n), units)
    onChange(n !== '' && metric >= s.min && metric <= s.max ? Math.round(metric * 10) / 10 : undefined)
  }
  const unit = s.key === 'weightKg' ? weightUnit(units) : heightUnit(units)
  const box = `${inputCls} text-xl font-bold`
  return us ? (
    <div className="flex items-center gap-2">
      <input inputMode="numeric" aria-label={`${s.title} feet`} placeholder="5" value={ft} onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); setFt(v); report(num, v, inch) }} className={`${box} w-20!`} />
      <span className="text-muted">ft</span>
      <input inputMode="decimal" aria-label={`${s.title} inches`} placeholder="9" value={inch} onChange={(e) => { const v = clean(e.target.value); setInch(v); report(num, ft, v) }} className={`${box} w-20!`} />
      <span className="text-muted">in</span>
    </div>
  ) : (
    <div className="flex items-center gap-2">
      <input inputMode="decimal" aria-label={s.title} placeholder={s.key === 'weightKg' ? (units === 'imperial' ? '150' : '70') : '175'}
        value={num} onChange={(e) => { const v = clean(e.target.value); setNum(v); report(v, ft, inch) }} className={`${box} w-32!`} />
      <span className="text-muted">{unit}</span>
    </div>
  )
}

export default function QuizGroup({ screen, label, onDone }: { screen: QuizScreen; label: string; onDone: () => void }) {
  const { profile, units, unitsSet, setAnswer, setBirth, setUnits } = useStore()
  const set = setAnswer as (k: string, v: unknown) => void
  const members = screen.members

  // value of every member, as the person sees it
  const [vals, setVals] = useState<Record<string, Val>>(() => {
    const out: Record<string, Val> = {}
    for (const m of members) {
      const saved = 'key' in m ? profile[m.key as keyof Profile] : undefined
      if (m.kind === 'choice') out[m.id] = toStr(m, saved) ?? (m.key === 'phone' ? detectPhone() : DEFAULTS[m.id])
      else if (m.kind === 'multi') out[m.id] = (saved as string[] | undefined) ?? (m.id === 'trainTimes' ? ['any'] : [])
      else if (m.kind === 'weekdays') out[m.id] = (saved as number[] | undefined) ?? ALL_DAYS
      else if (m.kind === 'birth') out[m.id] = (saved as string | undefined) ?? (profile.age !== undefined ? 'keep' : '')
      else if (m.kind === 'number') out[m.id] = saved as number | undefined
      else if (m.kind === 'text') out[m.id] = (saved as string | undefined) ?? ''
    }
    return out
  })
  const put = (id: string, v: Val) => setVals((x) => ({ ...x, [id]: v }))

  const ready = members.every((m) => {
    const v = vals[m.id]
    if (m.kind === 'units') return unitsSet
    if (m.kind === 'choice') return v !== undefined
    if (m.kind === 'weekdays') return (v as number[]).length > 0
    if (m.kind === 'birth') return v !== ''
    if (m.kind === 'number') return typeof v === 'number'
    if (m.kind === 'multi') return !m.required || (v as string[]).length > 0
    if (m.kind === 'text') return !m.required || String(v).trim() !== ''
    return true
  })

  const save = () => {
    for (const m of members) {
      const v = vals[m.id]
      if (m.kind === 'birth') { if (v !== 'keep') setBirth(String(v)) }
      else if (m.kind === 'choice') set(m.key, fromStr(m, v as string))
      else if (m.kind === 'number') set(m.key, v)
      else if (m.kind === 'multi' || m.kind === 'weekdays') set(m.key, v)
      else if (m.kind === 'text') set(m.key, m.key === 'name' ? cleanName(String(v)) : String(v).trim())
    }
    // the old "session length" is now the total of the three parts
    if (members.some((m) => m.id === 'workMins')) {
      const n = (id: string) => Number(vals[id] ?? 0)
      set('sessionMins', n('warmMins') + n('workMins') + n('coolMins'))
    }
    onDone()
  }

  return (
    <div className="space-y-7">
      {members.map((m) => (
        <div key={m.id} {...(m.kind === 'choice' || m.kind === 'multi' ? { role: 'group', 'aria-label': m.title } : {})}>
          <p className="font-semibold">{m.title}</p>
          {m.kind !== 'text' && <Hint>{m.id === 'name' ? undefined : m.hint}</Hint>}
          <div className="mt-2.5">
            {m.kind === 'units' && (
              <Segmented label="Units" value={unitsSet ? units : undefined} onChange={(u: Units) => setUnits(u)}
                options={[{ v: 'imperial', label: 'US (lb, ft, in)' }, { v: 'metric', label: 'Metric (kg, cm)' }]} />
            )}
            {m.kind === 'birth' && <BirthField initial={profile.birth} onChange={(b) => put(m.id, b ?? '')} />}
            {m.kind === 'text' && (
              <>
                <input value={String(vals[m.id] ?? '')} maxLength={m.key === 'name' ? 30 : undefined} autoComplete={m.key === 'name' ? 'given-name' : undefined}
                  onChange={(e) => put(m.id, e.target.value)} placeholder={m.placeholder} aria-label={m.title} className={inputCls} />
                {m.hint && m.id !== 'name' && <Hint>{m.hint}</Hint>}
              </>
            )}
            {m.kind === 'weekdays' && <DayChips label={m.title} value={vals[m.id] as number[]} onChange={(d) => put(m.id, d)} />}
            {m.kind === 'number' && (
              <NumberField s={m} units={units} initial={vals[m.id] as number | undefined} onChange={(n) => put(m.id, n)} />
            )}
            {m.kind === 'choice' && (m.options.some((o) => o.hint) ? (
              <div className="space-y-2">
                {optionsFor(m.options, profile).map((o) => (
                  <button key={o.value} onClick={() => put(m.id, o.value)} aria-pressed={vals[m.id] === o.value}
                    className={cx('flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left font-semibold transition active:scale-[.99]', vals[m.id] === o.value ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-surface')}>
                    <span className="min-w-0 flex-1"><span className="block">{o.label}</span>{o.hint && <span className="block text-sm font-normal text-muted">{o.hint}</span>}</span>
                    <span aria-hidden className={cx('flex size-6 shrink-0 items-center justify-center rounded-full border-2', vals[m.id] === o.value ? 'border-accent bg-accent text-accent-ink' : 'border-line')}>{vals[m.id] === o.value && <Icon name="check" size={14} strokeWidth={3} />}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {optionsFor(m.options, profile).map((o) => <Chip key={o.value} on={vals[m.id] === o.value} onClick={() => put(m.id, o.value)}>{o.label}</Chip>)}
              </div>
            ))}
            {m.closed && m.closed(profile).map((x) => <details key={x.label} className="mt-2 rounded-2xl border border-dashed border-line px-4"><summary className="flex min-h-12 cursor-pointer items-center gap-2 py-2 text-sm text-muted"><Icon name="lock" size={16} className="shrink-0" /><span className="min-w-0 flex-1"><b>{x.label}</b>: not open. Why?</span></summary><p className="pb-3 text-sm">{x.why}</p></details>)}
            {m.kind === 'multi' && (
              <div className="space-y-2">
                {m.options.map((o) => {
                  const on = (vals[m.id] as string[]).includes(o.value)
                  return (
                    <button key={o.value} aria-pressed={on}
                      onClick={() => put(m.id, m.exclusive ? toggleExclusive(vals[m.id] as string[], o.value, m.exclusive) : on ? (vals[m.id] as string[]).filter((x) => x !== o.value) : [...(vals[m.id] as string[]), o.value])}
                      className={cx('flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left font-semibold transition active:scale-[.99]', on ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-surface')}>
                      <span className="min-w-0 flex-1"><span className="block">{o.label}</span>{o.hint && <span className="block text-sm font-normal text-muted">{o.hint}</span>}</span>
                      <span aria-hidden className={cx('flex size-6 shrink-0 items-center justify-center rounded-md border-2', on ? 'border-accent bg-accent text-accent-ink' : 'border-line')}>{on && <Icon name="check" size={14} strokeWidth={3} />}</span>
                    </button>
                  )
                })}
                {m.none && <button aria-pressed={!(vals[m.id] as string[]).length} onClick={() => put(m.id, [])} className={cx('min-h-12 w-full rounded-2xl border px-4 py-3 text-left font-semibold', (vals[m.id] as string[]).length ? 'border-line bg-surface' : 'border-accent bg-accent/15 text-accent')}>{m.none}</button>}
              </div>
            )}
          </div>
        </div>
      ))}
      <BottomBar><Button size="lg" block disabled={!ready} onClick={save}>{label}</Button></BottomBar>
    </div>
  )
}
