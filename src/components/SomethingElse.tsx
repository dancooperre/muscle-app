import { useState } from 'react'
import type { Food } from '../data/foods'
import { eatFood } from '../lib/again'
import { saveProduct } from '../lib/food'
import { searchFoods } from '../lib/foods'
import { overWith } from '../lib/madeshake'
import { recipeFood } from '../lib/recipe'
import { ONES, badNumbers, guessOne, looksLike, somethingFood } from '../lib/something'
import { teenLook } from '../lib/teenscan'
import type { Profile } from '../lib/types'
import { useStore } from '../store'
import { AllergyNote, FoodAllergy } from './Allergy'
import { FoodPieces } from './HowMany'
import { ScanSheet } from './ScanFood'
import { Sheet, kcalLine } from './food'
import { Button, Card, Chip, Field, SectionTitle, inputCls } from './ui'

const num = (t: string) => (t.trim() ? Number(t.replace(',', '.')) : undefined)

/** A snack or dessert that is not on our list: find it, scan it, or type what it was. Then how much, and it is on the day. */
export default function SomethingElse({ first, sweet, p, date, hide, onClose, onAdded }: { first: string; /** they were looking at desserts */ sweet: boolean; p: Profile; date: string; hide: boolean; onClose: () => void; onAdded: (f: Food) => void }) {
  const { food, setFood, units } = useStore(), minor = p.age < 18
  const [text, setText] = useState(first), [scan, setScan] = useState(false), [no, setNo] = useState<string>()
  const [one, setOne] = useState<string>(), [kcal, setKcal] = useState(''), [protein, setProtein] = useState('')
  const [got, setGot] = useState<{ food: Food; mine: boolean }>(), [grams, setGrams] = useState(0)
  const name = text.trim(), list = searchFoods(name, p, [...food.recipes.map(recipeFood), ...food.products], 5), like = name.length > 1 ? looksLike(name, p) : undefined
  const word = one ?? guessOne(name), words = ONES.includes(word as never) ? ONES : [word, ...ONES]
  const k = num(kcal), pr = num(protein), wrong = badNumbers(k, pr)
  const pick = (f: Food, mine = false) => {
    const stop = minor ? teenLook(f, p).stop : undefined
    setScan(false); setNo(stop ? `${f.name}: ${stop}` : undefined)
    if (!stop) { setGot({ food: f, mine }); setGrams(food.usual[f.id] ?? f.grams) }
  }
  const type = (v: string) => { setText(v); setOne(undefined); setNo(undefined) }
  const over = got && overWith(food, date, got.food, grams, p)
  if (scan) return <ScanSheet hide={hide} onClose={() => setScan(false)} onFood={(f) => pick(f)} />
  if (got) return (
    <Sheet title={got.food.name} onClose={() => setGot(undefined)}>
      <FoodAllergy food={got.food} scanned />
      <Card><FoodPieces food={got.food} grams={grams} hide={hide} onGrams={setGrams} />{over && <p role="status" className="mt-3 text-sm font-semibold">{over}</p>}</Card>
      <Button block icon="check" onClick={() => { setFood((s) => eatFood(got.mine ? saveProduct(s, got.food) : s, date, got.food, grams, p, units, true)); onAdded(got.food) }}>Add to today</Button>
      <p className="text-sm text-muted">Next time it is at the top of the list, ready to add with a tap.</p>
    </Sheet>
  )
  return (
    <Sheet title="Add something else" onClose={onClose}>
      <Card>
        <Field label="What did you have?"><input autoFocus={!first} className={inputCls} value={text} maxLength={60} placeholder="For example lemon cake" autoComplete="off" onChange={(e) => type(e.target.value)} /></Field>
        {list.length > 0 && <><p className="mt-3 text-sm font-semibold">Is it one of these?</p>
          <ul className="divide-y divide-line">{list.map((f) => <li key={f.id}><button className="min-h-14 w-full py-2 text-left" onClick={() => pick(f)}><span className="block break-words font-semibold">{f.name}</span><span className="block text-sm text-muted">{f.portion}{!hide && `, ${kcalLine(f, f.grams)}`}</span><FoodAllergy food={f} /></button></li>)}</ul></>}
        <Button block variant="secondary" className="mt-3" icon="barcode" onClick={() => setScan(true)}>Scan it or photograph the label</Button>
        {no && <p role="status" className="mt-3 text-sm font-semibold">{no}</p>}
      </Card>
      {name.length > 1 && (
        <form aria-label="Your own" onSubmit={(e) => { e.preventDefault(); if (!wrong) pick(somethingFood(name, word, hide ? undefined : k, hide ? undefined : pr, sweet), true) }}>
          <SectionTitle>{list.length ? 'None of these? Add your own' : 'Add your own'}</SectionTitle>
          <Card>
            <p className="break-words font-bold">{name}</p>
            <AllergyNote text={name} />
            <p className="mt-3 text-sm font-semibold" id="one-is">What is one of them?</p>
            <div role="group" aria-labelledby="one-is" className="mt-2 flex flex-wrap gap-2">{words.map((w) => <Chip key={w} on={word === w} onClick={() => setOne(w)} type="button">{w}</Chip>)}</div>
            {!hide && <>
              {like && <div className="mt-4 rounded-2xl bg-surface2 p-3"><p className="text-sm">It looks like our {like.food.name.toLowerCase()}. One {like.one} of that is about <b>{like.kcal.toLocaleString()} kcal and {like.protein} g protein</b>.</p><Button size="sm" variant="secondary" type="button" className="mt-2" onClick={() => { setKcal(String(like.kcal)); setProtein(String(like.protein)); setOne(like.one) }}>Use this estimate</Button></div>}
              <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-3">
                <Field label={`Calories in one ${word}`}><input inputMode="decimal" className={inputCls} value={kcal} maxLength={6} onChange={(e) => setKcal(e.target.value)} /></Field>
                <Field label="Protein in grams"><input inputMode="decimal" className={inputCls} value={protein} maxLength={5} onChange={(e) => setProtein(e.target.value)} /></Field>
              </div>
              <p className={wrong ? 'mt-2 text-sm font-semibold' : 'mt-2 text-sm text-muted'} role={wrong ? 'status' : undefined}>{wrong ?? 'Do not know? Leave them empty. It goes on your list, and the calories are not counted.'}</p>
            </>}
            <Button type="submit" block className="mt-4" disabled={!!wrong}>Next: how much</Button>
          </Card>
        </form>
      )}
      <p className="text-xs text-muted">What you type stays on this phone.</p>
    </Sheet>
  )
}
