import { clock, minsOf } from '../lib/dayline'
import type { DayCheck } from '../lib/daycheck'
import { isTime } from '../lib/freetime'
import { hoursBetween, lastTimes, withTimes } from '../lib/sleep'
import { useStore } from '../store'
import { Button, Field, inputCls } from './ui'

/** When they really went to bed and got up. The hours follow from it. */
export default function NightTimes({ date, c, onChange }: { date: string; c?: DayCheck; onChange: (c: DayCheck) => void }) {
  const last = lastTimes(useStore((s) => s.checks), date)
  const set = (t: { bed?: string; up?: string }) => onChange(withTimes(c, t))
  return (
    <div className="mt-2">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-3">
        <Field label="Went to bed"><input type="time" className={inputCls} value={c?.bed ?? ''} onChange={(e) => { if (isTime(e.target.value)) set({ bed: e.target.value }) }} /></Field>
        <Field label="Got up"><input type="time" className={inputCls} value={c?.up ?? ''} onChange={(e) => { if (isTime(e.target.value)) set({ up: e.target.value }) }} /></Field>
      </div>
      {!c?.bed && !c?.up && last && <Button size="sm" variant="secondary" className="mt-2" onClick={() => set(last)}>Same as last time: {clock(minsOf(last.bed))} to {clock(minsOf(last.up))}</Button>}
      {c?.bed && c.up && hoursBetween(c.bed, c.up) === undefined && <p role="alert" className="mt-2 text-sm text-danger">That does not look right. Check AM and PM.</p>}
    </div>
  )
}
