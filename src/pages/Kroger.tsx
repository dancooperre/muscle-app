import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useLibrary } from '../components/Dish'
import { Sheet } from '../components/food'
import Icon from '../components/Icon'
import { Bad, KrogerSearch, Picture, PickStore, Price } from '../components/KrogerBits'
import { Button, Card, IconButton, LinkButton, Screen, Segmented, Why, cx, inputCls } from '../components/ui'
import { toBuy } from '../lib/calextras'
import { shopText } from '../lib/food'
import {
  addToCart, afterSending, against, cartOf, cents, chosen, codeOf, costs, eatersFor, findProducts, isWaiting, krogerKey, krogerOn, lineFor, MAX_PACKS, packsFor,
  setKrogerTest, signInUrl, signOut, takeCode, takeKey, tickOff, type Line, type Mode, type Product, type Shop, wordFor, keepPick,
} from '../lib/kroger'
import { AT_HOME, pieceGrams } from '../lib/menu'
import { isMinor } from '../lib/shakes'
import { toast } from '../lib/toast'
import { useStore } from '../store'

const CART = 'https://www.kroger.com/cart'
const leave = (to: string) => { window.location.assign(to) }

/** Fill a Kroger cart from the shopping list: sign in, pick a store, check what we found, add it. Paying is at Kroger. */
export default function Kroger({ go = leave }: { go?: (url: string) => void }) {
  const [q, setQ] = useSearchParams(), nav = useNavigate()
  const [on, setOn] = useState(krogerOn), [inside, setInside] = useState(() => !!krogerKey()), [note, setNote] = useState<string>(), [copy, setCopy] = useState<string>()
  const { food, setFood } = useStore(), k = food.kroger, [move, setMove] = useState(false)
  // back from Kroger, with a key or a no. The address is cleaned at once, so the key does not stay in it
  useEffect(() => {
    const test = q.get('test'), state = q.get('state'), key = q.get('key'), no = q.get('no')
    if (test) { setKrogerTest(test === '1'); setOn(krogerOn()) }
    if (no) setNote(no === 'denied' ? 'You did not sign in, so nothing changed.' : 'Kroger did not let us in this time. Try again in a minute.')
    else if (state && key) { if (takeKey(state, key) === 'in') { setInside(true); toast('You are signed in to Kroger.') } else setCopy(codeOf(state, key)) }
    if (test || state) setQ({}, { replace: true })
  }, [q, setQ])

  const top = { title: 'My Kroger cart', action: <LinkButton to="/shopping" size="sm" icon="back">List</LinkButton> }
  if (copy) return <Screen {...top}><CopyCode code={copy} /></Screen>
  if (!on) return <Screen {...top}><Card><h2 className="font-bold">Not open yet</h2><p className="mt-1 text-sm text-muted">Filling a Kroger cart is still being tested. You can share or copy your list for now.</p><LinkButton to="/shopping" block className="mt-3">Shopping list</LinkButton></Card></Screen>
  if (!inside) return <Screen {...top}><SignIn note={note} go={go} onIn={() => { setInside(true); setNote(undefined) }} /></Screen>
  if (!k?.store || move) return <Screen {...top}><PickStore now={k?.store} onPick={(store) => { setFood((f) => ({ ...f, kroger: { ...f.kroger, store } })); setMove(false) }} onBack={k?.store ? () => setMove(false) : undefined} /></Screen>
  return (
    <Screen {...top}>
      <Card>
        <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h2 className="break-words font-bold">{k.store.name}</h2><p className="text-sm text-muted">{k.store.address}</p></div><Button size="sm" variant="secondary" onClick={() => setMove(true)}>Change</Button></div>
        <div className="mt-3"><Segmented<Mode> label="Pickup or delivery" value={k.mode ?? 'PICKUP'} options={[{ v: 'PICKUP', label: 'Pickup' }, { v: 'DELIVERY', label: 'Delivery' }]} onChange={(mode) => setFood((f) => ({ ...f, kroger: { ...f.kroger, mode } }))} /></div>
      </Card>
      <Review key={`${k.store.id}${k.mode}`} store={k.store} mode={k.mode ?? 'PICKUP'} onSignIn={() => { setInside(false); setNote('Kroger wants you to sign in again. Nothing was added.') }} />
      <Button block variant="ghost" onClick={() => { signOut(); setInside(false); toast('Signed out of Kroger on this phone.'); nav('/shopping') }}>Sign out of Kroger</Button>
    </Screen>
  )
}

function SignIn({ note, go, onIn }: { note?: string; go: (url: string) => void; onIn: () => void }) {
  const minor = isMinor(useStore((s) => s.profile)), [code, setCode] = useState(''), [bad, setBad] = useState(false), [asked, setAsked] = useState(isWaiting)
  return <>
    {note && <Card tone="flat"><p role="status" className="font-semibold">{note}</p></Card>}
    <Card>
      <h2 className="text-lg font-bold leading-snug">Fill my Kroger cart</h2>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
        <li>Sign in on Kroger's own page. We never see your password.</li>
        <li>Have a Shopper's Card, or save with your phone number? Sign in with the Kroger account it belongs to, and your savings come from Kroger. No need to give us the number.</li>
        <li>Check what we found for your list. Change it or leave things out.</li>
        <li>Tap once, and it is in your Kroger cart. You pay at Kroger.</li>
      </ol>
      {minor && <p className="mt-3 text-sm font-semibold">Do this with a parent. It is their Kroger account, and they pay.</p>}
      <Button size="lg" block className="mt-4" onClick={() => { const url = signInUrl(); setAsked(true); go(url) }}>Sign in to Kroger</Button>
      <LinkButton to="/shopping" block variant="ghost" className="mt-2">Skip, I will use my list</LinkButton>
      <Why label="What Kroger and we see">We ask Kroger for one thing: to add to your cart. We can not see your orders, your cart or your card, and we can not buy anything. Our server passes on your ZIP code, your store and the names of the foods, and saves none of it. Nothing about your body or your plan is sent.</Why>
    </Card>
    {asked && <Card>
      <h2 className="font-bold">Signed in, but still here?</h2>
      <p className="mt-1 text-sm text-muted">Sometimes Kroger opens in your browser and not in the app. Tap "Copy my code" there and paste it here.</p>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (takeCode(code)) { toast('You are signed in to Kroger.'); onIn() } else setBad(true) }}>
        <input aria-label="Code from the browser" autoComplete="off" className={inputCls} value={code} onChange={(e) => { setCode(e.target.value); setBad(false) }} /><Button type="submit" disabled={!code.trim()}>Use it</Button>
      </form>
      {bad && <p role="alert" className="mt-2 text-sm font-semibold text-danger">That code does not work here. Tap "Sign in to Kroger" and try once more.</p>}
    </Card>}
  </>
}
/** This browser did not ask for the key, so it is only shown to take along. */
function CopyCode({ code }: { code: string }) {
  const [ok, setOk] = useState<boolean>()
  return (
    <Card>
      <h2 className="text-lg font-bold">Almost there</h2>
      <p className="mt-1 text-sm">Did you start this in the Muscle App on your home screen? Copy your code, go back to the app and paste it there.</p>
      <Button size="lg" block className="mt-4" onClick={() => void navigator.clipboard.writeText(code).then(() => setOk(true), () => setOk(false))}>{ok ? 'Copied' : 'Copy my code'}</Button>
      {ok === false && <textarea readOnly aria-label="Your code" className={cx(inputCls, 'mt-3 h-28 py-2 text-xs')} value={code} onFocus={(e) => e.target.select()} />}
      <p className="mt-3 text-sm font-semibold">Did someone send you a link to this page, or ask for this code? Close it. The code lets others add to your Kroger cart.</p>
    </Card>
  )
}

function Review({ store, mode, onSignIn }: { store: Shop; mode: Mode; onSignIn: () => void }) {
  const { food, setFood, profile, units } = useStore(), lib = useLibrary(), nav = useNavigate()
  const all = useMemo(() => eatersFor(profile, food), [profile, food]), one = useMemo(() => (lib ? pieceGrams(lib.meals) : undefined), [lib])
  // the list as it was when they came here. What most kitchens have at home stays out, as on the list itself
  const [open] = useState(() => toBuy(food).filter((x) => !(x.plan && AT_HOME.test(x.name))))
  const [lines, setLines] = useState<Line[]>(), [pick, setPick] = useState<string>(), [state, setState] = useState<'' | 'busy' | 'no' | 'unsure' | 'later'>(''), [went, setWent] = useState<string[]>()
  const started = useRef(false)
  const load = async (only?: Line[]) => {
    const items = only ? open.filter((x) => only.some((l) => l.id === x.id)) : open
    const found = items.length ? await findProducts(items.map((x) => wordFor(food.kroger, x.name)), store.id, mode) : []
    const next = items.map((x, i) => lineFor(x, found[i], all, food.kroger, one?.get(x.name.toLowerCase())))
    setLines((l) => (only && l ? l.map((y) => next.find((z) => z.id === y.id) ?? y) : next))
  }
  useEffect(() => { if (!lib || started.current) return; started.current = true; void load() })
  const patch = (id: string, p: Partial<Line>) => setLines((l) => l?.map((x) => (x.id === id ? { ...x, ...p } : x)))
  const send = async () => {
    if (!lines) return
    setState('busy')
    const want = lines.filter((l) => l.on && l.upc), done: string[] = []
    // Kroger takes 50 things at a time
    for (let i = 0; i < want.length; i += 50) {
      const part = want.slice(i, i + 50), out = await addToCart(cartOf(part), mode)
      if (out === 'yes') { done.push(...part.map((l) => l.id)); setFood((f) => afterSending(f, part)); setLines((l) => l?.map((x) => (part.some((y) => y.id === x.id) ? { ...x, on: false, again: true } : x))); continue }
      if (out === 'signin' && !done.length) return onSignIn()
      setState(out === 'unsure' ? 'unsure' : out === 'no' ? 'no' : 'later')
      return
    }
    setState(''); setWent(done)
  }

  if (!open.length) return <Card><h2 className="font-bold">Your list is empty</h2><p className="mt-1 text-sm text-muted">Add something to your shopping list first, or make a meal plan.</p><LinkButton to="/shopping" block className="mt-3">Shopping list</LinkButton></Card>
  if (went) return (
    <Card tone="hero">
      <h2 role="status" className="text-xl font-extrabold">{went.length} {went.length === 1 ? 'thing is' : 'things are'} in your Kroger cart</h2>
      <p className="mt-1 text-sm">Nothing is ordered yet. Look over your cart at Kroger, pick a time and pay there.</p>
      <a href={CART} target="_blank" rel="noopener noreferrer" className="mt-4 flex min-h-13 w-full items-center justify-center rounded-2xl bg-accent px-5 font-bold text-accent-ink">Open my Kroger cart</a>
      <Button block variant="secondary" className="mt-2" onClick={() => { setFood((f) => tickOff(f, went)); toast('Ticked off your list.'); nav('/shopping') }}>Tick them off my list</Button>
      <Button block variant="ghost" className="mt-2" onClick={() => setWent(undefined)}>Back to what we found</Button>
    </Card>
  )
  if (!lines) return <Card><p role="status" className="font-semibold">Looking for {open.length} {open.length === 1 ? 'thing' : 'things'} at {store.name}...</p></Card>

  const cart = lines.filter((l) => l.on && l.upc), sum = cart.reduce((a, l) => a + (costs(chosen(l)!) ?? 0) * l.n, 0), noPrice = cart.some((l) => costs(chosen(l)!) === undefined), lost = lines.filter((l) => l.found === null), line = lines.find((l) => l.id === pick)
  return <>
    {lines.some((l) => l.again) && <Card tone="flat"><p className="text-sm font-semibold">Some of these went to your Kroger cart in the last 3 days, so they are off. Turn one on to add it again.</p></Card>}
    {lost.length > 0 && <Card tone="flat"><p role="alert" className="font-semibold">Kroger did not answer for {lost.length} {lost.length === 1 ? 'thing' : 'things'}.</p><Button size="sm" className="mt-2" variant="secondary" onClick={() => void load(lost)}>Try again</Button></Card>}
    <Card className="py-2!">
      <ul aria-label="What we found" className="divide-y divide-line">{lines.map((l) => <Found key={l.id} l={l} need={shopText(open.find((x) => x.id === l.id)!, units)} bad={chosen(l) ? against(chosen(l)!, all) : []} onChange={(p) => patch(l.id, p)} onPick={() => setPick(l.id)} />)}</ul>
    </Card>
    <Card>
      <p className="font-bold">{cart.length} of {lines.length} {lines.length === 1 ? 'thing' : 'things'}, about {cents(sum)}</p>
      <p className="mt-1 text-sm text-muted">Before tax and fees{noPrice && ', and without the ones that show no price'}. Prices can change until you pay. We only read names, so check each label at Kroger, also for allergies.</p>
      {state === 'no' && <p role="alert" className="mt-2 text-sm font-semibold text-danger">Kroger did not take these. Leave some out or pick other ones, and try again.</p>}
      {state === 'later' && <p role="alert" className="mt-2 text-sm font-semibold text-danger">Kroger is busy, so these are not in your cart yet. Try again in a minute.</p>}
      {state === 'unsure' && <div role="alert" className="mt-2 text-sm font-semibold"><p>We lost the connection and do not know if it arrived. Look in your Kroger cart before you add it again.</p><a href={CART} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center text-accent underline">Open my Kroger cart</a></div>}
      <Button size="lg" block className="mt-3" disabled={!cart.length || state === 'busy'} onClick={() => void send()}>{state === 'busy' ? 'Adding' : state === 'unsure' ? 'It is not there, add it again' : 'Add to my Kroger cart'}</Button>
      <LinkButton to="/shopping" block variant="ghost" className="mt-2">Skip, I will use my list</LinkButton>
    </Card>
    {line && <Others line={line} store={store} mode={mode} bad={(x) => against(x, all)} onClose={() => setPick(undefined)} onTake={(x, found, word) => {
      const item = open.find((y) => y.id === line.id)!
      if (found !== line.found) setFood((f) => keepPick(f, line.name, x.upc, word))
      patch(line.id, { found, upc: x.upc, on: true, n: packsFor(item, x.size, one?.get(item.name.toLowerCase())) }); setPick(undefined)
    }} />}
  </>
}

function Found({ l, need, bad, onChange, onPick }: { l: Line; need?: string; bad: string[]; onChange: (p: Partial<Line>) => void; onPick: () => void }) {
  const x = chosen(l)
  return (
    <li className="py-3">
      <div className="flex items-start gap-3">
        <button role="checkbox" aria-checked={l.on && !!x} aria-label={`Buy ${l.name}`} disabled={!x} onClick={() => onChange({ on: !l.on })} className="flex size-11 shrink-0 items-center justify-center disabled:opacity-30"><span className={cx('flex size-7 items-center justify-center rounded-lg border-2', l.on && x ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface2')}>{l.on && x && <Icon name="check" size={16} />}</span></button>
        <div className={cx('min-w-0 flex-1', !(l.on && x) && 'text-muted')}>
          <p className="text-sm text-muted">{l.name}{need && `, ${need}`}</p>
          {x ? <><p className="break-words font-semibold">{x.name}</p><p className="font-semibold"><Price x={x} />{x.size && <span className="ml-2 text-sm font-normal text-muted">{x.size}</span>}</p>{x.out && <p className="text-sm font-semibold">Out of stock right now</p>}<Bad list={bad} /></>
            : <p className="font-semibold">{l.found === null ? 'No answer yet' : l.found.length ? 'Pick the right one yourself' : 'Nothing found'}</p>}
        </div>
        <Picture x={x} />
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 pl-14">
        <Button size="sm" variant="secondary" aria-label={`${x ? 'Change' : 'Search'} ${l.name}`} onClick={onPick}>{x ? 'Change' : 'Search'}</Button>
        {x && l.on && <div role="group" aria-label={`How many ${l.name}`} className="flex items-center gap-2"><IconButton icon="minus" label={`Fewer ${l.name}`} disabled={l.n <= 1} onClick={() => onChange({ n: l.n - 1 })} /><span aria-live="polite" className="min-w-6 text-center font-semibold tabular-nums">{l.n}</span><IconButton icon="plus" label={`More ${l.name}`} disabled={l.n >= MAX_PACKS} onClick={() => onChange({ n: l.n + 1 })} /></div>}
      </div>
    </li>
  )
}
/** The other products for one thing, and a search in their own words that starts while they type. */
function Others({ line, store, mode, bad, onClose, onTake }: { line: Line; store: Shop; mode: Mode; bad: (x: Product) => string[]; onClose: () => void; onTake: (x: Product, found: Product[], word: string) => void }) {
  return <Sheet title={line.name} onClose={onClose}><KrogerSearch word={line.word} first={line.found} store={store} mode={mode} now={line.upc} bad={bad} onTake={onTake} /></Sheet>
}
