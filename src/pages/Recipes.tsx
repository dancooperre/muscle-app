import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import qrcode from 'qrcode-generator'
import { FoodAllergy } from '../components/Allergy'
import FoodSheet from '../components/FoodSheet'
import { kcalLine, ScoreBadge, scoreWhy, Sheet } from '../components/food'
import HowMuch from '../components/HowMuch'
import Icon from '../components/Icon'
import { ScanSheet } from '../components/ScanFood'
import { Button, Card, Field, IconButton, LinkButton, Screen, inputCls } from '../components/ui'
import type { Food } from '../data/foods'
import { addEntry, addShopping, newId } from '../lib/food'
import { byId, entryFor, searchFoods } from '../lib/foods'
import { allWays } from '../lib/howmuch'
import { itemFrom, readRecipe, readShared, recipeFood, shareCode, shareText, type Recipe, type RecipeItem } from '../lib/recipe'
import type { Profile } from '../lib/types'
import { fmtAmount } from '../lib/units'
import { useEat } from '../lib/useEat'
import { isComplete, useStore } from '../store'

export default function Recipes() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <Mine p={profile} /> : <Navigate to="/quiz" replace />
}
interface Line { key: string; text: string; item?: RecipeItem; unsure: boolean }
interface Draft { id: string; name: string; serves: number; lines: Line[]; shared?: boolean }
const draftOf = (r: Recipe, shared = false): Draft => ({ id: r.id, name: r.name, serves: r.serves, shared, lines: r.items.map((item, k) => ({ key: `${r.id}-${k}`, text: item.name, item, unsure: false })) })

function Mine({ p }: { p: Profile }) {
  const { food, setFood, units } = useStore()
  const { date, hide, minor } = useEat(p)
  const at = useLocation().state as { shared?: Recipe } | null
  const [draft, setDraft] = useState<Draft | undefined>(() => (at?.shared ? draftOf(at.shared, true) : undefined))
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const [bad, setBad] = useState<string>()
  const [msg, setMsg] = useState<string>()
  const [share, setShare] = useState<Recipe>()
  const [open, setOpen] = useState<Food>()
  const read = () => {
    const got = readShared(text, newId())
    if (got) { setDraft(draftOf(got, true)); setAdding(false); setText(''); return }
    if (/MR1\./.test(text)) return setBad('This shared recipe is damaged or not complete. Ask for it again.')
    const lines = readRecipe(text, food.products)
    if (!lines.length) return setBad('No ingredients found. Put each one on its own line, like "2 eggs".')
    setDraft({ id: newId(), name: '', serves: 2, lines: lines.map((l, k) => ({ key: `n${k}`, text: l.text, unsure: l.unsure, item: l.food && itemFrom(l.food, l.grams) })) })
    setAdding(false); setText('')
  }
  if (draft) return <Check draft={draft} p={p} hide={hide} onClose={() => setDraft(undefined)} onSave={(r) => { setFood((f) => ({ ...f, recipes: [r, ...f.recipes.filter((x) => x.id !== r.id)].slice(0, 200) })); setDraft(undefined); setMsg(`${r.name} is saved.`) }} />
  return (
    <Screen title="My recipes" action={<LinkButton to="/eat?part=meals" size="sm" icon="back">Eat</LinkButton>}>
      <p role="status" className="text-sm font-semibold empty:hidden">{msg}</p>
      {adding ? (
        <Card>
          <Field label="Paste the ingredients, or a shared recipe" hint="One ingredient on each line. It is read on your phone and never uploaded."><textarea rows={8} className={`${inputCls} py-3`} placeholder={'2 eggs\n1 cup oats\n200 g Greek yogurt'} value={text} onChange={(e) => { setText(e.target.value); setBad(undefined) }} /></Field>
          {bad && <p role="alert" className="mt-2 text-sm text-danger">{bad}</p>}
          <div className="mt-3 grid grid-cols-2 gap-2"><Button variant="secondary" onClick={() => setAdding(false)}>Cancel</Button><Button disabled={!text.trim()} onClick={read}>Read it</Button></div>
        </Card>
      ) : <div className="grid grid-cols-2 gap-2"><Button onClick={() => { setAdding(true); setMsg(undefined) }}>Add a recipe</Button>{minor ? <Button variant="secondary" onClick={() => setAdding(true)}>Import</Button> : <LinkButton to="/scan">Scan a recipe QR</LinkButton>}</div>}
      {food.recipes.length === 0 && !adding && <Card><p className="text-sm text-muted">Paste any recipe's ingredient list and we work out the numbers. You can share your recipes with a message or a QR code.</p></Card>}
      {food.recipes.map((r) => {
        const f = recipeFood(r)
        return (
          <Card key={r.id}>
            <div className="flex items-start justify-between gap-2"><h2 className="min-w-0 break-words font-bold">{r.name}</h2>{!minor && <ScoreBadge food={f} goal={p.goal} hide={hide} />}</div>
            <p className="mt-1 text-sm text-muted">Serves {r.serves}{!hide && `. One serving: ${kcalLine(f, f.grams)}`}</p><FoodAllergy food={f} />
            <div className="mt-3 grid grid-cols-2 gap-2">
              {!minor && <Button size="sm" onClick={() => { setFood((x) => addEntry(x, date, entryFor(f))); setMsg(`${r.name} added to today.`) }}>Add to today</Button>}
              {!minor && <Button size="sm" variant="secondary" onClick={() => setOpen(f)}>Details</Button>}
              <Button size="sm" variant="secondary" onClick={() => { setFood((x) => addShopping(x, r.items.map((i) => ({ name: i.name, amount: i.grams, unit: 'g' as const })))); setMsg('The ingredients are on your shopping list.') }}>Shop for it</Button>
              <Button size="sm" variant="secondary" onClick={() => setShare(r)}>Share</Button>
              <Button size="sm" variant="secondary" onClick={() => setDraft(draftOf(r))}>Edit</Button>
            </div>
          </Card>
        )
      })}
      {share && <Share r={share} text={shareText(share, (g) => fmtAmount(g, 'g', units))} onClose={() => setShare(undefined)} />}
      {open && <FoodSheet food={open} p={p} date={date} hide={hide} onClose={() => setOpen(undefined)} onAdded={(f) => setMsg(`${f.name} added to today.`)} />}
    </Screen>
  )
}

/** Always shown before anything is saved. */
function Check({ draft, p, hide, onSave, onClose }: { draft: Draft; p: Profile; hide: boolean; onSave: (r: Recipe) => void; onClose: () => void }) {
  const { food, setFood } = useStore()
  const [d, setD] = useState(draft)
  const [find, setFind] = useState<string>()
  const [q, setQ] = useState(''), [much, setMuch] = useState<string>(), [scan, setScan] = useState<string>() // the line that asks how much, and the one they scan for
  // a scanned product keeps its own portion, so "2 tbsp" keeps working
  const foodOf = (i: RecipeItem): Food => byId.get(i.id ?? '') ?? food.products.find((x) => x.name === i.name) ?? { ...i, id: `i${i.name}`.slice(0, 60), portion: '100 g', grams: 100 }
  const choose = (key: string, x: Food) => { setD((y) => { const l = { key, text: x.name, unsure: false, item: itemFrom(x, y.lines.find((z) => z.key === key)?.item?.grams || x.grams) }; return { ...y, lines: y.lines.some((z) => z.key === key) ? y.lines.map((z) => (z.key === key ? l : z)) : [...y.lines, l] } }); setFind(undefined); setScan(undefined); setMuch(key) }
  const put = (key: string, l: Partial<Line> | undefined) => setD((x) => ({ ...x, lines: l ? x.lines.map((y) => (y.key === key ? { ...y, ...l } : y)) : x.lines.filter((y) => y.key !== key) }))
  const items = d.lines.flatMap((l) => l.item ?? []), open = d.lines.filter((l) => !l.item).length
  const r: Recipe = { id: d.id, name: d.name.trim(), serves: d.serves, items }, f = items.length ? recipeFood(r) : undefined
  const exists = food.recipes.some((x) => x.id === d.id)
  const [sure, setSure] = useState(false)
  return (
    <Screen title={d.shared ? 'Shared recipe' : 'Check the recipe'} subtitle="Nothing is saved yet. Fix anything that looks off." action={<Button size="sm" variant="secondary" onClick={onClose}>Cancel</Button>}>
      <Card className="space-y-4">
        <Field label="Name"><input className={inputCls} maxLength={60} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></Field>
        <div className="flex items-center gap-3"><p className="flex-1 font-semibold">Serves</p><IconButton icon="minus" label="Fewer servings" disabled={d.serves <= 1} onClick={() => setD({ ...d, serves: d.serves - 1 })} /><span className="w-8 text-center font-bold tabular-nums" aria-live="polite">{d.serves}</span><IconButton icon="plus" label="More servings" disabled={d.serves >= 50} onClick={() => setD({ ...d, serves: d.serves + 1 })} /></div>
      </Card>
      {f && !hide && <Card tone="hero"><div className="flex items-start justify-between gap-2"><p className="font-bold">One serving: {kcalLine(f, f.grams)}</p><ScoreBadge food={f} goal={p.goal} /></div><p className="mt-1 text-sm text-muted">{scoreWhy(f, p.goal)}</p></Card>}
      <Card className="py-2!">
        <ul className="divide-y divide-line">
          {d.lines.map((l) => (
            <li key={l.key} className="py-3">
              <div className="flex items-start gap-2">
                <button className="min-h-11 min-w-0 flex-1 text-left" aria-expanded={find === l.key} onClick={() => { setFind(find === l.key ? undefined : l.key); setQ('') }}>
                  <span className="block break-words font-semibold">{l.item?.name ?? 'Which food is this?'}</span>
                  {(l.unsure || !l.item) && <span className="block text-sm text-muted">{l.item ? 'Our best guess for' : 'You wrote'} "{l.text}"</span>}
                </button>
                <button aria-label={`Remove ${l.item?.name ?? l.text}`} className="flex size-11 shrink-0 items-center justify-center text-muted" onClick={() => put(l.key, undefined)}><Icon name="x" size={18} /></button>
              </div>
              {l.item && find !== l.key && (much === l.key ? <div className="mt-1 rounded-2xl bg-surface2 p-3"><HowMuch label="How much goes in?" most={50000} food={foodOf(l.item)} grams={l.item.grams} onGrams={(g) => put(l.key, { item: { ...l.item!, grams: g } })} /><Button size="sm" block className="mt-3" onClick={() => setMuch(undefined)}>Done</Button></div>
                : <button className="min-h-11 w-full text-left text-sm" aria-label={`How much ${l.item.name}`} onClick={() => setMuch(l.key)}><span className="font-semibold">{allWays(foodOf(l.item), l.item.grams).slice(0, 3).join(' · ')}</span> <span className="font-semibold text-accent">Change</span></button>)}
              {find === l.key && (
                <div className="mt-2 rounded-2xl bg-surface2 p-3">
                  <Button size="sm" block variant="secondary" className="mb-2" icon="barcode" onClick={() => setScan(l.key)}>Scan a package</Button>
                  <input type="search" autoFocus aria-label="Find the food" placeholder="Find the food" className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} />
                  <ul className="mt-1 divide-y divide-line">{searchFoods(q, p, food.products, 6).map((x) => <li key={x.id}><button className="min-h-11 w-full py-2 text-left font-semibold" onClick={() => choose(l.key, x)}>{x.name}</button></li>)}</ul>
                </div>
              )}
            </li>
          ))}
        </ul>
        <Button variant="ghost" size="sm" block onClick={() => { const key = newId(); setD({ ...d, lines: [...d.lines, { key, text: 'new ingredient', unsure: true }] }); setFind(key); setQ('') }}>Add an ingredient</Button>
        <Button variant="ghost" size="sm" block icon="barcode" onClick={() => setScan(newId())}>Scan an ingredient</Button>
      </Card>
      {(open > 0 || !d.name.trim()) && <p className="text-sm text-muted">{open > 0 ? `${open} ${open === 1 ? 'line needs' : 'lines need'} a food. Tap it to pick one, or remove it.` : 'Give it a name to save it.'}</p>}
      <Button block disabled={open > 0 || !items.length || !d.name.trim()} onClick={() => onSave(r)}>Save recipe</Button>
      {exists && (sure ? <div className="grid grid-cols-2 gap-2"><Button variant="secondary" onClick={() => setSure(false)}>Keep it</Button><Button variant="danger" onClick={() => { setFood((x) => ({ ...x, recipes: x.recipes.filter((y) => y.id !== d.id) })); onClose() }}>Yes, delete</Button></div> : <Button variant="ghost" block onClick={() => setSure(true)}>Delete this recipe</Button>)}
      {scan && <ScanSheet title="Scan an ingredient" hide={hide} onClose={() => setScan(undefined)} onFood={(x) => choose(scan, x)} />}
    </Screen>
  )
}

function Share({ r, text, onClose }: { r: Recipe; text: string; onClose: () => void }) {
  const [done, setDone] = useState<string>()
  const [svg] = useState(() => { try { const q = qrcode(0, 'L'); q.addData(shareCode(r)); q.make(); return q.createDataURL(6, 24) } catch { return undefined } }) // undefined: too long for a QR code
  const send = async () => {
    try {
      if (navigator.share) await navigator.share({ title: r.name, text })
      else { await navigator.clipboard.writeText(text); setDone('Copied. Paste it into a message.') }
    } catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) setDone('That did not work. You can use the QR code instead.') }
  }
  return (
    <Sheet title={`Share ${r.name}`} onClose={onClose}>
      <p className="text-sm text-muted">Only the recipe is shared. Nothing about you, and nothing is uploaded by this app.</p>
      <Button block onClick={() => void send()}>Send as a message</Button>
      <p role="status" className="text-sm font-semibold empty:hidden">{done}</p>
      {svg ? <Card className="text-center"><img src={svg} alt={`QR code for ${r.name}`} className="mx-auto w-full max-w-72 rounded-2xl" /><p className="mt-3 text-sm text-muted">They open Eat, Quick log, Scan, and point the camera here.</p></Card> : <p className="text-sm text-muted">This recipe is too long for a QR code. Send it as a message.</p>}
    </Sheet>
  )
}
