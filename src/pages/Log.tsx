import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import FoodSheet, { NumbersForm } from '../components/FoodSheet'
import { FoodRow, useAdded } from '../components/food'
import Icon from '../components/Icon'
import { Button, Card, Field, LinkButton, Screen, SectionTitle, inputCls } from '../components/ui'
import type { Food } from '../data/foods'
import { addEntry, dayOf, logFood, planFood, saveProduct, type FoodEntry } from '../lib/food'
import { drinksFor, entryFor, isLiquid, searchFoods, STAPLES, suits } from '../lib/foods'
import { ALCOHOL_FACT } from '../lib/fuel'
import { recipeFood } from '../lib/recipe'
import type { Profile } from '../lib/types'
import { useEat } from '../lib/useEat'
import { addDays, parseYmd, ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

export default function Log() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? (profile.age < 18 ? <Navigate to="/eat" replace /> : <Quick p={profile} />) : <Navigate to="/quiz" replace />
}

const DAY = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
function Quick({ p }: { p: Profile }) {
  const { food, setFood, units } = useStore()
  const { date, hide, trained } = useEat(p)
  const [params] = useSearchParams()
  const planDay = /^\d{4}-\d{2}-\d{2}$/.test(params.get('plan') ?? '') ? params.get('plan')! : undefined
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<Food>()
  const [form, setForm] = useState(false)
  const [quick, setQuick] = useState({ kcal: '', protein: '' })
  const [msg, setMsg] = useState<string>()
  const [all, setAll] = useState(false)
  const { added, bump, total } = useAdded()
  const mine = [...food.recipes.map(recipeFood), ...food.products]
  const grams = (f: Food) => food.usual[f.id] ?? f.grams
  const put = (f: Food, g = grams(f)) => {
    const e = entryFor(f, g)
    setFood((s) => (planDay ? planFood(s, [planDay], e, [{ name: f.name, amount: g, unit: isLiquid(f) ? 'ml' : 'g' }]) : logFood(s, date, e)))
    bump(f.id)
    setMsg(`${f.name} ${planDay ? 'planned' : 'added'}.${f.cat === 'alcohol' && trained ? ` ${ALCOHOL_FACT}` : ''}`)
  }
  const found = q.trim() ? searchFoods(q, p, mine) : []
  const drinks = drinksFor(p), staples = STAPLES.filter((f) => suits(f, p) && !f.milky)
  // what they log most comes first
  const often = [...staples].sort((a, b) => Number(!!food.usual[b.id]) - Number(!!food.usual[a.id]))
  const y = dayOf(food, ymd(addDays(parseYmd(date), -1))).log
  const again = (l: FoodEntry[]) => { setFood((s) => l.reduce((x, { id: _, at: __, ...e }) => (planDay ? planFood(x, [planDay], e) : addEntry(x, date, e)), s)); setMsg(`${l.length === 1 ? l[0].name : `${l.length} things`} ${planDay ? 'planned' : 'added'}.`) }
  const kcal = Number(quick.kcal), protein = Number(quick.protein || 0), okQuick = kcal > 0 && kcal <= 10000 && protein >= 0 && protein <= 1000
  const row = (f: Food) => <FoodRow key={f.id} food={f} grams={grams(f)} units={units} goal={p.goal} hide={hide} added={added[f.id]} onOpen={() => setOpen(f)} onAdd={() => put(f)} />
  return (
    <Screen title={planDay ? 'Plan ahead' : 'Quick log'} subtitle={planDay ? DAY.format(parseYmd(planDay)) : 'Optional. Ticking meals is enough.'} action={<LinkButton to={planDay ? '/ahead' : '/eat'} size="sm" variant={total ? 'primary' : 'secondary'} icon={total ? 'check' : 'back'}>{total ? 'Done' : planDay ? 'Plan' : 'Eat'}</LinkButton>}>
      <div className="flex gap-2">
        <input type="search" aria-label="Search foods" placeholder="Search foods" value={q} onChange={(e) => setQ(e.target.value)} className={inputCls} autoComplete="off" />
        {!planDay && <Button variant="secondary" onClick={() => nav('/scan')}>Scan</Button>}
      </div>
      <p role="status" className="text-sm font-semibold empty:hidden">{msg}</p>
      {q.trim() ? (
        <Card className="py-2!">
          {found.length ? <ul className="divide-y divide-line">{found.map(row)}</ul> : <p className="py-3 text-sm text-muted">Nothing called that. Try a simpler word, or type the numbers in yourself.</p>}
          <Button variant="ghost" block size="sm" onClick={() => setForm(true)}>Type in a new food</Button>
        </Card>
      ) : (
        <>
          <div>
            <SectionTitle>Drink</SectionTitle>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2">
              {drinks.slice(0, all ? 40 : 6).map((f) => <button key={f.id} onClick={() => put(f)} className="flex min-h-14 items-center gap-2 rounded-2xl border border-line bg-surface px-3 py-2 text-left active:scale-[.98]"><span className="min-w-0 flex-1"><span className="block break-words text-sm font-semibold leading-tight">{f.name}</span><span className="block text-xs text-muted">{f.portion}{!hide && `, ${Math.round((f.per.kcal * grams(f)) / 100)} kcal`}</span></span>{added[f.id] ? <Icon name="check" size={18} className="text-accent" /> : <Icon name="plus" size={18} className="text-muted" />}</button>)}
            </div>
            <Button variant="ghost" block size="sm" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Fewer drinks' : 'More drinks'}</Button>
          </div>
          {!hide && !planDay && (
            <div>
              <SectionTitle>Quick calories</SectionTitle>
              <Card>
                <form className="grid grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); if (!okQuick) return; setFood((s) => addEntry(s, date, { name: 'Quick calories', kind: 'quick', kcal: Math.round(kcal), protein: Math.round(protein) })); setMsg(`${Math.round(kcal)} kcal added.`); setQuick({ kcal: '', protein: '' }); bump('quick') }}>
                  <Field label="Calories"><input className={inputCls} inputMode="numeric" value={quick.kcal} onChange={(e) => setQuick({ ...quick, kcal: e.target.value })} /></Field>
                  <Field label="Protein (optional)"><input className={inputCls} inputMode="numeric" value={quick.protein} onChange={(e) => setQuick({ ...quick, protein: e.target.value })} /></Field>
                  <Button type="submit" variant="secondary" className="col-span-2" disabled={!okQuick}>Add calories</Button>
                </form>
              </Card>
            </div>
          )}
          {y.length > 0 && (
            <div>
              <SectionTitle action={y.length > 1 ? <button className="min-h-11 px-2 text-sm font-semibold text-accent" onClick={() => again(y)}>Add all {y.length}</button> : undefined}>Yesterday again</SectionTitle>
              <Card className="py-2!"><ul className="divide-y divide-line">{y.map((x) => <li key={x.id} className="flex items-center gap-2 py-1.5"><p className="min-w-0 flex-1"><span className="block font-semibold">{x.name}</span>{!hide && <span className="block text-sm text-muted">{x.kcal.toLocaleString()} kcal, {x.protein} g protein</span>}</p><button aria-label={`Add ${x.name} again`} className="flex size-11 items-center justify-center rounded-full border border-line bg-surface2" onClick={() => again([x])}><Icon name="plus" size={20} /></button></li>)}</ul></Card>
            </div>
          )}
          <div>
            <SectionTitle action={<LinkButton to="/recipes" size="sm" variant="ghost">My recipes</LinkButton>}>My foods</SectionTitle>
            <Card className="py-2!">
              {mine.length ? <ul className="divide-y divide-line">{mine.slice(0, 12).map(row)}</ul> : <p className="py-3 text-sm text-muted">Foods you scan, type in or save as a recipe show up here.</p>}
              <Button variant="ghost" block size="sm" onClick={() => setForm(true)}>Type in a new food</Button>
            </Card>
          </div>
          <div>
            <SectionTitle>Staples: no weighing needed</SectionTitle>
            <Card className="py-2!"><ul className="divide-y divide-line">{often.map(row)}</ul></Card>
          </div>
        </>
      )}
      {open && <FoodSheet food={open} p={p} date={date} planDay={planDay} hide={hide} onClose={() => setOpen(undefined)} onAdded={(f) => { bump(f.id); setMsg(`${f.name} ${planDay ? 'planned' : 'added'}.`) }} />}
      {form && <NumbersForm title="Type in a food" onClose={() => setForm(false)} onSave={(f) => { setFood((s) => saveProduct(s, f)); setForm(false); setOpen(f) }} />}
    </Screen>
  )
}
