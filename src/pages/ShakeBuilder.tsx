import Tip from '../components/Tip'
import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { AllergyNote } from '../components/Allergy'
import Icon from '../components/Icon'
import { Badge, Button, Card, Chip, LinkButton, Screen, SectionTitle, Why } from '../components/ui'
import { INGREDIENTS, INGREDIENT_LIST, SHAKES, shakeById, type Amounts, type Ingredient } from '../data/shakes'
import { DishCard, DishGrid, DishSheet, useLibrary } from '../components/Dish'
import { shakeFor } from '../lib/library'
import AmountRow from '../components/AmountRow'
import MadeShake from '../components/MadeShake'
import DrankCard from '../components/DrankCard'
import { ScanSheet } from '../components/ScanFood'
import { DefaultAsk } from '../components/TodayShake'
import { setMain } from '../lib/defaultshake'
import NameShake from '../components/NameShake'
import OwnIngredient from '../components/OwnIngredient'
import type { Food } from '../data/foods'
import { dropExact, setProduct } from '../lib/exact'
import { drankShake, nameShake, sameShake, undrank, usualOf } from '../lib/myshakes'
import { toast } from '../lib/toast'
import { scanToShake } from '../lib/scanadd'
import { withUsual } from '../lib/ownfood'
import { addEntry, addShopping, hadPowder, newId, removeEntry, saveOwn, shakeEntry, shakeShopping, type FavShake } from '../lib/food'
import { byNeed, canHave, capPowder, capText, fillGap, honestFrom, inOrder, isPowder, maxFor, orderShakes, personalise, powderCap, powderIn, powderToday, setAmount, setExact, swapIngredient, swapOptions, teenPowderOn, totals, typedMax, type Filled } from '../lib/shakes'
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

/** Shown once, when someone under 18 puts powder in a shake. */
const POWDER_NOTE = 'See a doctor first if you have kidney disease, a milk allergy or an eating disorder. What to look for is on the Eat tab.'
function Builder({ p }: { p: Profile }) {
  const { units, food, setFood, setAnswer } = useStore()
  const eat = useEat(p)
  const { shake, pick, gap, hide, minor } = eat
  const [params] = useSearchParams()
  const [start] = useState(() => (params.get('fill') ? fillGap(shake.amounts, gap) : undefined))
  // opened from the name of a shake: it starts with what they usually put in
  const [my] = useState(() => food.favs.find((x) => x.id === params.get('my')))
  // or from one of ours in Meals
  const [mix] = useState(() => { const s = shakeById(params.get('mix') ?? ''); return s && { id: s.id, ...personalise(withUsual(s.amounts, food.mine, p), p) } })
  const [a, setA] = useState<Amounts>(() => start?.amounts ?? (mix ? capPowder(mix.amounts, p) : my ? capPowder(personalise(usualOf(my), p).amounts, p) : shake.amounts))
  const [servings, setServings] = useState(start?.servings ?? 1)
  const [from, setFrom] = useState(mix?.id ?? my?.id ?? shake.from)
  const [note, setNote] = useState<string | undefined>(() => (my ? undefined : (mix ?? shake).changed.join('. ') || undefined))
  const [swapping, setSwapping] = useState<string>()
  const [drank, setDrank] = useState<string>() // a note after "I drank this". Undefined = not tapped.
  const [adding, setAdding] = useState(false), [scan, setScan] = useState(false), [said, setSaid] = useState<{ text: string; /** our ingredient that now counts their product */ back?: string }>()
  const [scoop, setScoop] = useState(false)
  const [naming, setNaming] = useState(false), [later, setLater] = useState(false)
  const filled = (r: Filled) => (r.servings > 1 ? `That is a big gap, so split it: ${r.servings} shakes like this, ${Math.round(r.kcal).toLocaleString()} kcal in all.` : `This shake is now ${Math.round(r.kcal).toLocaleString()} kcal, for the ${gap.toLocaleString()} you have left.`)
  const [msg, setMsg] = useState<string | undefined>(() => (start ? filled(start) : undefined))
  const [atTop, setAtTop] = useState(!!start) // after "Fill my gap" on the Eat page the answer shows first
  const t = totals(a)
  const fav = food.favs.find((x) => x.id === from)
  const name = fav?.name ?? orderShakes(p, pick.id).find((s) => s.id === from)?.name ?? 'My shake'
  // every change is kept, so leaving the page loses nothing
  const save = (next: Amounts, source = from, n = 1) => { next = capPowder(next, p); source = honestFrom(source, next); setA(next); setFrom(source); setServings(n); setMsg(undefined); setAtTop(false); setFood((f) => ({ ...f, shake: { from: source, amounts: next, at: eat.date } })); if (minor && !teenPowderOn(p) && powderIn(next) > 0) { setAnswer('teenPowder', true); setScoop(true) } }
  const load = (id: string, amounts: Amounts) => { const r = personalise(amounts, p); save(r.amounts, id); setNote(r.changed.join('. ') || undefined); setSwapping(undefined); window.scrollTo({ top: 0 }) }
  const open = (x: FavShake) => { load(x.id, usualOf(x)); setDrank(undefined); setLater(false); if (!sameShake(usualOf(x), x.amounts)) setNote((n) => [n, 'Set to what you usually put in'].filter(Boolean).join('. ')) }
  const keep = (n: string) => { setFood((f) => { const g = nameShake(f, `fav-${newId()}`, n, a, eat.date); setFrom(g.shake!.from); return g }); setNaming(false); setLater(false); toast(`${n} is saved. Tap its name next time.`) }
  // their own mix: not one of ours as it comes, and not saved under a name yet
  const base = SHAKES.find((s) => s.id === from), own = t.kcal > 0 && (fav ? !sameShake(a, fav.amounts) && !sameShake(a, usualOf(fav)) : !base || ![base.amounts, withUsual(base.amounts, food.mine, p)].some((x) => sameShake(a, capPowder(personalise(x, p).amounts, p))) && !(shake.changed.length && sameShake(a, shake.amounts)))
  const fill = () => { const r = fillGap(a, gap); if (r) { save(r.amounts, from, r.servings); setMsg(filled(r)) } }
  const rows = Object.entries(inOrder(a)).filter(([id]) => INGREDIENTS[id] && !ADDONS.includes(id))
  const put = (x: Ingredient) => { save(setAmount(a, x.id, x.start ?? ADD_AMOUNT[x.id] ?? (x.unit === 'ml' ? 200 : x.unit === 'g' ? 40 : 1))); setAdding(false) }
  const scanned = (f: Food) => {
    setScan(false)
    const r = scanToShake(f, p)
    if ('no' in r) return setSaid({ text: r.no })
    const { ing } = r, have = a[ing.id] !== undefined
    if (r.ours) setFood((s) => setProduct(s, ing.id, f)); else if (ing.id !== 'creatine') setFood((s) => saveOwn(s, ing))
    if (isPowder(ing) && !have && powderIn(a) >= powderCap(p)) return setSaid({ text: `This shake has all the protein powder it can have. ${capText(p)}` })
    if (!have) put(ing)
    setSaid({ text: `${have ? 'Already in your shake' : 'Added'}: ${ing.name}. ${r.ours ? `Your shakes ${hide ? 'use' : 'count the numbers of'} ${f.name} from now on. ` : ''}Set how much you use above.`, ...(r.ours ? { back: ing.id } : {}) })
  }
  const more = [...food.mine, ...INGREDIENT_LIST].filter((x) => !ADDONS.includes(x.id) && !(a[x.id] !== undefined) && canHave(x, p) && !(isPowder(x) && powderIn(a) >= powderCap(p))).sort(byNeed)
  const lib = useLibrary(), nav = useNavigate()
  const extra = (lib?.shakes ?? []).flatMap((x) => (food.hidden.includes(x.id) ? [] : shakeFor(x, p) ?? [])).sort((x, y) => Number(food.likes.includes(y.id)) - Number(food.likes.includes(x.id)) || Number(!!y.pic) - Number(!!x.pic))
  const asked = lib?.shakes.find((x) => x.id === params.get('r')), recipe = asked && shakeFor(asked, p)
  const shakes = eat.day.log.filter((x) => x.kind === 'shake')
  const had = hadPowder(food, eat.date), today = powderToday(a, p, had), less = powderIn(a) - powderIn(today)
  return (
    <Screen title="Shake builder" subtitle={name} action={params.get('back') ? <LinkButton to="/meals?size=shake" size="sm" icon="back">Meals</LinkButton> : <LinkButton to="/eat" size="sm" icon="back">Eat</LinkButton>}>
      <Tip ids={['shake']} />
      <Card tone="hero" className="sticky top-2 z-10 bg-surface!">
        {hide ? <p className="font-semibold">{t.protein >= 25 ? 'Good for protein and energy' : 'Good for energy'}</p> : (
          <dl className="grid grid-cols-4 gap-1 text-center" aria-live="polite">
            {([['kcal', t.kcal], ['protein', t.protein], ['carbs', t.carbs], ['fat', t.fat]] as const).map(([k, v]) => <div key={k}><dd className="text-xl font-extrabold tabular-nums">{Math.round(v).toLocaleString()}{k === 'kcal' ? '' : ' g'}</dd><dt className="text-xs text-muted">{k}</dt></div>)}
          </dl>
        )}
      </Card>
      {atTop && msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
      {food.favs.length > 0 && <div><p className="mb-2 text-sm font-semibold" id="my-shakes">Your shakes</p><div role="group" aria-labelledby="my-shakes" className="flex flex-wrap gap-2">{food.favs.map((x) => <Chip key={x.id} on={from === x.id} onClick={() => open(x)}>{x.name}</Chip>)}</div></div>}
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
        {!scoop && minor && powderIn(a) >= powderCap(p) && <p className="mt-2 text-sm text-muted">{capText(p)}</p>}
        {scoop && powderIn(a) > 0 && <div role="status" className="rise my-2 rounded-2xl border border-accent/60 bg-accent/10 p-3 text-sm"><p>{capText(p)} {POWDER_NOTE}</p><Button size="sm" variant="secondary" className="mt-2" onClick={() => setScoop(false)}>Got it</Button></div>}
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
        <Button block icon="check" disabled={t.kcal <= 0} onClick={() => { setFood((f) => { const g = addEntry(f, eat.date, shakeEntry(name, today)); return fav ? drankShake(g, fav.id, a) : g }); setAtTop(false); setMsg(undefined); setDrank(less > 0 ? `Logged with ${powderIn(today) > 0 ? 'less' : 'no'} powder, because you had ${had} ${had === 1 ? 'scoop' : 'scoops'} today. ${capText(p)}` : servings > 1 ? 'Logged one. Tap again for the next one.' : '') }}>I drank this{shakes.length ? ` (${shakes.length} today)` : ''}</Button>
        <MadeShake p={p} date={eat.date} hide={hide} onLogged={() => setDrank(undefined)} />
        {drank !== undefined && <DrankCard shakes={shakes} had={eat.had} target={eat.target} hide={hide} note={drank || undefined} onUndo={() => { const x = shakes[shakes.length - 1]; setFood((f) => { const g = removeEntry(f, eat.date, x.id), was = f.favs.find((y) => y.name === x.name); return was ? undrank(g, was.id) : g }); if (shakes.length < 2) setDrank(undefined) }} onAnother={() => { setDrank(undefined); document.getElementById('all-shakes')?.scrollIntoView({ behavior: 'smooth' }) }} />}
        {drank !== undefined && <DefaultAsk date={eat.date} />}
        {t.kcal > 0 && (fav || base) && (food.main === from ? <p className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>This is your default shake. Every new day starts with it.</span><Button size="sm" variant="ghost" onClick={() => setFood((f) => setMain(f, undefined))}>Take it off</Button></p> : <Button variant="ghost" size="sm" onClick={() => { setFood((f) => setMain(f, from)); toast(`${name} is your default shake.`) }}>Make {name} my default shake</Button>)}
        {fav && own && !naming && (
          <Card className="border-accent/60!"><h2 className="font-bold">You changed {fav.name}</h2><p className="mt-1 text-sm">Just for today is fine too. Do it 3 times, and we fill it in for you.</p>
            <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2"><Button onClick={() => { setFood((f) => nameShake(f, fav.id, fav.name, a, eat.date)); toast(`${fav.name} now starts with these amounts.`) }}>Make it my usual</Button><Button variant="secondary" onClick={() => setNaming(true)}>Save as a new shake</Button></div></Card>
        )}
        {(naming || (!fav && own && !later)) && <NameShake key={from} taken={food.favs.map((x) => x.name)} onSave={keep} onClose={() => { setNaming(false); setLater(true) }} />}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2">
          <Button variant="secondary" onClick={() => { setFood((f) => addShopping(f, shakeShopping(inOrder(a), 7))); setAtTop(false); setMsg('Added a week of this shake to your shopping list.') }}>Shop for 7 days</Button>
          {!naming && !fav && (!own || later) && <Button variant="secondary" onClick={() => setNaming(true)}>Name this shake</Button>}
        </div>
      </div>

      {food.favs.length > 0 && (
        <div><SectionTitle>Your shakes</SectionTitle>
          <Card className="py-2!"><ul className="divide-y divide-line">{food.favs.map((x) => (
            <li key={x.id} className="flex items-center gap-2"><button className="min-h-14 min-w-0 flex-1 text-left font-semibold" onClick={() => open(x)}>{x.name}{!hide && <span className="block text-sm font-normal text-muted">{Math.round(totals(usualOf(x)).kcal).toLocaleString()} kcal, {Math.round(totals(usualOf(x)).protein)} g protein</span>}</button>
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
