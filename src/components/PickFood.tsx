import { useState } from 'react'
import type { Food } from '../data/foods'
import { saveProduct } from '../lib/food'
import { searchFoods } from '../lib/foods'
import { menuFood } from '../lib/mealtext'
import type { Profile } from '../lib/types'
import { useStore } from '../store'
import FindProduct from './FindProduct'
import { NumbersForm } from './FoodSheet'
import { ScanSheet } from './ScanFood'
import { kcalLine, Sheet } from './food'
import { recipeFood } from '../lib/recipe'
import { Button, Card, Field, SectionTitle, inputCls } from './ui'

/** Which food was it? Our list first, then a brand on Open Food Facts, then the numbers from a menu. */
export default function PickFood({ first, p, hide, onPick, onClose }: { first: string; p: Profile; hide?: boolean; onPick: (f: Food) => void; onClose: () => void }) {
  const { food, setFood } = useStore()
  const [q, setQ] = useState(first), [form, setForm] = useState(false), [scan, setScan] = useState(false)
  const [name, setName] = useState(first), [kcal, setKcal] = useState(''), [protein, setProtein] = useState('')
  const k = Number(kcal), pr = Number(protein || 0), ok = !!name.trim() && k > 0 && k <= 10000 && pr <= 1000 && pr * 4 <= k + 40
  const list = searchFoods(q, p, [...food.recipes.map(recipeFood), ...food.products], 8)
  const keep = (f: Food) => { setFood((s) => saveProduct(s, f)); onPick(f) }
  if (form) return <NumbersForm title="Type the label" onClose={() => setForm(false)} onSave={keep} />
  if (scan) return <ScanSheet hide={hide} onClose={() => setScan(false)} onFood={onPick} />
  return (
    <Sheet title={first ? `Find "${first}"` : 'Add a food'} onClose={onClose}>
      <Button block icon="barcode" onClick={() => setScan(true)}>Scan a package</Button>
      <Card>
        <Field label="Search our foods" hint="Works with no internet."><input type="search" autoComplete="off" className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <ul className="mt-2 divide-y divide-line">{list.map((f) => <li key={f.id}><button className="min-h-14 w-full py-2 text-left" onClick={() => onPick(f)}><span className="block break-words font-semibold">{f.name}</span><span className="block text-sm text-muted">{f.portion}{!hide && `, ${kcalLine(f, f.grams)}`}</span></button></li>)}</ul>
        {q.trim() && !list.length && <p className="mt-2 text-sm text-muted">Not in our list. Try a simpler word, or look it up below.</p>}
      </Card>
      <div>
        <SectionTitle>From a restaurant or a menu</SectionTitle>
        <Card><form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (ok) onPick(menuFood(name.trim(), k, pr)) }}>
          <Field label="What is it called?"><input className={inputCls} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Calories"><input className={inputCls} inputMode="numeric" value={kcal} onChange={(e) => setKcal(e.target.value.replace(/\D/g, ''))} /></Field><Field label="Protein in g"><input className={inputCls} inputMode="numeric" value={protein} onChange={(e) => setProtein(e.target.value.replace(/\D/g, ''))} /></Field></div>
          <p className="text-sm text-muted">Many menus and restaurant websites list them. Protein can stay empty, then it is not counted.</p>
          <Button type="submit" block variant="secondary" disabled={!ok}>Use these numbers</Button>
        </form></Card>
      </div>
      <div>
        <SectionTitle>A brand or a package</SectionTitle>
        <Card><p className="mb-3 text-sm text-muted">Search millions of products at Open Food Facts.</p><FindProduct first="" hide={hide} onPick={keep} onType={() => setForm(true)} /></Card>
      </div>
    </Sheet>
  )
}
