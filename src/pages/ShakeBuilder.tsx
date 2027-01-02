import { hasBack } from '../lib/simple'
import Tip from '../components/Tip'
import { useRef, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { AllergyNote } from '../components/Allergy'
import Icon from '../components/Icon'
import { Button, Card, Chip, inputCls, LinkButton, Screen, SectionTitle, Why } from '../components/ui'
import { INGREDIENTS, INGREDIENT_LIST, SHAKES, type Amounts, type Ingredient } from '../data/shakes'
import { DishCard, DishGrid, DishSheet, useLibrary } from '../components/Dish'
import { shakeFor } from '../lib/library'
import AmountRow from '../components/AmountRow'
import MadeShake from '../components/MadeShake'
import DrankCard from '../components/DrankCard'
import { ScanSheet } from '../components/ScanFood'
import MyShakes, { ShakeAsk, ShakeRows } from '../components/MyShakes'
import { shakeOf } from '../lib/defaultshake'
import OwnIngredient from '../components/OwnIngredient'
import type { Food } from '../data/foods'
import { dropExact, setProduct } from '../lib/exact'
import { nameShake, sameShake, undrank } from '../lib/myshakes'
import { autoName, drinkShake, lessPowder, shakeBook, twin } from '../lib/shakebook'
import { toast } from '../lib/toast'
import { scanToShake } from '../lib/scanadd'
import { addShopping, newId, removeEntry, saveOwn, shakeShopping } from '../lib/food'
import { byNeed, canHave, capPowder, capText, fillGap, inOrder, isPowder, maxFor, orderShakes, personalise, powderCap, powderIn, setAmount, setExact, swapIngredient, swapOptions, teenPowderOn, totals, typedMax } from '../lib/shakes'
import type { Profile } from '../lib/types'
import { fmtAmount } from '../lib/units'
import { useEat } from '../lib/useEat'
import { isComplete, useStore } from '../store'

export default function ShakeBuilder() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <Builder p={profile} /> : <Navigate to="/quiz" replace />
}

/** How many of their shakes stand under the builder. The rest are one tap away in My shakes. */
const BELOW = 6
const ADDONS = ['creatine', 'cocoa', 'berries']
const ADD_AMOUNT: Record<string, number> = { creatine: 5, cocoa: 1, berries: 75 }

/** Shown once, when someone under 18 puts powder in a shake. */
const POWDER_NOTE = 'See a doctor first if you have kidney disease, a milk allergy or an eating disorder. What to look for is in Settings, under Protein powder.'
function Builder({ p }: { p: Profile }) {
  const { units, food, setFood, setAnswer } = useStore()
  const eat = useEat(p)
  const { shake, pick, gap, hide, minor } = eat
  const [params, setParams] = useSearchParams()
  // The glass starts empty (Dan, December 26, 2026). Only a shake they are still making today is there again.
  // `from` is the shake they are changing: one of theirs, one of ours, or nothing for a new one.
  const [start] = useState(() => {
    const none = { from: '', a: {} as Amounts, ask: undefined as string | undefined, once: false, servings: 1, msg: undefined as string | undefined }
    if (params.get('fill')) { const r = fillGap(shake.amounts, gap); return r ? { ...none, from: shake.from, a: r.amounts, once: true, servings: r.servings, msg: filled(r.servings, r.kcal) } : none }
    const ask = params.get('my') ?? params.get('mix'), change = params.get('change')
    if (ask && shakeOf(food, ask, p)) return { ...none, ask }
    const x = change ? shakeOf(food, change, p) : undefined
    if (x) return { ...none, from: x.id, a: x.amounts }
    const d = food.draft
    return d?.at === eat.date ? { ...none, from: d.from, a: personalise(d.amounts, p).amounts } : none
  })
  const [a, setA] = useState<Amounts>(start.a), [from, setFrom] = useState(start.from)
  const [ask, setAsk] = useState(start.ask) // a shake they tapped: "Did you change it, or is it the same?"
  const [once, setOnce] = useState(start.once) // "Fill my gap" is for today only, so it is not saved as a new shake
  const [servings, setServings] = useState(start.servings)
  const [typed, setTyped] = useState('')
  const [swapping, setSwapping] = useState<string>()
  const [drank, setDrank] = useState<string>() // a note after "I drank this". Undefined = not tapped.
  const [adding, setAdding] = useState(false), [scan, setScan] = useState(false), [said, setSaid] = useState<{ text: string; /** our ingredient that now counts their product */ back?: string }>()
  const [scoop, setScoop] = useState(false), [ideas, setIdeas] = useState(false)
  function filled(n: number, kcal: number) { return n > 1 ? `That is a big gap, so split it: ${n} shakes like this, ${Math.round(kcal).toLocaleString()} kcal in all.` : `This shake is now ${Math.round(kcal).toLocaleString()} kcal, for the ${gap.toLocaleString()} you have left.` }
  const [msg, setMsg] = useState<string | undefined>(start.msg)
  const top = useRef<HTMLDivElement>(null)
  const t = totals(a), empty = Object.keys(a).length === 0
  const fav = food.favs.find((x) => x.id === from), base = SHAKES.find((x) => x.id === from)
  const was = fav || base ? shakeOf(food, from, p) : undefined, same = !!was && sameShake(a, was.amounts)
  const auto = autoName(food, a, base?.name), name = typed.trim() || auto
  // every change is kept, so leaving the page loses nothing
  const save = (next: Amounts, n = 1) => { next = capPowder(next, p); setA(next); setServings(n); setMsg(undefined); setDrank(undefined); setFood((f) => ({ ...f, draft: Object.keys(next).length ? { from, amounts: next, at: eat.date } : undefined })); if (minor && !teenPowderOn(p) && powderIn(next) > 0) { setAnswer('teenPowder', true); setScoop(true) } }
  const up = () => { window.scrollTo({ top: 0 }); top.current?.focus({ preventScroll: true }) }
  /** An empty glass for the next one. */
  const reset = () => {
    setA({}); setFrom(''); setAsk(undefined); setOnce(false); setServings(1); setTyped(''); setSwapping(undefined); setAdding(false); setSaid(undefined); setScoop(false); setMsg(undefined); setDrank(undefined)
    setFood((f) => ({ ...f, draft: undefined })); setParams(params.get('back') ? { back: '1' } : {}, { replace: true }); up()
  }
  /** They changed something in one they have: its ingredients are ready to change. */
  const change = (id: string) => { const x = shakeOf(food, id, p); if (!x) return; reset(); setFrom(id); setA(x.amounts) }
  const logged = (note?: string) => { reset(); setDrank(note ?? '') }
  const keep = (n: string, id = `fav-${newId()}`) => { setFood((f) => nameShake(f, id, n, a, eat.date)); reset(); toast(`${n} is saved.`) }
  const drink = () => {
    const note = lessPowder(food, p, eat.date, a)
    if (once && servings > 1) { setFood((f) => drinkShake(f, p, eat.date, { id: from, name: shake.name, amounts: a })); setServings(servings - 1); setMsg(`Logged one. ${servings - 1} more like this today.`); return }
    // one of theirs, or one of ours as it comes: nothing new to save
    const had = fav ?? (same || once ? base : undefined) ?? (typed.trim() ? undefined : twin(food, a))
    if (had) setFood((f) => drinkShake(f, p, eat.date, { id: had.id, name: had.name, amounts: a }))
    else { const id = `fav-${newId()}`; setFood((f) => { const g = nameShake(f, id, name, a, eat.date); return drinkShake(g, p, eat.date, { id: g.shake!.from, name: g.favs.find((x) => x.id === g.shake!.from)!.name, amounts: a }) }) }
    logged(note)
  }
  const fill = () => { const r = fillGap(a, gap); if (r) { save(r.amounts, r.servings); setMsg(filled(r.servings, r.kcal)) } }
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
  const book = shakeBook(food, p), mine = book.filter((x) => x.mine), tapped = ask ? shakeOf(food, ask, p) : undefined
  const ways = { p, date: eat.date, hide, onChange: change, onLogged: logged }
  return (
    <Screen title="Shake builder" subtitle={fav ? `Changing ${fav.name}` : base && !once ? `Starting from ${base.name}` : undefined} action={params.get('back') ? <LinkButton to="/meals?size=shake" size="sm" icon="back">Meals</LinkButton> : <LinkButton to="/eat?part=shakes" size="sm" icon="back">Eat</LinkButton>}>
      <Tip ids={['shake']} />
      <div ref={top} tabIndex={-1} className="outline-none">{book.length > 0 && <MyShakes {...ways} />}</div>
      {drank !== undefined && <DrankCard shakes={shakes} had={eat.had} target={eat.target} hide={hide} note={drank || undefined} onUndo={() => { const x = shakes[shakes.length - 1]; setFood((f) => { const g = removeEntry(f, eat.date, x.id), y = f.favs.find((z) => z.name === x.name); return y ? undrank(g, y.id) : g }); if (shakes.length < 2) setDrank(undefined) }} onAnother={() => setDrank(undefined)} />}
      {tapped && <Card className="border-accent/60!"><h2 className="mb-1 font-bold">{tapped.name}</h2><ShakeAsk x={{ ...tapped, mine: mine.some((x) => x.id === tapped.id) }} {...ways} /></Card>}
      {tapped && <Button block variant="ghost" icon="plus" onClick={reset}>Make a new shake instead</Button>}
      {!tapped && drank === undefined && <>
      {!empty && <Card tone="hero" className="sticky top-2 z-10 bg-surface!">
        {hide ? <p className="font-semibold">{t.protein >= 25 ? 'Good for protein and energy' : 'Good for energy'}</p> : (
          <dl className="grid grid-cols-4 gap-1 text-center" aria-live="polite">
            {([['kcal', t.kcal], ['protein', t.protein], ['carbs', t.carbs], ['fat', t.fat]] as const).map(([k, v]) => <div key={k}><dd className="text-xl font-extrabold tabular-nums">{Math.round(v).toLocaleString()}{k === 'kcal' ? '' : ' g'}</dd><dt className="text-xs text-muted">{k}</dt></div>)}
          </dl>
        )}
      </Card>}
      {msg && <p role="status" className="rounded-2xl border border-accent/60 bg-accent/10 p-3 text-sm font-semibold">{msg}</p>}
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
        {rows.length === 0 && <p className="font-semibold">What is in your shake?</p>}
        {rows.length > 0 && <Button variant="ghost" size="sm" icon="plus" aria-expanded={adding} className="mt-2" onClick={() => setAdding(!adding)}>Add an ingredient</Button>}
        {(adding || rows.length === 0) && <div className="mt-2 flex flex-wrap gap-2">{more.map((x) => <Button key={x.id} size="sm" variant="secondary" onClick={() => put(x)}>{x.name}</Button>)}</div>}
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

      {!empty && <div className="grid gap-2">
        {!fav && !once && !same && (
          <Card>
            <label className="font-bold" htmlFor="shake-name">Name this shake</label>
            <input id="shake-name" className={`${inputCls} mt-2`} value={typed} maxLength={40} placeholder={auto} enterKeyHint="done" autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
            <p role="status" className="mt-2 text-sm text-muted">{food.favs.some((x) => x.name.toLowerCase() === typed.trim().toLowerCase()) ? 'You have one called that. Saving gives it these amounts.' : 'It is saved for next time. No name? We use the one above.'}</p>
          </Card>
        )}
        <Button block icon="check" disabled={t.kcal <= 0} onClick={drink}>I drank this</Button>
        {!fav && !once && !same && <Button block variant="secondary" disabled={t.kcal <= 0} onClick={() => keep(name)}>Save it for later</Button>}
        {fav && !same && <>
          <p className="text-sm text-muted">"I drank this" counts the change for today only.</p>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2"><Button variant="secondary" disabled={t.kcal <= 0} onClick={() => keep(fav.name, fav.id)}>Save the changes</Button><Button variant="secondary" disabled={t.kcal <= 0} onClick={() => { setFrom(''); setFood((f) => ({ ...f, draft: { from: '', amounts: a, at: eat.date } })) }}>Make it a new shake</Button></div></>}
        <div className="flex flex-wrap gap-x-2">
          {!hide && gap >= 100 && <Button size="sm" variant="ghost" onClick={fill}>Fill my gap: {gap.toLocaleString()} kcal left today</Button>}
          <Button size="sm" variant="ghost" onClick={() => { setFood((f) => addShopping(f, shakeShopping(inOrder(a), 7))); setMsg(undefined); toast('Added a week of this shake to your shopping list.') }}>Shop for 7 days</Button>
          <Button size="sm" variant="ghost" icon="undo" onClick={reset}>Start over</Button>
        </div>
      </div>}
      </>}
      <MadeShake p={p} date={eat.date} hide={hide} onLogged={() => setDrank(undefined)} />

      {mine.length > 0 && (
        <div><SectionTitle>Your shakes</SectionTitle>
          <Card className="py-2!"><ShakeRows label="Your shakes" items={mine.slice(0, BELOW)} {...ways} />{mine.length > BELOW && <p className="border-t border-line py-3 text-sm text-muted">{mine.length - BELOW} more in My shakes, at the top.</p>}</Card></div>
      )}
      <Button block variant="ghost" icon={ideas ? 'up' : 'down'} aria-expanded={ideas} onClick={() => setIdeas(!ideas)}>Need an idea? See our shakes</Button>
      {ideas && <div>
        <SectionTitle>Our shakes</SectionTitle>
        <Card className="py-2!">
          <ShakeRows label="Our shakes" items={orderShakes(p, pick.id).flatMap((s) => { const x = shakeOf(food, s.id, p); return x ? [{ ...x, mine: false, say: [s.best, ...personalise(s.amounts, p).changed].join('. '), best: s.id === pick.id }] : [] })} {...ways} />
          <Why>{pick.why} Calories are worked out from the ingredients, so they change when you change the amounts.</Why>
        </Card>
      </div>}
      {ideas && extra.length > 0 && <div>
        <SectionTitle>More shakes to try</SectionTitle>
        <DishGrid label="More shakes">{extra.map((x) => <DishCard key={x.id} d={x} hide={hide} onOpen={() => nav(`/shake?r=${x.id}`)} onHide={() => {}} />)}</DishGrid>
      </div>}
      {scan && <ScanSheet title="Scan an ingredient" hide={hide} onClose={() => setScan(false)} onFood={scanned} />}
      {recipe && <DishSheet key={recipe.id} d={recipe} p={p} date={eat.date} hide={hide} onClose={() => (hasBack() ? nav(-1) : nav('/shake', { replace: true }))} />}
    </Screen>
  )
}
