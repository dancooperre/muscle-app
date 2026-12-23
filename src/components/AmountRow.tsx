import { useState } from 'react'
import type { Ingredient } from '../data/shakes'
import { allMeasures, measureName, measuresFor, perMeasure, readNumber, showNumber, usualMeasure, type Measure } from '../lib/measure'
import type { Units } from '../lib/types'
import { Chip, inputCls } from './ui'

const PARTS: [number, string][] = [[0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [0.75, '¾'], [1, '1']]
const SERVED: [number, string][] = [[0.5, '½'], [1, '1'], [1.5, '1½'], [2, '2'], [3, '3']]
interface Props { x: Ingredient; amount: number; measure?: Measure; units: Units; max: number; most: number; onAmount: (n: number, exact: boolean) => void; onMeasure: (m: Measure) => void }

/** One ingredient: type the exact amount in the measure they use, or drag the slider. Under it, the same amount in every other measure. */
export default function AmountRow({ x, amount, measure, units, max, most, onAmount, onMeasure }: Props) {
  const list = measuresFor(x), m = measure && list.includes(measure) ? measure : usualMeasure(x, units), per = perMeasure(x, m) ?? 1
  const [text, setText] = useState<string>() // only while they type
  const typed = text === undefined ? undefined : readNumber(text), wrong = !!text?.trim() && typed === undefined, over = typed !== undefined && typed * per > most + 1e-6
  const type = (t: string) => { setText(t); const n = readNumber(t); if (n !== undefined) onAmount(n * per, true) }
  const all = allMeasures(x, amount)
  return (
    <div>
      <div className="mt-1 flex flex-wrap gap-2">
        <input type="text" inputMode={m === 'g' || m === 'ml' ? 'decimal' : 'text'} aria-label={`How much ${x.name.toLowerCase()}`} aria-invalid={wrong || over} className={`${inputCls} w-auto! min-w-[5rem] flex-1 tabular-nums`}
          value={text ?? showNumber(amount / per, m)} onFocus={(e) => e.target.select()} onChange={(e) => type(e.target.value)} onBlur={() => setText(undefined)} maxLength={9} enterKeyHint="done" autoComplete="off" />
        <select aria-label={`Measure for ${x.name.toLowerCase()}`} className={`${inputCls} w-auto! min-w-[7rem] flex-1`} value={m} onChange={(e) => { setText(undefined); onMeasure(e.target.value as Measure) }}>
          {list.map((y) => <option key={y} value={y}>{measureName(y)}</option>)}
        </select>
      </div>
      {wrong && <p role="status" className="mt-1 text-sm text-danger">Type a number, for example 1.5 or 1/2.</p>}
      {over && <p role="status" className="mt-1 text-sm text-danger">The most here is {showNumber(most / per, m)} {measureName(m)}.</p>}
      {x.unit === 'piece' && <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={`Part of one ${x.name.toLowerCase()}`}>{PARTS.map(([n, t]) => <Chip key={t} on={Math.abs(amount - n) < 0.01} onClick={() => { setText(undefined); onAmount(n, true) }} className="px-3!">{t}</Chip>)}</div>}
      {(m === 'serving' || m === 'scoop') && <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={`How many ${m}s of ${x.name.toLowerCase()}`}>{SERVED.filter(([n]) => n * per <= most + 1e-6).map(([n, t]) => <Chip key={t} on={Math.abs(amount / per - n) < 0.01} onClick={() => { setText(undefined); onAmount(n * per, true) }} className="px-3!">{t}</Chip>)}</div>}
      <input type="range" min={0} max={Math.max(max, amount)} step={x.step} value={amount} aria-label={x.name} aria-valuetext={all[0] ?? '0'} className="mt-1 h-11 w-full accent-[var(--color-accent)]" onChange={(e) => { setText(undefined); onAmount(Number(e.target.value), false) }} />
      {x.product && <p className="text-xs font-semibold text-accent">Numbers from your own: {x.product}</p>}
      {all.length > 1 && <p className="text-xs text-muted">{x.each && (x.unit === 'scoop' || x.unit === 'piece') ? 'About ' : ''}{all.join(' · ')}</p>}
    </div>
  )
}
