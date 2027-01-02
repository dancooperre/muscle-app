import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Food, FoodCat, Nutri } from '../data/foods'
import { addShopping, logFood, planFood, saveProduct } from '../lib/food'
import { foodScore } from '../lib/foodScore'
import type { Label } from '../lib/labelread'
import { betterPicks, entryFor, isLiquid } from '../lib/foods'
import type { Profile } from '../lib/types'
import { addDays, parseYmd, ymd } from '../lib/week'
import { useStore } from '../store'
import { FoodAllergy } from './Allergy'
import { ScoreBadge, scoreWhy, Sheet } from './food'
import FoodGuide from './FoodGuide'
import HowMuch from './HowMuch'
import PhotoRead from './PhotoRead'
import UseInShakes from './UseInShakes'
import { Button, Card, Chip, Field, inputCls } from './ui'

const DAY = new Intl.DateTimeFormat('en-US', { weekday: 'long' })
const NUM: [keyof Nutri, string, string][] = [['kcal', 'Calories', 'kcal'], ['protein', 'Protein', 'g'], ['carbs', 'Carbs', 'g'], ['sugar', 'Sugar', 'g'], ['fiber', 'Fiber', 'g'], ['fat', 'Fat', 'g'], ['sat', 'Saturated fat', 'g'], ['sodium', 'Sodium', 'mg']]

/** Everything about one food: portion, score, and what to do with it. */
export default function FoodSheet({ food: first, p, date, planDay, hide, onClose, onAdded }: { food: Food; p: Profile; date: string; planDay?: string; hide?: boolean; onClose: () => void; onAdded?: (f: Food) => void }) {
  const { food: state, setFood } = useStore()
  const nav = useNavigate()
  const [id, setId] = useState(first.id)
  const [other, setOther] = useState<Food>()
  const f = other ?? state.products.find((x) => x.id === id) ?? first
  const [grams, setGrams] = useState(state.usual[f.id] ?? f.grams)
  const [fixing, setFixing] = useState(false)
  const [msg, setMsg] = useState<string>()
  const [planning, setPlanning] = useState(false)
  const s = foodScore(f, p.goal), picks = betterPicks(f, p)
  const inCompare = state.compare.includes(f.id)
  const say = (t: string) => setMsg(t)
  const show = (x: Food) => { setOther(x); setId(x.id); setGrams(state.usual[x.id] ?? x.grams); setMsg(undefined); setPlanning(false) }
  const shop = { name: f.name, amount: grams, unit: isLiquid(f) ? 'ml' as const : 'g' as const }
  const add = () => {
    setFood((x) => (planDay ? planFood(x, [planDay], entryFor(f, grams), [shop]) : logFood(x, date, entryFor(f, grams))))
    onAdded?.(f); onClose()
  }
  const days = Array.from({ length: 7 }, (_, k) => ymd(addDays(parseYmd(date), k + 1)))
  const plan = (ds: string[], t: string) => { setFood((x) => planFood(x, ds, entryFor(f, grams), [shop])); setPlanning(false); say(`On your plan for ${t}, and on the shopping list.`) }
  if (fixing) return <NumbersForm title="Fix the numbers" start={f} onClose={() => setFixing(false)} onSave={(x) => { setFood((y) => saveProduct(y, x)); setOther(undefined); setId(x.id); setFixing(false); say('Saved. Your numbers are used from now on.') }} />
  return (
    <Sheet title={f.name} onClose={onClose}>
      <FoodAllergy food={f} scanned />
      <Card tone="hero">
        <div className="flex items-start gap-3"><div className="min-w-0 flex-1"><h2 className="text-xs font-semibold uppercase tracking-widest text-muted">Food score</h2><p className="mt-1 text-sm">{scoreWhy(f, p.goal)}</p></div>{s && <ScoreBadge food={f} goal={p.goal} hide={hide} />}</div>
      </Card>
      <FoodGuide food={f} />
      {f.about && <p className="text-sm text-muted">The numbers are an estimate, worked out from what usually goes in it. Yours can be different, so check the label.</p>}
      <Card>
        <HowMuch key={f.id} food={f} grams={grams} onGrams={setGrams} label={planDay ? 'How much will you have?' : undefined} />
        {!hide && (
          <dl className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-x-6 gap-y-1.5 text-sm">
            {NUM.map(([k, label, u]) => <div key={k} className="flex justify-between gap-2"><dt className="text-muted">{label}</dt><dd className="whitespace-nowrap font-semibold tabular-nums">{f.per[k] === undefined ? 'not known' : `${(Math.round((f.per[k]! * grams) / (k === 'kcal' || k === 'sodium' ? 100 : 10)) / (k === 'kcal' || k === 'sodium' ? 1 : 10)).toLocaleString()} ${u}`}</dd></div>)}
          </dl>
        )}
        <Button block className="mt-4" onClick={add}>{planDay ? `Plan it for ${DAY.format(parseYmd(planDay))}` : 'Add to today'}</Button>
      </Card>
      {f.code && (
        <Card>
          <p className="text-sm"><span className="font-semibold">Check the label.</span> {f.off && !f.fixed ? 'These numbers were typed in by volunteers and can be wrong.' : 'These are your own numbers, from the label.'}</p>
          <Button variant="secondary" size="sm" className="mt-3" icon="edit" onClick={() => setFixing(true)}>Fix the numbers</Button>
          {f.off && <OffCredit code={f.code} />}
        </Card>
      )}
      {!planDay && state.products.some((x) => x.id === f.id) && <UseInShakes key={f.id} food={f} p={p} hide={hide} />}
      {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" size="sm" onClick={() => { setFood((x) => addShopping(x, [shop])); say('On your shopping list.') }}>Shopping list</Button>
        {!planDay && <Button variant="secondary" size="sm" aria-expanded={planning} onClick={() => setPlanning(!planning)}>Plan ahead</Button>}
        <Button variant="secondary" size="sm" disabled={!inCompare && state.compare.length >= 3} onClick={() => { setFood((x) => ({ ...x, compare: inCompare ? x.compare.filter((c) => c !== f.id) : [...x.compare, f.id] })); say(inCompare ? 'Taken out of the comparison.' : state.compare.length ? 'Ready to compare.' : 'Added. Pick one or two more to compare.') }}>{inCompare ? 'Stop comparing' : 'Compare'}</Button>
        {state.compare.length > 0 && <Button variant="secondary" size="sm" onClick={() => nav('/compare')}>See comparison ({state.compare.length})</Button>}
      </div>
      {planning && <Card><p className="mb-2 font-semibold">Which day?</p><div className="flex flex-wrap gap-2">{days.map((d, k) => <Chip key={d} on={false} onClick={() => plan([d], k ? DAY.format(parseYmd(d)) : 'tomorrow')}>{k ? DAY.format(parseYmd(d)) : 'Tomorrow'}</Chip>)}<Chip on={false} onClick={() => plan(days, 'the next 7 days')}>All 7 days</Chip></div></Card>}
      {picks.length > 0 && (
        <Card>
          <h2 className="font-bold">Better picks</h2>
          <p className="mt-1 text-sm text-muted">Similar foods that score higher for your goal. We don't know what your store has, and nobody pays to be here.</p>
          <ul className="mt-2 divide-y divide-line">{picks.map((x) => <li key={x.id}><button className="flex min-h-14 w-full items-center justify-between gap-2 py-2 text-left" onClick={() => { show(x); document.querySelector('[role=dialog]')?.scrollTo({ top: 0 }) }}><span className="min-w-0"><span className="block font-semibold">{x.name}</span><span className="block text-sm text-muted">{scoreWhy(x, p.goal)}</span></span><ScoreBadge food={x} goal={p.goal} hide={hide} /></button></li>)}</ul>
        </Card>
      )}
    </Sheet>
  )
}

export function OffCredit({ code }: { code?: string }) {
  return <p className="mt-3 text-xs text-muted">Product data from <a className="underline" target="_blank" rel="noreferrer" href={code ? `https://world.openfoodfacts.org/product/${code}` : 'https://world.openfoodfacts.org'}>Open Food Facts</a>, under the <a className="underline" target="_blank" rel="noreferrer" href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License</a>.</p>
}

const CHOICES: { v: FoodCat; label: string }[] = [{ v: 'meal', label: 'Meal' }, { v: 'dairy', label: 'Dairy' }, { v: 'grain', label: 'Bread or cereal' }, { v: 'protein', label: 'Meat or eggs' }, { v: 'fish', label: 'Fish' }, { v: 'fruit', label: 'Fruit' }, { v: 'veg', label: 'Vegetable' }, { v: 'beans', label: 'Beans' }, { v: 'nuts', label: 'Nuts' }, { v: 'snack', label: 'Snack' }, { v: 'sweet', label: 'Sweet' }, { v: 'sauce', label: 'Sauce' }, { v: 'drink', label: 'Drink' }]
const read = (s: string) => { const n = Number(s.trim().replace(',', '.')); return s.trim() && Number.isFinite(n) && n >= 0 ? n : undefined }
/** Type the numbers from a label, for one serving, the way labels print them. */
export function NumbersForm({ title, start, cat: usual = 'meal', code, intro, numbers, onSave, onClose }: { title: string; start?: Food; /** the kind that is picked first */ cat?: FoodCat; /** read from a photo, for one serving */ numbers?: Partial<Nutri>; code?: string; /** shown instead of the usual line on top */ intro?: string; onSave: (f: Food) => void; onClose: () => void }) {
  const g = start?.grams ?? 0
  const [name, setName] = useState(start?.name ?? '')
  const [size, setSize] = useState(g ? String(Math.round(g)) : '')
  const [cat, setCat] = useState<FoodCat>(start?.cat ?? usual)
  const [v, setV] = useState<Partial<Record<keyof Nutri, string>>>(() => (numbers ? Object.fromEntries(Object.entries(numbers).map(([k, x]) => [k, String(Math.round(x * 10) / 10)])) : start ? Object.fromEntries(NUM.filter(([k]) => start.per[k] !== undefined).map(([k]) => [k, String(Math.round((start.per[k]! * g) / 10) / 10)])) : {}))
  const [photo, setPhoto] = useState<Label>()
  const grams = read(size), kcal = read(v.kcal ?? ''), protein = read(v.protein ?? '')
  const wrong = !name.trim() ? 'Give it a name.' : !grams || grams > 5000 ? 'Type the serving size.' : kcal === undefined || protein === undefined ? 'Calories and protein are needed.' : (kcal / grams) * 100 > 950 || (protein / grams) * 100 > 100 ? 'Those numbers are too high for that serving size. Check the label.' : undefined
  const save = () => {
    if (wrong || !grams) return
    const per = Object.fromEntries(NUM.map(([k]) => [k, read(v[k] ?? '')]).filter(([, x]) => x !== undefined).map(([k, x]) => [k, ((x as number) / grams) * 100])) as unknown as Nutri
    const { staple: _, ...keep } = start ?? { id: '', name: '', cat, portion: '', grams: 0, per }
    onSave({ ...keep, id: code ? `b${code}` : start?.id ?? `m${Date.now().toString(36)}`, ...(code ? { code } : {}), name: name.trim(), cat, grams, portion: photo && photo.grams === grams ? (photo.per === '100' ? '100 g' : photo.words ?? '1 serving') : start?.grams === grams ? start.portion : '1 serving', ...(photo?.has.length ? { has: photo.has } : {}), per: { ...per, carbs: per.carbs ?? 0, fat: per.fat ?? 0 }, ...(['fruit', 'veg', 'beans', 'nuts'].includes(cat) ? { whole: true } : {}), ...(start ? { fixed: true } : {}) })
  }
  const fill = (l: Label) => { setPhoto(l); if (l.grams) setSize(String(Math.round(l.grams))); setV((o) => ({ ...o, ...Object.fromEntries(Object.entries(l.n).map(([k, x]) => [k, String(Math.round(x * 10) / 10)])) })) }
  return (
    <Sheet title={title} onClose={onClose}>
      <Card>
        <h2 className="mb-3 font-bold">{numbers || photo ? 'Not right? Take it again' : 'No need to type'}</h2>
        <PhotoRead facts onResult={(r) => { if (r.kind === 'label') fill(r.label) }} />
      </Card>
      {photo && <p role="status" className="text-sm font-semibold">{photo.odd ? 'Some of these do not add up. Compare every number with the label.' : 'Filled in from your picture. Compare the numbers with the label.'}</p>}
      <p className="text-sm text-muted">{!numbers && 'Copy one serving from the label. '}Leave a line empty if the label doesn't say. {code && `Barcode ${code}.`}</p>
      {intro && !photo && <p role="status" className="text-sm font-semibold">{intro}</p>}
      <Card className="space-y-4">
        <Field label="Name"><input className={inputCls} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Serving size (g or ml)"><input className={inputCls} inputMode="decimal" value={size} onChange={(e) => setSize(e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">{NUM.map(([k, label, u]) => <Field key={k} label={`${label} (${u})`}><input className={inputCls} inputMode="decimal" value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></Field>)}</div>
        <Field label="What kind of food is it?"><select className={inputCls} value={cat} onChange={(e) => setCat(e.target.value as FoodCat)}>{CHOICES.map((c) => <option key={c.v} value={c.v}>{c.label}</option>)}</select></Field>
      </Card>
      {wrong && <p className="text-sm text-muted">{wrong}</p>}
      <Button block disabled={!!wrong} onClick={save}>Save</Button>
    </Sheet>
  )
}
