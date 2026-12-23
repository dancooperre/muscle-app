import { useState } from 'react'
import { BASE } from '../data/shakes'
import type { Food } from '../data/foods'
import { saveOwn } from '../lib/food'
import { canReplace, dropExact, exactFor, setProduct } from '../lib/exact'
import { blockedBy, listed } from '../lib/allergens'
import { fromFood } from '../lib/ownfood'
import { canHave } from '../lib/shakes'
import type { Profile } from '../lib/types'
import { useStore } from '../store'
import { Button, Card, Field, inputCls } from './ui'

const OTHER = 'other'
/** "I use this one": its label numbers replace ours in every shake, or it becomes an ingredient of its own. */
export default function UseInShakes({ food, p, hide }: { food: Food; p: Profile; hide?: boolean }) {
  const { food: s, setFood } = useStore()
  const list = canReplace(food).filter((x) => canHave(x, p)), used = Object.entries(s.exact).filter(([, e]) => e.food === food.id).map(([id]) => id)
  const [id, setId] = useState(list[0]?.id ?? OTHER), [msg, setMsg] = useState<string>()
  const own = id === OTHER ? fromFood(food) : undefined, bad = blockedBy(food.name, p, food.has)
  if (bad.length) return <Card><h2 className="font-bold">Use it in my shakes</h2><p className="mt-1 text-sm">It may have {listed(bad)}, so we leave it out of your shakes. Check the label.</p></Card>
  const x = id === OTHER ? undefined : BASE[id], e = x && exactFor(id, food), one = x?.unit === 'ml' || x?.unit === 'g' ? 100 : 1, unit = x?.unit === 'ml' || x?.unit === 'g' ? `100 ${x.unit}` : `1 ${x?.unit}`
  const save = () => {
    if (own) { setFood((f) => saveOwn(f, own)); setMsg(`${own.name} is in your shake builder now, under "Other".`) }
    else if (x) { setFood((f) => setProduct(f, id, food)); setMsg(`Done. Every shake with ${x.name.toLowerCase()} now uses ${hide ? 'yours' : 'these numbers'}.`) }
  }
  return (
    <Card>
      <h2 className="font-bold">Use it in my shakes</h2>
      <p className="mt-1 text-sm text-muted">{hide ? 'Pick what this is, and your shakes use your own product.' : 'Every brand is a little different. Pick what this is, and your shakes count your own product.'}</p>
      <div className="mt-3"><Field label="I use this as my"><select className={inputCls} value={id} onChange={(y) => { setId(y.target.value); setMsg(undefined) }}>{list.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}<option value={OTHER}>Something else, add it on its own</option></select></Field></div>
      {x && e && !hide && <p className="mt-2 text-sm">{unit}: <b>{Math.round(e.kcal * one)} kcal, {Math.round(e.protein * one * 10) / 10} g protein</b> <span className="text-muted">(we used {Math.round(x.kcal * one)} kcal, {Math.round(x.protein * one * 10) / 10} g)</span></p>}
      <Button block className="mt-3" disabled={used.includes(id) && !msg} onClick={save}>{used.includes(id) ? 'You use this one' : 'Use this one'}</Button>
      {msg && <p role="status" className="mt-2 text-sm font-semibold">{msg}</p>}
      {used.length > 0 && <ul className="mt-2">{used.map((k) => <li key={k}><Button size="sm" variant="ghost" onClick={() => { setFood((f) => dropExact(f, k)); setMsg(undefined) }}>Go back to ours for {BASE[k].name.toLowerCase()}</Button></li>)}</ul>}
    </Card>
  )
}
