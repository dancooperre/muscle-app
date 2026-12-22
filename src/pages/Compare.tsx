import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { amountOf, ScoreBadge } from '../components/food'
import { Button, Card, LinkButton, Screen, Why, inputCls } from '../components/ui'
import type { Food } from '../data/foods'
import { foodScore } from '../lib/foodScore'
import { byId, proteinPerMoney } from '../lib/foods'
import { recipeFood } from '../lib/recipe'
import type { Profile } from '../lib/types'
import { isComplete, useStore } from '../store'

export default function Compare() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? (profile.age < 18 ? <Navigate to="/eat" replace /> : <Side p={profile} />) : <Navigate to="/quiz" replace />
}
const num = (s: string | undefined) => { const n = Number((s ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : 0 }
function Side({ p }: { p: Profile }) {
  const { food, setFood, units } = useStore()
  const hide = !!food.hideNumbers
  const items = food.compare.flatMap((id) => food.products.find((x) => x.id === id) ?? byId.get(id) ?? food.recipes.filter((r) => `r${r.id}` === id).map(recipeFood)[0] ?? [])
  const [price, setPrice] = useState<Record<string, string>>({})
  const [pack, setPack] = useState<Record<string, string>>({})
  const packOf = (f: Food) => num(pack[f.id]) || f.pack || 0
  const value = (f: Food) => proteinPerMoney(f, packOf(f), num(price[f.id]))
  const per = (f: Food, k: 'kcal' | 'protein' | 'sugar') => (f.per[k] === undefined ? 'not known' : `${Math.round((f.per[k]! * f.grams) / (k === 'kcal' ? 100 : 10)) / (k === 'kcal' ? 1 : 10)}${k === 'kcal' ? '' : ' g'}`)
  const top = Math.max(...items.map((f) => foodScore(f, p.goal)?.score ?? -1)), best = items.length > 1 && top >= 0 ? items.filter((f) => foodScore(f, p.goal)?.score === top) : []
  const rows: [string, (f: Food) => string][] = [['Portion', (f) => amountOf(f, f.grams, units)], ...(hide ? [] : [['Protein', (f: Food) => per(f, 'protein')], ['Calories', (f: Food) => per(f, 'kcal')], ['Sugar', (f: Food) => per(f, 'sugar')], ['Protein for each $1', (f: Food) => { const v = value(f); return v === undefined ? 'add a price' : `${v} g` }]] as [string, (f: Food) => string][])]
  return (
    <Screen title="Compare" action={<LinkButton to="/log" size="sm" icon="back">Log</LinkButton>}>
      {items.length < 2 && <Card><p className="text-sm">{items.length ? 'Pick one or two more.' : 'Pick 2 or 3 foods.'} Scan or search for a food, open it, and tap Compare.</p><div className="mt-3 grid grid-cols-2 gap-2"><LinkButton to="/scan" size="sm">Scan</LinkButton><LinkButton to="/log" size="sm">Search</LinkButton></div></Card>}
      {items.length > 0 && (
        <Card className="overflow-x-auto px-3!">
          <table className="w-full table-fixed text-left text-sm">
            <thead><tr>{items.map((f) => <th key={f.id} scope="col" className="p-1.5 align-top font-bold [overflow-wrap:anywhere]">{f.name}</th>)}</tr></thead>
            <tbody>
              <tr>{items.map((f) => <td key={f.id} className="p-1.5 align-top">{foodScore(f, p.goal) ? <ScoreBadge food={f} goal={p.goal} hide={hide} /> : <span className="text-muted">Not enough information</span>}</td>)}</tr>
              {rows.map(([label, v]) => <tr key={label} className="border-t border-line">{items.map((f) => <td key={f.id} className="p-1.5 align-top"><span className="block text-xs text-muted">{label}</span><span className="font-semibold [overflow-wrap:anywhere]">{v(f)}</span></td>)}</tr>)}
              <tr className="border-t border-line">{items.map((f) => <td key={f.id} className="p-1.5 pt-3 align-top"><button className="min-h-11 text-sm font-semibold text-accent" onClick={() => setFood((x) => ({ ...x, compare: x.compare.filter((c) => c !== f.id) }))}>Remove<span className="sr-only"> {f.name}</span></button></td>)}</tr>
            </tbody>
          </table>
          {best.length === 1 && <p className="mt-2 px-1.5 text-sm font-semibold">{best[0].name} scores highest for your goal.</p>}
          <Why>The score is worked out for 100 kcal of each food, so a big portion and a small one can be compared fairly. The other lines are for the portion shown.</Why>
        </Card>
      )}
      {items.length > 0 && !hide && (
        <Card>
          <h2 className="font-bold">Prices (optional)</h2>
          {items.map((f) => <div key={f.id} className="mt-3"><p className="mb-1.5 text-sm font-semibold">{f.name}</p><div className="grid grid-cols-2 gap-2"><input aria-label={`Price of ${f.name}`} placeholder="Price" inputMode="decimal" className={inputCls} value={price[f.id] ?? ''} onChange={(e) => setPrice({ ...price, [f.id]: e.target.value })} /><input aria-label={`Grams in the pack of ${f.name}`} placeholder="Grams in pack" inputMode="decimal" className={inputCls} value={pack[f.id] ?? (f.pack ? String(f.pack) : '')} onChange={(e) => setPack({ ...pack, [f.id]: e.target.value })} /></div></div>)}
        </Card>
      )}
      {items.length > 0 && <Button variant="secondary" block onClick={() => setFood((x) => ({ ...x, compare: [] }))}>Start again</Button>}
    </Screen>
  )
}
