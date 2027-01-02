import { hasBack, STEP } from '../lib/simple'
import { toast } from '../lib/toast'
import { useMemo, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Empty, Fold } from '../components/Simple'
import { DishCard, DishGrid, DishSheet, Picture, useLibrary } from '../components/Dish'
import { Button, Card, Chip, Field, IconButton, LinkButton, Screen, SectionTitle, inputCls } from '../components/ui'
import { newId, toggleHidden, toggleLike } from '../lib/food'
import { GROUPS, columns, isGroup, type Group } from '../lib/mealgroups'
import { EFFORT, SIZE, ideaHelp, mealFor, pickMeals, shakeFor, type Effort, type Filter } from '../lib/library'
import { shakeList, type ShakeItem } from '../lib/shakelist'
import { useEat } from '../lib/useEat'
import { warnAbout } from '../lib/ownfood'
import { isMinor } from '../lib/shakes'
import type { Profile } from '../lib/types'
import { ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

export default function Meals() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <All p={profile} /> : <Navigate to="/quiz" replace />
}
const PAGE = 12
const many = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`
function All({ p }: { p: Profile }) {
  const { food, setFood } = useStore()
  const lib = useLibrary(), nav = useNavigate()
  const [params] = useSearchParams()
  const [f, setF] = useState<Filter>({})
  /** One column on its own, or all of them next to each other. */
  const want = params.get('kind') ?? params.get('size'), [group, setGroup] = useState<Group | undefined>(isGroup(want) ? want : undefined)
  /** Shakes are a group of their own. A search or Favorites without a group looks in both. */
  const [shakes, setShakes] = useState(params.get('size') === 'shake')
  const [n, setN] = useState(PAGE), [more, setMore] = useState<Partial<Record<Group, number>>>({})
  const [gone, setGone] = useState<{ id: string; name: string; liked: boolean }>()
  const hide = isMinor(p) || !!food.hideNumbers
  const { likes, hidden, ideas, prices, money } = food
  const [first] = useState(likes) // a new star moves a meal up next time, not under their thumb
  const list = useMemo(() => (lib ? pickMeals(lib.meals, p, { likes: f.liked ? likes : first, hidden, ideas, prices, money }, f) : []), [lib, p, likes, first, hidden, ideas, prices, money, f])
  const best = useEat(p).pick.id
  const [wide, setWide] = useState(false)
  const both = !group && !f.size && !f.effort && (!!f.q?.trim() || !!f.liked)
  const drinks = useMemo(() => (shakes || both ? shakeList(p, food, lib?.shakes ?? [], best, { likes: f.liked ? likes : first, hidden }, f) : []), [shakes, both, p, food, lib, best, likes, first, hidden, f])
  const meals = shakes ? [] : list
  const cols = useMemo(() => columns(meals), [meals]), alone = group && cols[group], total = alone ? alone.length : meals.length, off = (m: { id: string; name: string }) => setGone({ id: m.id, name: m.name, liked: likes.includes(m.id) })
  const asked = lib?.meals.find((m) => m.id === params.get('r')), drink = lib?.shakes.find((s) => s.id === params.get('r'))
  // the way this person can have it. A saved link to one that no longer fits still opens, with the warning on it
  const open = asked ? mealFor(asked, p) ?? asked : drink && shakeFor(drink, p)
  // Back from the shake builder ends up at the shakes again
  const openShake = (x: ShakeItem) => { if (!x.recipe) nav('/meals?size=shake', { replace: true }); nav(x.recipe ? x.to : `${x.to}&back=1`) }
  const put = (x: Filter) => { setF((y) => ({ ...y, ...x })); setN(PAGE); setMore({}) }
  const close = () => (hasBack() ? nav(-1) : nav('/meals', { replace: true }))
  const row = 'flex flex-wrap gap-2'
  // the simple layout: pick a kind first, then see its meals
  const home = STEP.parts && !group && !shakes && !wide && !f.q?.trim() && !f.liked && !f.effort && !f.size
  const start = () => { setGroup(undefined); setShakes(false); setWide(false); setF({}); setN(PAGE); window.scrollTo(0, 0) }
  const kinds = home ? (Object.keys(GROUPS) as Group[]).filter((k) => cols[k].length) : []
  // each kind shows a meal of its own, even when one stands in two of them
  const faces = new Map<Group, (typeof meals)[number]>()
  for (const k of kinds) faces.set(k, cols[k].find((m) => m.pic && ![...faces.values()].includes(m)) ?? cols[k][0])
  const tile = 'overflow-hidden rounded-2xl border border-line bg-surface text-left active:scale-[.97]'
  const filters = <>
        {!shakes && <><div className={row} role="group" aria-label="How hard to make">{(Object.keys(EFFORT) as Effort[]).map((k) => <Chip key={k} on={f.effort === k} onClick={() => put({ effort: f.effort === k ? undefined : k })}>{EFFORT[k].label}</Chip>)}</div>
        <p className="text-sm text-muted">{f.effort ? `${EFFORT[f.effort].label}: ${EFFORT[f.effort].hint}.` : 'Pre-made comes ready, with no cooking. Easy takes up to 15 minutes, medium up to 35, and hard longer.'}</p></>}
        </>
  const only = <div className={row} role="group" aria-label="Show only"><Chip on={!!f.liked} onClick={() => put({ liked: !f.liked })}>Favorites</Chip>{!shakes && <Chip on={f.size === 'large'} onClick={() => put({ size: f.size ? undefined : 'large' })}>{SIZE.large}</Chip>}</div>
  return (
    <Screen title={STEP.parts && group ? GROUPS[group] : STEP.parts && shakes ? 'Shakes' : 'Meals'} subtitle={home ? 'Pick a kind, or search' : 'Tap one for the whole recipe'} action={STEP.parts && !home ? <Button size="sm" variant="secondary" icon="back" onClick={start}>All kinds</Button> : <LinkButton to="/eat?part=meals" size="sm" icon="back">Eat</LinkButton>}>
      <input type="search" aria-label="Search meals" placeholder="Search, for example chicken or Mexican" className={inputCls} value={f.q ?? ''} onChange={(e) => put({ q: e.target.value })} />
      {(home || !STEP.parts) && <LinkButton to="/make" block icon="eat">Make a meal from what I have</LinkButton>}
      {STEP.parts ? home ? (
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="What kind">
          {kinds.map((k) => <button key={k} type="button" className={tile} onClick={() => { setGroup(k); setN(PAGE); window.scrollTo(0, 0) }}><Picture d={faces.get(k)!} className="aspect-[5/2]!" /><span className="block px-3 py-2"><span className="block font-bold">{GROUPS[k]}</span><span className="block text-xs text-muted">{cols[k].length} meals</span></span></button>)}
        </div>
      ) : !both && <Fold title="Filter" note={[f.effort && EFFORT[f.effort].label, f.liked && 'Favorites', f.size && SIZE.large].filter(Boolean).join(', ') || 'Time to make, favorites, size'} keep="meals-filter">{filters}{only}</Fold> : <div className="space-y-3">
        {filters}
        <div className={row} role="group" aria-label="What kind">{(Object.keys(GROUPS) as Group[]).map((k) => <Chip key={k} on={!shakes && group === k} onClick={() => { setShakes(false); setGroup(!shakes && group === k ? undefined : k); put({}) }}>{GROUPS[k]}</Chip>)}<Chip on={shakes} onClick={() => { setShakes(!shakes); setGroup(undefined); put({ size: undefined, effort: undefined }) }}>Shakes</Chip></div>
        {only}
      </div>}
      {home && <div className="grid grid-cols-2 gap-2"><Button variant="secondary" icon="bolt" onClick={() => { setShakes(true); window.scrollTo(0, 0) }}>Shakes</Button><Button variant="secondary" icon="star" onClick={() => put({ liked: true })}>Favorites</Button><Button variant="ghost" className="col-span-2" onClick={() => { setWide(true); window.scrollTo(0, 0) }}>See all meals side by side</Button></div>}
      {(!home || !lib) && <p role="status" className="text-sm font-semibold">{!lib ? 'Loading meals.' : shakes ? many(drinks.length, 'shake') : `${many(total, 'meal')}${drinks.length ? ` and ${many(drinks.length, 'shake')}` : ''}`}</p>}
      {gone && <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface2 px-3 text-sm"><p className="min-w-0 flex-1 py-2">{gone.name} is off this list.</p><Button size="sm" variant="ghost" onClick={() => { setFood((x) => (gone.liked ? toggleLike(x, gone.id) : toggleHidden(x, gone.id))); setGone(undefined) }}>Undo</Button></div>}
      {alone && alone.length > 0 && <section aria-label={GROUPS[group]}><DishGrid label={GROUPS[group]}>{alone.slice(0, n).map((m) => <DishCard key={m.id} d={m} hide={hide} onOpen={() => nav(`/meals?r=${m.id}`)} onHide={() => off(m)} />)}</DishGrid></section>}
      {alone && alone.length > n && <Button block variant="secondary" onClick={() => setN(n + PAGE)}>Show more</Button>}
      {!home && !alone && meals.length > 0 && (
        <>
          <p className="text-sm text-muted">Every column is from A to Z. Swipe sideways for the next one, or tap its name above.</p>
          <div tabIndex={0} role="region" aria-label="Meals by column" className="-mx-4 overflow-x-auto overscroll-x-contain px-4 pb-2">
            <div className="flex items-start gap-3">{(Object.keys(GROUPS) as Group[]).filter((k) => cols[k].length).map((k) => (
              <section key={k} aria-label={GROUPS[k]} className="w-40 shrink-0">
                <h2 className="mb-2 flex items-baseline justify-between gap-2 rounded-xl bg-surface2 px-3 py-2 font-bold">{GROUPS[k]}<span className="text-sm font-normal text-muted">{cols[k].length}</span></h2>
                <ul aria-label={GROUPS[k]} className="grid gap-3">{cols[k].slice(0, more[k] ?? PAGE).map((m) => <DishCard key={m.id} d={m} hide={hide} onOpen={() => nav(`/meals?r=${m.id}`)} onHide={() => off(m)} />)}</ul>
                {cols[k].length > (more[k] ?? PAGE) && <Button size="sm" block variant="secondary" className="mt-3" aria-label={`Show more: ${GROUPS[k]}`} onClick={() => setMore((x) => ({ ...x, [k]: (x[k] ?? PAGE) + PAGE * 2 }))}>Show more</Button>}
              </section>
            ))}</div>
          </div>
        </>
      )}
      {drinks.length > 0 && <section aria-label="Shakes">{!shakes && <SectionTitle>Shakes</SectionTitle>}<DishGrid label="Shakes">{drinks.map((x) => <DishCard key={x.id} d={{ ...x, pic: x.recipe?.pic }} hide={hide} onOpen={() => openShake(x)} onHide={() => setGone({ id: x.id, name: x.name, liked: likes.includes(x.id) })} />)}</DishGrid></section>}
      {STEP.parts && lib && !total && !drinks.length && f.liked && !likes.length && <Empty icon="star" text="Tap the star on a meal or a shake to keep it here."><Button variant="primary" onClick={start}>Look at the meals</Button></Empty>}
      {lib && !total && !drinks.length && !(STEP.parts && f.liked && !likes.length) && <Card><p className="text-sm">{f.liked && !likes.length ? 'Tap the star on a meal or a shake to keep it here.' : 'Nothing fits all of that. Try one thing less.'}</p></Card>}
      {!STEP.parts ? <Other p={p} onLook={(q) => { setShakes(false); setGroup(undefined); setF({ q }); setN(PAGE); window.scrollTo({ top: 0 }) }} /> : home && <Fold title="I made something else" note="Tell us, and we show meals like it" icon="edit" keep="meals-other"><Other p={p} onLook={(q) => { setShakes(false); setGroup(undefined); setF({ q }); setN(PAGE); window.scrollTo({ top: 0 }) }} /></Fold>}
      {hidden.length > 0 && <Button variant="ghost" size="sm" onClick={() => setFood((x) => ({ ...x, hidden: [] }))}>Show the {hidden.length} hidden again</Button>}
      {open && <DishSheet key={open.id} d={open} p={p} date={ymd(new Date())} hide={hide} onClose={close} />}
    </Screen>
  )
}

/** "Other": what they made or the theme they like. It stays on the phone and changes which meals come first. */
function Other({ p, onLook }: { p: Profile; onLook: (q: string) => void }) {
  const { food, setFood } = useStore()
  const [text, setText] = useState('')
  const [said, setSaid] = useState<{ text: string; help: string }>()
  const save = () => {
    const t = text.replace(/\s+/g, ' ').trim().slice(0, 200), warn = warnAbout(t, p)
    if (t.length < 3) return
    if (warn) return setSaid({ text: '', help: warn })
    setFood((f) => ({ ...f, ideas: [{ id: newId(), text: t, at: Date.now() }, ...f.ideas.filter((x) => x.text !== t)].slice(0, 50) }))
    setSaid({ text: t, help: ideaHelp(t) }); setText('')
    toast(`Saved. Here are meals like ${t.slice(0, 40)}.`); onLook(t)
  }
  return (
    <Card>
      <h2 className="font-bold">Other: made something else?</h2>
      <form className="mt-2 space-y-3" onSubmit={(e) => { e.preventDefault(); save() }}>
        <Field label="Type what you added, or the theme you made" hint="It stays on this phone, and we show meals like it first."><input className={inputCls} value={text} maxLength={200} placeholder="For example taco night, or eggs with salsa" onChange={(e) => setText(e.target.value)} /></Field>
        <Button type="submit" block disabled={text.trim().length < 3}>Save</Button>
      </form>
      {said && <div role="status" className="mt-3 rounded-2xl bg-surface2 p-3 text-sm"><p>{said.help}</p>{said.text && <Button size="sm" variant="ghost" onClick={() => onLook(said.text)}>Show meals like it</Button>}</div>}
      {food.ideas.length > 0 && <ul className="mt-3 divide-y divide-line text-sm">{food.ideas.slice(0, 6).map((x) => <li key={x.id} className="flex items-center gap-2"><button className="min-h-11 min-w-0 flex-1 break-words text-left" onClick={() => onLook(x.text)}>{x.text}</button><IconButton icon="x" label={`Delete ${x.text}`} onClick={() => setFood((f) => ({ ...f, ideas: f.ideas.filter((y) => y.id !== x.id) }))} /></li>)}</ul>}
    </Card>
  )
}
