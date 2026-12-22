import { useMemo, useState } from 'react'
import { getExercise } from '../data/exercises'
import Tip from './Tip'
import { Badge, Button, Card, Chip, Why, cx, inputCls } from './ui'
import { fmtWeight } from '../lib/units'
import { DAY_NAMES } from '../lib/plan'
import { parsePlanCsv, parsePlanSheets, parsePlanText, type ParsedItem, type ParsedPlan, type WeightSpec } from '../lib/planparse'
import { defaultLeft, finalizePlan, matchPlan, questionKey, questions, unanswered, type Answers, type CustomPlan, type Left, type MDay, type Picks } from '../lib/plandraft'
import type { Exercise } from '../data/exercises'
import type { Equipment, Units } from '../lib/types'

const MAX_FILE = 5 * 1024 * 1024

export function weightText(w: WeightSpec, units: Units): string {
  if (w.kind === 'fixed') return `${fmtWeight(w.kg, units)}${w.perHand ? ' in each hand' : ''}`
  if (w.kind === 'ask') return `blank: you will be asked your normal ${w.reps}-rep weight at the first set`
  if (w.kind === 'relative') return `${w.lo}${w.hi !== w.lo ? `–${w.hi}` : ''}% ${w.dir} than ${DAY_NAMES[w.refDay] ?? 'that day'}, worked out from your logged weight`
  return 'a suggested weight'
}
const repsText = (it: ParsedItem) => (it.repsMin === undefined ? '' : it.repsMin === it.repsMax ? `${it.repsMin}` : `${it.repsMin}–${it.repsMax}`)
const mins = (s: number) => (s >= 90 ? `${Math.round(s / 60)} min` : `${Math.round(s)} sec`)
function describeItem(it: ParsedItem, units: Units): string {
  const bits: string[] = []
  if (it.amrap) bits.push(`${it.sets ? `${it.sets} sets × ` : ''}as many clean reps as you can`)
  else if (it.rounds) bits.push(`${it.rounds} rounds${it.roundReps?.some((r) => r) ? `: ${it.roundReps.map((r) => r ?? '–').join(', ')} reps` : ''}`)
  else if (it.sets) bits.push(`${it.sets} sets${it.setSeconds ? ` × ${mins(it.setSeconds)}` : repsText(it) ? ` × ${repsText(it)} reps` : ''}`)
  else if (it.seconds) bits.push(mins(it.seconds))
  if (it.speed) bits.push(`speed ${it.speed}`)
  if (it.incline) bits.push(`incline ${it.incline}`)
  if (it.weight.kind !== 'none') bits.push(weightText(it.weight, units))
  return bits.join(' · ') || 'no sets or reps found, so 3 sets will be used'
}

interface Props { units: Units; equipment: Equipment[]; daysPerWeek: number; onSave: (plan: CustomPlan, own: Exercise[]) => void; onCancel: () => void }

/** Paste or upload a plan, read it on this phone, review it, and only then save. */
export default function PlanImport({ units, equipment, daysPerWeek, onSave, onCancel }: Props) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [parsed, setParsed] = useState<ParsedPlan | undefined>()
  const [days, setDays] = useState<MDay[]>([])
  const [answers, setAnswers] = useState<Answers>({})
  const [picks, setPicks] = useState<Picks>({})
  const [left, setLeft] = useState<Left>({})
  const toggle = (k: string) => setLeft((l) => ({ ...l, [k]: !l[k] }))

  const review = (p: ParsedPlan) => {
    if (!p.days.length) { setErr('We could not find any exercises. Check that each day has a heading (or its own tab) and one exercise per row.'); return }
    setErr(''); setParsed(p); const md = matchPlan(p, equipment); setDays(md); setLeft(defaultLeft(md)); setAnswers({}); setPicks({})
  }
  const readText = () => { try { review(parsePlanText(text, { units })) } catch { setErr('That text could not be read. Try pasting it again.') } }
  const readFile = async (f: File | undefined) => {
    if (!f) return
    setErr('')
    if (f.size > MAX_FILE) { setErr('That file is over 5 MB. A workout plan should be far smaller.'); return }
    const name = f.name.toLowerCase()
    setBusy(true)
    try {
      if (name.endsWith('.xlsx')) {
        // the spreadsheet reader is only downloaded now, when a file is chosen. The file never leaves this phone.
        const { default: readXlsx } = await import('read-excel-file/browser')
        const sheets = await readXlsx(f)
        review(parsePlanSheets(sheets.map((s) => ({ name: s.sheet, rows: s.data })), { units }))
      } else if (name.endsWith('.xls')) setErr('Old .xls files are not supported. Open it in a spreadsheet app and save it as .xlsx or .csv, or paste the text.')
      else if (name.endsWith('.csv') || name.endsWith('.tsv') || name.endsWith('.txt') || f.type.startsWith('text/')) review(name.endsWith('.csv') ? parsePlanCsv(await f.text(), { units }) : parsePlanText(await f.text(), { units }))
      else setErr('Choose an .xlsx or .csv file, or paste the text instead.')
    } catch { setErr('That file could not be read. It may be damaged or password protected. Try saving it again as .csv, or paste the text.') }
    finally { setBusy(false) }
  }

  const qs = useMemo(() => questions(days, left), [days, left])
  const open = unanswered(days, answers, left)
  const included = days.filter((_, di) => !left[`d${di}`]).length

  if (!parsed) {
    return (
      <div className="space-y-3">
        <Tip ids={['import']} />
        <Card>
          <h2 className="text-lg font-bold">I already have a plan</h2>
          <p className="mt-1 text-sm text-muted">Your plan is read on this phone and never uploaded. Nothing is saved until you approve it.</p>
          <label className="mt-3 block"><span className="text-sm font-medium text-muted">Paste it here</span>
            <textarea className={cx(inputCls, 'mt-1 min-h-40 py-3')} value={text} onChange={(e) => setText(e.target.value.slice(0, 300000))} placeholder={'Monday - Upper\nBench press 3 × 8–10 85 lbs/hand\nRow 3 × 10–12 Normal 10-rep wt\n\nTuesday\nTreadmill 25–30 min 3.5 mph 6% incline'} /></label>
          <Button block className="mt-3" disabled={!text.trim() || busy} onClick={readText}>Read my plan</Button>
          <p className="my-3 text-center text-sm text-muted">or</p>
          <label className="block">
            <span className="flex min-h-12 cursor-pointer items-center justify-center rounded-2xl border border-line bg-surface2 px-4 font-semibold">{busy ? 'Reading…' : 'Choose a spreadsheet (.xlsx or .csv)'}</span>
            <input type="file" className="sr-only" accept=".xlsx,.csv,.tsv,.txt,text/plain,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => { void readFile(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          {err && <p role="alert" className="mt-3 rounded-2xl border border-danger/60 bg-danger/10 p-3 text-sm">{err}</p>}
        </Card>
        <Why label="How is it read?">One tab or heading per day. "3 × 8–10" is 3 sets of 8 to 10 reps. "85 lbs/hand" is 85 lb in each hand. "Rd 1" to "Rd 4" columns become a rotation. "25–30 min" with speed and incline is a timed cardio block. You review everything before it is saved.</Why>
        <Button variant="ghost" block onClick={onCancel}>Back</Button>
      </div>
    )
  }

  const altsOf = (di: number, ri: number) => days[di].items[ri].item.names
  return (
    <div className="space-y-3">
      <Card tone="hero">
        <h2 className="text-lg font-bold">Is this your plan?</h2>
        <p className="mt-1 text-sm">{days.length} {days.length === 1 ? 'day' : 'days'} found. Check each one. Nothing is saved until you tap Save.</p>
        {qs.length > 0 && <p className="mt-1 text-sm font-semibold">{open.length ? `${open.length} of ${qs.length} close ${qs.length === 1 ? 'match needs' : 'matches need'} your answer.` : 'All questions answered.'}</p>}
      </Card>
      {[...parsed.warnings, ...days.flatMap((d) => d.warnings)].length > 0 && (
        <Card tone="flat"><p className="font-semibold">Notes</p><ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted">{[...parsed.warnings, ...days.flatMap((d) => d.warnings)].map((w, i) => <li key={i}>{w}</li>)}</ul></Card>
      )}
      {days.map((d, di) => left[`d${di}`] ? (
        <Card key={di} tone="flat">
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 text-sm"><span className="font-semibold">{d.skipped ? 'Skipped' : 'Left out'}: {d.name}.</span> <span className="text-muted">{d.skipped ? 'It has no exercise table.' : ''}</span></p>
            <Button size="sm" variant="secondary" onClick={() => toggle(`d${di}`)} aria-label={`Include ${d.name}`}>{d.skipped ? 'Tap to include' : 'Include'}</Button>
          </div>
        </Card>
      ) : (
        <Card key={di}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0"><h3 className="text-lg font-bold">{d.name}</h3>
              <p className="text-xs text-muted">{d.weekday !== undefined ? DAY_NAMES[d.weekday] : 'Day set from your training days'}</p></div>
            <Button size="sm" variant="ghost" onClick={() => toggle(`d${di}`)} aria-label={`Leave out ${d.name}`}>Leave this out</Button>
          </div>
          <ul className="mt-2 divide-y divide-line">
            {d.items.map((m, ri) => {
              const it = m.item
              if (left[`${di}.${ri}`]) return <li key={ri} className="flex items-center justify-between gap-2 py-2 text-sm text-muted"><span className="min-w-0 truncate">Left out: {it.names[0]}</span><Button size="sm" variant="ghost" onClick={() => toggle(`${di}.${ri}`)} aria-label={`Put back ${it.names[0]}`}>Put back</Button></li>
              const lead = Math.min(picks[`${di}.${ri}`] ?? 0, it.names.length - 1)
              return (
                <li key={ri} className="py-2">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{it.names[lead]}{it.part !== 'workout' && <span className="ml-2"><Badge>{it.part === 'warmup' ? 'Warm-up' : 'Cool-down'}</Badge></span>}</p>
                      <p className="text-sm text-muted">{describeItem(it, units)}</p>
                      {it.notes.length > 0 && <p className="text-xs text-muted">Note: {it.notes.join(' · ')}</p>}
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => toggle(`${di}.${ri}`)} aria-label={`Leave out ${it.names[lead]}`}>Leave this out</Button>
                  </div>
                  {m.matches.map((mt, ni) => {
                    if (ni !== lead && mt.kind !== 'close') return null
                    if (mt.kind === 'exact') return <p key={ni} className="mt-1 text-xs text-accent">Matched: {getExercise(mt.id).name}</p>
                    const key = questionKey(it.names[ni])
                    if (mt.kind === 'close') {
                      const a = answers[key]
                      const opts = [mt.id, ...mt.others].slice(0, 3)
                      return (
                        <div key={ni} role="group" aria-label={`Is "${it.names[ni]}" one of these?`} className="mt-2 rounded-2xl bg-surface2 p-3">
                          <p className="text-sm font-semibold">Is "{it.names[ni]}" the same as one of these?</p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {opts.map((id) => <Chip key={id} on={a === id} onClick={() => setAnswers({ ...answers, [key]: id })}>{getExercise(id).name}</Chip>)}
                            <Chip on={a === 'own'} onClick={() => setAnswers({ ...answers, [key]: 'own' })}>No, keep mine</Chip>
                          </div>
                        </div>
                      )
                    }
                    return it.part === 'workout' && (it.sets !== undefined || it.repsMin !== undefined || it.rounds) ? <p key={ni} className="mt-1 text-xs text-muted">Not in the library, so it is kept as your own exercise. You can log and time it.</p> : null
                  })}
                  {it.names.length > 1 && (
                    <div role="group" aria-label="Which one do you start with?" className="mt-2">
                      <p className="text-xs text-muted">"A or B": pick the one you do first. The other is a one-tap swap.</p>
                      <div className="mt-1 flex flex-wrap gap-2">{altsOf(di, ri).map((n, k) => <Chip key={k} on={lead === k} onClick={() => setPicks({ ...picks, [`${di}.${ri}`]: k })}>{n}</Chip>)}</div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </Card>
      ))}
      <div className="sticky bottom-[calc(var(--tab-h)+env(safe-area-inset-bottom))] z-20 -mx-4 space-y-2 border-t border-line bg-bg px-4 py-3">
        <Button block disabled={open.length > 0 || included === 0} onClick={() => { const f = finalizePlan(days, answers, picks, daysPerWeek, left); if (f.plan.days.length) onSave(f.plan, f.own) }}>Save this plan</Button>
        {open.length > 0 && <p className="text-center text-xs text-muted">Answer the {open.length} {open.length === 1 ? 'question' : 'questions'} above first.</p>}
        <Button variant="ghost" block onClick={() => { setParsed(undefined); setDays([]) }}>Start over</Button>
      </div>
    </div>
  )
}
