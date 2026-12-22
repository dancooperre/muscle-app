import { useState } from 'react'
import type { Food } from '../data/foods'
import type { Ingredient } from '../data/shakes'
import { dropOwn, saveOwn } from '../lib/food'
import { fromFood, fromLabel, howItHelps, judge, type Verdict } from '../lib/ownfood'
import { canHave } from '../lib/shakes'
import type { Profile } from '../lib/types'
import { useStore } from '../store'
import { AllergyNote } from './Allergy'
import { Button, Field, IconButton, inputCls } from './ui'

interface Props { p: Profile; hide: boolean; inShake: (id: string) => boolean; onAdd: (x: Ingredient) => void; onDrop: (id: string) => void }

/** "Other": type what you put in. We look it up on the phone, say how it helps, and can use it in the shakes we suggest. */
export default function OwnIngredient({ p, hide, inShake, onAdd, onDrop }: Props) {
  const { food, setFood } = useStore()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [v, setV] = useState<Verdict>()
  const [label, setLabel] = useState<{ name: string; note?: string }>()
  const [kcal, setKcal] = useState('')
  const [protein, setProtein] = useState('')
  const [added, setAdded] = useState<Ingredient>()
  const known = added && food.mine.find((x) => x.id === added.id)
  const clear = () => { setText(''); setV(undefined); setLabel(undefined); setKcal(''); setProtein('') }
  const own = (x: Ingredient) => { setFood((f) => saveOwn(f, x)); onAdd(x); setAdded(x); clear(); setOpen(false) }
  const look = () => { const got = judge(text, p, food.products); setLabel(got?.kind === 'new' ? got : undefined); setV(got) }
  const num = (t: string) => (t.trim() ? Number(t.replace(',', '.')) : undefined)
  const help = added && howItHelps(added, p.goal)
  return (
    <div className="mt-1">
      {!open && <Button variant="ghost" size="sm" icon="edit" onClick={() => { setOpen(true); setAdded(undefined) }}>Other: type your own</Button>}
      {open && (
        <div className="rise mt-2 rounded-2xl bg-surface2 p-3">
          <form onSubmit={(e) => { e.preventDefault(); look() }}>
            <Field label="What did you add?"><input autoFocus className={inputCls} value={text} maxLength={40} placeholder="For example chia seeds" enterKeyHint="search" onChange={(e) => { setText(e.target.value); setV(undefined); setLabel(undefined) }} /></Field>
            <div className="mt-2 grid grid-cols-2 gap-2"><Button type="button" variant="secondary" onClick={() => { setOpen(false); clear() }}>Cancel</Button><Button type="submit" disabled={text.trim().length < 2}>Look it up</Button></div>
          </form>
          <div role="status">
            {v?.kind === 'no' && <p className="mt-3 text-sm font-semibold">{v.why}</p>}
            {v?.kind === 'have' && <div className="mt-3"><p className="text-sm">We have that one: {v.ing.name}.</p><Button size="sm" className="mt-2" disabled={inShake(v.ing.id)} onClick={() => { onAdd(v.ing); clear(); setOpen(false) }}>{inShake(v.ing.id) ? 'Already in your shake' : 'Add it'}</Button></div>}
            {v?.kind === 'found' && !label && <div className="mt-3"><p className="text-sm font-semibold">Is it one of these?</p><div className="mt-2 flex flex-wrap gap-2">{v.foods.map((f: Food) => <Button key={f.id} size="sm" variant="secondary" className="text-left" onClick={() => own(fromFood(f))}>{f.name}<AllergyNote text={f.name} tags={f.has} /></Button>)}<Button size="sm" variant="ghost" onClick={() => setLabel({ name: text.trim() })}>No, something else</Button></div></div>}
          </div>
          {v && v.kind !== 'no' && v.kind !== 'have' && <AllergyNote text={text} />}
          {label && (
            <form className="mt-3" onSubmit={(e) => { e.preventDefault(); own(fromLabel(label.name, { kcal: num(kcal), protein: num(protein) })) }}>
              {!hide && <><p className="text-sm">We do not know this one yet. Type the numbers for one portion from the label, or leave them empty.</p>
                <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-2">
                  <Field label="Calories"><input inputMode="decimal" className={inputCls} value={kcal} onChange={(e) => setKcal(e.target.value)} /></Field>
                  <Field label="Protein in grams"><input inputMode="decimal" className={inputCls} value={protein} onChange={(e) => setProtein(e.target.value)} /></Field>
                </div></>}
              {label.note && <p className="mt-2 text-sm text-muted">{label.note}</p>}
              <Button type="submit" block className="mt-3">Add {label.name}</Button>
            </form>
          )}
          {food.mine.length > 0 && !v && <div className="mt-3"><p className="text-sm font-semibold">Yours</p><ul>{food.mine.map((x) => <li key={x.id} className="flex items-center gap-2 text-sm"><span className="min-w-0 flex-1 break-words">{x.name}{x.usual ? ', in every shake' : ''}</span><IconButton icon="x" label={`Delete ${x.name}`} onClick={() => { onDrop(x.id); setFood((f) => dropOwn(f, x.id)) }} /></li>)}</ul></div>}
          <p className="mt-3 text-xs text-muted">What you type stays on this phone.</p>
        </div>
      )}
      {known && help && (
        <div role="status" className="rise mt-2 rounded-2xl border border-accent/60 bg-accent/10 p-3 text-sm">
          <p className="font-semibold">Added to your shake: {known.name}.</p>{!hide && !known.uncounted && <p className="mt-1 font-semibold text-accent">+{Math.round(known.kcal * (known.start ?? 1))} kcal, +{Math.round(known.protein * (known.start ?? 1) * 10) / 10} g protein</p>}<p className="mt-1">{help.text}</p>
          {help.good && canHave(known, p) && (known.usual ? <p className="mt-2 font-semibold">It is in every shake we suggest from now on.</p>
            : <div className="mt-2 grid grid-cols-2 gap-2"><Button size="sm" onClick={() => setFood((f) => saveOwn(f, { ...known, usual: true }))}>Use it in every shake</Button><Button size="sm" variant="secondary" onClick={() => setAdded(undefined)}>Just this one</Button></div>)}
        </div>
      )}
    </div>
  )
}
