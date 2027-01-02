import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import BodyInput from '../components/BodyInput'
import MeasureHow from '../components/MeasureHow'
import Spans, { Line } from '../components/Spans'
import { STEP } from '../lib/simple'
import { lastSeries } from '../lib/spans'
import TrendChart from '../components/TrendChart'
import { Sheet } from '../components/food'
import { Button, Card, Chip, LinkButton, Screen, SectionTitle, Why } from '../components/ui'
import { PARTS, type PartId } from '../lib/daycheck'
import { addPhoto, deletePhoto, listPhotos, shrinkPhoto, type Photo } from '../lib/photos'
import { toast } from '../lib/toast'
import { shortDate } from '../lib/timeset'
import type { Units } from '../lib/types'
import { heightUnit, showHeight } from '../lib/units'
import { parseYmd, ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

/** Measurements and progress photos. */
export default function Body() {
  const { profile: p, units, measures, setMeasure } = useStore()
  if (!isComplete(p)) return <Navigate to="/quiz" replace />
  return (
    <Screen title="Body" subtitle="Measurements and photos, once a month is plenty." action={<LinkButton to="/progress?part=body" size="sm" icon="back">Progress</LinkButton>}>
      <Measure units={units} measures={measures} onSave={setMeasure} />
      {/* photos of anyone under 18 are not something this app should ask for */}
      {p.age >= 18 && <Photos />}
    </Screen>
  )
}

function Measure({ units, measures, onSave }: { units: Units; measures: Partial<Record<PartId, Record<string, number>>>; onSave: (id: PartId, date: string, cm: number) => void }) {
  const nav = useNavigate(), [id, setId] = useState<PartId>(() => (PARTS.find((x) => measures[x.id]?.[ymd(new Date())] === undefined) ?? PARTS[0]).id), [moved, setMoved] = useState(false)
  const part = PARTS.find((x) => x.id === id)!, all = measures[id] ?? {}, days = Object.keys(all).sort(), today = ymd(new Date())
  const last = days.filter((d) => d < today).pop(), first = days[0], newest = days[days.length - 1]
  const diff = first && newest !== first ? all[newest] - all[first] : undefined
  const left = PARTS.filter((x) => measures[x.id]?.[today] === undefined)
  // after Save the next part is ready, and after the last one we are done here
  const save = (cm: number) => {
    onSave(id, today, cm)
    if (all[today] !== undefined) return // they fixed a number
    const k = PARTS.findIndex((x) => x.id === id), next = [...PARTS.slice(k + 1), ...PARTS.slice(0, k)].find((x) => measures[x.id]?.[today] === undefined)
    if (next) { setId(next.id); setMoved(true) } else { toast('All your measurements are saved'); nav('/progress') }
  }
  const show = (cm: number) => `${showHeight(cm, units)} ${heightUnit(units)}`
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Measurements</h2>{left.length > 0 && left.length < PARTS.length && <Button size="sm" variant="secondary" onClick={() => nav('/progress')}>I'm done</Button>}</div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Body part">{PARTS.map((x) => <Chip key={x.id} on={x.id === id} onClick={() => { setId(x.id); setMoved(false) }}>{x.label}{measures[x.id]?.[today] !== undefined && <><span aria-hidden> ✓</span><span className="sr-only">, saved today</span></>}</Chip>)}</div>
      <label htmlFor="measure" className="mt-4 block font-semibold">{part.label} today</label>
      <p className="mb-2 mt-1 text-sm text-muted">{part.how}{last ? ` Last time: ${show(all[last])} on ${shortDate(last)}.` : ''}</p>
      <MeasureHow key={id} spot={id} />
      <BodyInput key={`${id}${units}`} id="measure" name={part.label} focus={moved} kind="part" units={units} value={all[today]} hint={last ? all[last] : undefined} onSave={save} />
      {STEP.spans && days.length > 1 && <div className="mt-4"><Spans key={id} series={lastSeries(all)} today={today} name={part.label} unit={heightUnit(units)} round={(g) => showHeight(g, units)}>{(x) => <Line days={days} val={(d) => showHeight(all[d], units)} period={x} today={today} unit={heightUnit(units)} name={part.label} />}</Spans></div>}
      {!STEP.spans && diff !== undefined && <p className="mt-1 text-sm font-semibold">{Math.abs(diff) < 0.3 ? 'About the same' : `${diff > 0 ? 'Up' : 'Down'} ${show(Math.abs(diff))}`} since {shortDate(first)}.</p>}
      {!STEP.spans && days.length > 1 && <TrendChart points={days.map((d) => ({ t: parseYmd(d).getTime(), date: d, line: showHeight(all[d], units) }))} unit={heightUnit(units)} lineName={part.label} height={160} label={`${part.label} over time`} />}
      <Why>Muscle can grow while the scale stays the same. Measure on the same day of the month, before a workout, with the tape snug but not tight.</Why>
    </Card>
  )
}

function Photos() {
  const [list, setList] = useState<Photo[]>()
  const [open, setOpen] = useState<Photo>()
  const [msg, setMsg] = useState<string>()
  const [compare, setCompare] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const load = useCallback(() => listPhotos().then(setList, () => { setList([]); setMsg('This browser cannot keep photos. Private browsing often blocks it.') }), [])
  useEffect(() => { void load() }, [load])
  const add = async (f?: File) => {
    if (!f) return
    setMsg(undefined)
    let small: Blob
    try { small = await shrinkPhoto(f) } catch { return setMsg('We could not read that picture. Try another one.') }
    try { await addPhoto(ymd(new Date()), small); await load() } catch { setMsg('There was no room to save it. Free up some space on your phone and try again.') }
  }
  const first = list?.[list.length - 1], last = list?.[0]
  return (
    <div>
      <SectionTitle>Progress photos</SectionTitle>
      <Card>
        <p className="text-sm text-muted">Same spot, same light, once a month. Photos stay on this phone. They are not in your backup file.</p>
        <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" icon="plus" onClick={() => input.current?.click()}>Add a photo</Button>
          {list && list.length > 1 && <Button size="sm" variant="secondary" onClick={() => setCompare(true)}>First and newest</Button>}</div>
        <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Choose a photo" onChange={(e) => { void add(e.target.files?.[0]); e.target.value = '' }} />
        {msg && <p role="status" className="mt-2 text-sm">{msg}</p>}
        {list && list.length > 0 && <ul className="mt-4 grid grid-cols-3 gap-2">{list.map((x) => <li key={x.id}><button onClick={() => setOpen(x)} aria-label={`Photo from ${shortDate(x.date)}`} className="block w-full text-left"><Pic photo={x} className="aspect-[3/4] w-full rounded-xl object-cover" /><span className="block py-1 text-center text-xs text-muted">{shortDate(x.date)}</span></button></li>)}</ul>}
      </Card>
      {compare && first && last && (
        <Sheet title="First and newest" onClose={() => setCompare(false)}><div className="grid grid-cols-2 gap-2">{[first, last].map((x) => <figure key={x.id}><Pic photo={x} className="w-full rounded-xl" /><figcaption className="py-1 text-center text-sm text-muted">{shortDate(x.date)}</figcaption></figure>)}</div></Sheet>
      )}
      {open && <One photo={open} onClose={() => setOpen(undefined)} onDelete={async () => { await deletePhoto(open.id); setOpen(undefined); await load() }} />}
    </div>
  )
}
function One({ photo, onClose, onDelete }: { photo: Photo; onClose: () => void; onDelete: () => Promise<void> }) {
  const [sure, setSure] = useState(false)
  const save = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(photo.blob); a.download = `progress-${photo.date}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) }
  return (
    <Sheet title={shortDate(photo.date)} onClose={onClose}>
      <Pic photo={photo} className="w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-2"><Button variant="secondary" icon="download" onClick={save}>Save a copy</Button>
        {sure ? <Button variant="danger" onClick={() => void onDelete()}>Yes, delete</Button> : <Button variant="secondary" onClick={() => setSure(true)}>Delete</Button>}</div>
    </Sheet>
  )
}
function Pic({ photo, className }: { photo: Photo; className: string }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => { const u = URL.createObjectURL(photo.blob); setUrl(u); return () => URL.revokeObjectURL(u) }, [photo])
  return url ? <img src={url} alt="" className={className} /> : <span className={`block bg-surface2 ${className}`} />
}
