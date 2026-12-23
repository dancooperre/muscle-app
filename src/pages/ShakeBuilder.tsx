import Tip from '../components/Tip'
import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { AllergyNote } from '../components/Allergy'
import Icon from '../components/Icon'
import { Badge, Button, Card, Chip, LinkButton, Screen, SectionTitle, Why, inputCls } from '../components/ui'
import { INGREDIENTS, INGREDIENT_LIST, type Amounts, type Ingredient } from '../data/shakes'
import { DishCard, DishGrid, DishSheet, useLibrary } from '../components/Dish'
import { shakeFits } from '../lib/library'
import AmountRow from '../components/AmountRow'
import DrankCard from '../components/DrankCard'
import { ScanSheet } from '../components/ScanFood'
import OwnIngredient from '../components/OwnIngredient'
import type { Food } from '../data/foods'
import { dropExact, setProduct } from '../lib/exact'
import { scanToShake } from '../lib/scanadd'
import { withUsual } from '../lib/ownfood'
import { addEntry, addShopping, hadPowder, newId, removeEntry, saveOwn, shakeEntry, shakeShopping } from '../lib/food'
import { byNeed, canHave, capPowder, fillGap, inOrder, isPowder, maxFor, orderShakes, personalise, powderIn, setAmount, setExact, swapIngredient, swapOptions, totals, typedMax, withoutPowder, type Filled } from '../lib/shakes'
import type { Profile } from '../lib/types'
import { fmtAmount } from '../lib/units'
import { useEat } from '../lib/useEat'
import { isComplete, useStore } from '../store'

export default function ShakeBuilder() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <Builder p={profile} /> : <Navigate to="/quiz" replace />
}

const ADDONS = ['creatine', 'cocoa', 'berries']
const ADD_AMOUNT: Record<string, number> = { creatine: 5, cocoa: 1, berries: 75 }

function Builder({ p }: { p: Profile }) {
  const { units, food, setFood } = useStore()
  const eat = useEat(p)
  const { shake, pick, gap, hide, minor } = eat
  const [params] = useSearchParams()
  const [start] = useState(() => (params.get('fill') ? fillGap(shake.amounts, gap) : undefined))
  const [a, setA] = useState<Amounts>(start?.amounts ?? shake.amounts)
  const [servings, setServings] = useState(start?.servings ?? 1)
  const [from, setFrom] = useState(shake.from)
  const [note, setNote] = useState<string | undefined>(() => shake.changed.join('. ') || undefined)
  const [swapping, setSwapping] = useState<string>()
  const [drank, setDrank] = useState<string>() // a note after "I drank this". Undefined = not tapped.
  const [adding, setAdding] = useState(false), [scan, setScan] = useState(false), [said, setSaid] = useState<{ text: string; /** our ingredient that now counts their product */ back?: string }>()
  const [naming, setNaming] = useState<string>()
  const filled = (r: Filled) => (r.servings > 1 ? `That is a big gap, so split it: ${r.servings} shakes like this, ${Math.round(r.kcal).toLocaleString()} kcal in all.` : `This shake is now ${Math.round(r.kcal).toLocaleString()} kcal, for the ${gap.toLocaleString()} you have left.`)
  const [msg, setMsg] = useState<string | undefined>(() => (start ? filled(start) : undefined))
  const [atTop, setAtTop] = useState(!!start) // after "Fill my gap" on the Eat page the answer shows first
  const t = totals(a)
  const fav = food.favs.find((x) => x.id === from)
  const name = fav?.name ?? orderShakes(p, pick.id).find((s) => s.id === from)?.name ?? 'My shake'
  // every change is kept, so leaving the page loses nothing
  const save = (next: Amounts, source = from, n = 1) => { next = capPowder(next, p); setA(next); setFrom(source); setServings(n); setMsg(undefined); setAtTop(false); setFood((f) => ({ ...f, shake: { from: source, amounts: next } })) }
  const load = (id: string, amounts: Amounts) => { const r = personalise(amounts, p); save(r.amounts, id); setNote(r.changed.join('. ') || undefined); setSwapping(undefined); window.scrollTo({ top: 0 }) }
  const fill = () => { const r = fillGap(a, gap); if (r) { save(r.amounts, from, r.servings); setMsg(filled(r)) } }
  const rows = Object.entries(inOrder(a)).filter(([id]) => INGREDIENTS[id] && !ADDONS.includes(id))
  const put = (x: Ingredient) => { save(setAmount(a, x.id, x.start ?? ADD_AMOUNT[x.id] ?? (x.unit === 'ml' ? 200 : x.unit === 'g' ? 40 : 1))); setAdding(false) }
  const scanned = (f: Food) => {
    setScan(false)
    const r = scanToShake(f, p)
    if ('no' in r) return setSaid({ text: r.no })
    const { ing } = r, have = a[ing.id] !== undefined
    if (r.ours) setFood((s) => setProduct(s, ing.id, f)); else if (ing.id !== 'creatine') setFood((s) => saveOwn(s, ing))
    if (minor && isPowder(ing) && !have && powderIn(a) > 0) return setSaid({ text: 'There is a scoop of protein powder in this shake already, and one a day is the most at your age.' })
    if (!have) put(ing)
    setSaid({ text: `${have ? 'Already in your shake' : 'Added'}: ${ing.name}. ${r.ours ? `Your shakes ${hide ? 'use' : 'count the numbers of'} ${f.name} from now on. ` : ''}Set how much you use above.`, ...(r.ours ? { back: ing.id } : {}) })
  }
  const more = [...food.mine, ...INGREDIENT_LIST].filter((x) => !ADDONS.includes(x.id) && !(a[x.id] !== undefined) && canHave(x, p) && !(minor && isPowder(x) && powderIn(a) > 0)).sort(byNeed)
  const lib = useLibrary(), nav = useNavigate()
  const extra = (lib?.shakes ?? []).filter((x) => shakeFits(x, p) && !food.hidden.includes(x.id)).sort((x, y) => Number(food.likes.includes(y.id)) - Number(food.likes.includes(x.id)) || Number(!!y.pic) - Number(!!x.pic))
  const recipe = lib?.shakes.find((x) => x.id === params.get('r') && shakeFits(x, p))
  const shakes = eat.day.log.filter((x) => x.kind === 'shake')
  const second = minor && powderIn(a) > 0 && hadPowder(food, eat.date)
  return (
    <Screen title="Shake builder" subtitle={name} action={<LinkButton to="/eat" size="sm" icon="back">Eat</LinkButton>}>
      <Tip ids={['shake']} />
      <Card tone="hero" className="sticky top-2 z-10 bg-surface!">
        {hide ? <p className="font-semibold">{t.protein >= 25 ? 'Good for protein and energy' : 'Good for energy'}</p> : (
          <dl className="grid grid-cols-4 gap-1 text-center" aria-live="polite">
            {([['kcal', t.kcal], ['protein', t.protein], ['carbs', t.carbs], ['fat', t.fat]] as const).map(([k, v]) => <div key={k}><dd className="text-xl font-extrabold tabular-nums">{Math.round(v).toLocaleString()}{k === 'kcal' ? '' : ' g'}</dd><dt className="text-xs text-muted">{k}</dt></div>)}
          </dl>
        )}
      </Card>
      {atTop && msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
      {note && <p className="text-sm">{note}.</p>}
      <Card>
        <ul className="divide-y divide-line *:py-3 first:*:pt-0">
          {rows.map(([id, n]) => {
            const x = INGREDIENTS[id], swaps = swapOptions(id, p).filter((s) => a[s.id] === undefined)
            return (
              <li key={id}>
                <div className="flex items-center gap-1">
                  <p className="min-w-0 flex-1 font-semibold">{x.name}{x.uncounted && !hide ? <span className="block text-xs font-normal text-muted">not counted</span> : null}<AllergyNote text={x.name} tags={x.has} /></p>
                  {swaps.length > 0 && <button aria-label={`Swap ${x.name}`} aria-expanded={swapping === id} className="flex size-11 items-center justify-center text-accent" onClick={() => setSwapping(swapping === id ? undefined : id)}><Icon name="swap" size={18} /></button>}
                  <button aria-label={`Remove ${x.name}`} className="flex size-11 items-center justify-center text-muted" onClick={() => { const next = { ...a }; delete next[id]; save(next) }}><Icon name="x" size={18} /></button>
                </div>
                <AmountRow x={x} amount={n} units={units} max={maxFor(x, p)} most={typedMax(x, p)} measure={food.measures[id]} onMeasure={(m) => setFood((f) => ({ ...f, measures: { ...f.measures, [id]: m } }))} onAmount={(v, exact) => save(exact ? setExact(a, id, v, p) : setAmount(a, id, v))} />
                {swapping === id && <div className="flex flex-wrap gap-2 pb-1" role="group" aria-label={`Instead of ${x.name}`}>{swaps.map((s) => <Button key={s.id} size="sm" variant="secondary" onClick={() => { save(swapIngredient(a, id, s.id)); setSwapping(undefined) }}>{s.name}</Button>)}</div>}
              </li>
            )
          })}
        </ul>
        {rows.length === 0 && <p className="text-sm text-muted">Empty glass. Add something below, or pick a shake.</p>}
        <Button variant="ghost" size="sm" icon="plus" aria-expanded={adding} className="mt-2" onClick={() => setAdding(!adding)}>Add an ingredient</Button>
        {adding && <div className="mt-1 flex flex-wrap gap-2">{more.map((x) => <Button key={x.id} size="sm" variant="secondary" onClick={() => put(x)}>{x.name}</Button>)}</div>}
        <Button variant="ghost" size="sm" icon="barcode" onClick={() => { setSaid(undefined); setScan(true) }}>Scan an ingredient</Button>
        {said && <div role="status" className="rise my-2 rounded-2xl border border-accent/60 bg-accent/10 p-3 text-sm"><p className="font-semibold">{said.text}</p>{said.back && <Button size="sm" variant="secondary" className="mt-2" onClick={() => { setFood((f) => dropExact(f, said.back!)); setSaid(undefined) }}>Use the usual numbers instead</Button>}</div>}
        <OwnIngredient p={p} hide={hide} inShake={(id) => a[id] !== undefined} onAdd={put} onDrop={(id) => { if (a[id] !== undefined) { const next = { ...a }; delete next[id]; save(next) } }} />
        <p className="mb-2 mt-4 text-sm font-semibold">Extras</p>
        <div className="flex flex-wrap gap-2">
          {ADDONS.filter((id) => !!a[id] || canHave(INGREDIENTS[id], p)).map((id) => <Chip key={id} on={!!a[id]} onClick={() => { const next = { ...a }; if (next[id]) delete next[id]; else next[id] = ADD_AMOUNT[id]; save(next) }}>{INGREDIENTS[id].name.replace(', frozen', '')} {fmtAmount(ADD_AMOUNT[id], INGREDIENTS[id].unit, id === 'creatine' ? 'metric' : units)}</Chip>)}
        </div>
        {canHave(INGREDIENTS.creatine, p) && <Why label="About creatine">Creatine helps you get a few more reps, and 5 g a day is the usual amount. It adds no calories. Skip it if you have kidney problems, and ask your doctor if you are not sure.</Why>}
      </Card>

      {!atTop && msg && <p role="status" className="rounded-2xl border border-accent/60 bg-accent/10 p-3 text-sm font-semibold">{msg}</p>}
      <div className="grid gap-2">
        {!hide && (gap >= 100 ? <Button variant="secondary" block onClick={fill}>Fill my gap: {gap.toLocaleString()} kcal left today</Button> : <p className="text-sm text-muted">You have reached your calories for today. No gap to fill.</p>)}
        <Button block icon="check" disabled={t.kcal <= 0} onClick={() => { setFood((f) => addEntry(f, eat.date, shakeEntry(name, second ? withoutPowder(a, p) : a))); setAtTop(false); setMsg(undefined); setDrank(second ? 'Logged without the powder. One scoop a day is the most at your age, so use real food in this one.' : servings > 1 ? 'Logged one. Tap again for the next one.' : '') }}>I drank this{shakes.length ? ` (${shakes.length} today)` : ''}</Button>
        {drank !== undefined && <DrankCard shakes={shakes} had={eat.had} target={eat.target} hide={hide} note={drank || undefined} onUndo={() => { setFood((f) => removeEntry(f, eat.date, shakes[shakes.length - 1].id)); if (shakes.length < 2) setDrank(undefined) }} onAnother={() => { setDrank(undefined); document.getElementById('all-shakes')?.scrollIntoView({ behavior: 'smooth' }) }} />}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => { setFood((f) => addShopping(f, shakeShopping(inOrder(a), 7))); setAtTop(false); setMsg('Added a week of this shake to your shopping list.') }}>Shop for 7 days</Button>
          <Button variant="secondary" onClick={() => setNaming(naming === undefined ? `My ${name}` : undefined)}>Save favorite</Button>
        </div>
        {naming !== undefined && (
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const id = `fav-${newId()}`, n = naming.trim().slice(0, 40) || 'My shake'; setFood((f) => ({ ...f, favs: [...f.favs, { id, name: n, amounts: a }], shake: { from: id, amounts: a } })); setFrom(id); setNaming(undefined); setMsg(`Saved as ${n}.`) }}>
            <input aria-label="Name of your shake" value={naming} maxLength={40} onChange={(e) => setNaming(e.target.value)} className={inputCls} /><Button type="submit">Save</Button>
          </form>
        )}
      </div>

      {food.favs.length > 0 && (
        <div><SectionTitle>Your favorites</SectionTitle>
          <Card className="py-2!"><ul className="divide-y divide-line">{food.favs.map((x) => (
            <li key={x.id} className="flex items-center gap-2"><button className="min-h-14 min-w-0 flex-1 text-left font-semibold" onClick={() => load(x.id, x.amounts)}>{x.name}{!hide && <span className="block text-sm font-normal text-muted">{Math.round(totals(x.amounts).kcal).toLocaleString()} kcal, {Math.round(totals(x.amounts).protein)} g protein</span>}</button>
              <button aria-label={`Delete ${x.name}`} className="flex size-11 items-center justify-center text-muted" onClick={() => setFood((f) => ({ ...f, favs: f.favs.filter((y) => y.id !== x.id) }))}><Icon name="x" size={18} /></button></li>
          ))}</ul></Card></div>
      )}
      <div id="all-shakes" className="scroll-mt-28">
        <SectionTitle>All shakes</SectionTitle>
        <Card className="py-2!">
          <ul className="divide-y divide-line">
            {orderShakes(p, pick.id).map((s) => {
              const r = personalise(s.amounts, p), m = totals(r.amounts)
              return (
                <li key={s.id}><button aria-pressed={from === s.id} className="flex min-h-16 w-full items-center gap-2 py-2 text-left" onClick={() => load(s.id, withUsual(s.amounts, food.mine, p))}>
                  <span className="min-w-0 flex-1"><span className="block font-semibold">{s.name}</span><span className="block text-sm text-muted">{s.best}{hide ? '' : `. ${Math.round(m.kcal).toLocaleString()} kcal, ${Math.round(m.protein)} g protein`}</span>{r.changed.length > 0 && <span className="block text-xs text-muted">{r.changed.join('. ')}</span>}</span>
                  {s.id === pick.id ? <Badge tone="accent">Best for you</Badge> : from === s.id && <Icon name="check" size={18} className="text-accent" />}
                </button></li>
              )
            })}
          </ul>
          <Why>{pick.why} Calories are worked out from the ingredients, so they change when you change the amounts.</Why>
        </Card>
      </div>
      {extra.length > 0 && <div>
        <SectionTitle>More shakes to try</SectionTitle>
        <DishGrid label="More shakes">{extra.map((x) => <DishCard key={x.id} d={x} hide={hide} onOpen={() => nav(`/shake?r=${x.id}`)} onHide={() => {}} />)}</DishGrid>
      </div>}
      {scan && <ScanSheet title="Scan an ingredient" hide={hide} onClose={() => setScan(false)} onFood={scanned} />}
      {recipe && <DishSheet key={recipe.id} d={recipe} p={p} date={eat.date} hide={hide} onClose={() => (window.history.state?.idx > 0 ? nav(-1) : nav('/shake', { replace: true }))} />}
    </Screen>
  )
}
