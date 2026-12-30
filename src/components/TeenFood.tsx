import { useState } from 'react'
import type { Food } from '../data/foods'
import { hasAllergy, listed } from '../lib/allergens'
import { eatFood } from '../lib/again'
import { addShopping, saveProduct } from '../lib/food'
import { isLiquid } from '../lib/foods'
import { overWith } from '../lib/madeshake'
import { labelAllergens, teenLook } from '../lib/teenscan'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { useStore } from '../store'
import { FoodAllergy } from './Allergy'
import { Sheet } from './food'
import { NumbersForm, OffCredit } from './FoodSheet'
import HowMuch from './HowMuch'
import { Badge, Button, Card } from './ui'
import UseInShakes from './UseInShakes'

/** A scanned food for people under 18: allergens and plain words, never calories or a score. */
export default function TeenFood({ food: first, p, date, onClose }: { food: Food; p: Profile; date: string; onClose: () => void }) {
  const { food: state, setFood, units } = useStore()
  const [id, setId] = useState(first.id), [fixing, setFixing] = useState(false)
  const [grams, setGrams] = useState(state.usual[first.id] ?? first.grams)
  const f = state.products.find((x) => x.id === id) ?? first, look = teenLook(f, p), over = overWith(state, date, f, grams, p), has = labelAllergens(f)
  const done = (text: string) => { toast(text); onClose() }
  if (fixing) return <NumbersForm title="Fix the label" start={f} onClose={() => setFixing(false)} onSave={(x) => { setFood((y) => saveProduct(y, x)); setId(x.id); setFixing(false) }} />
  return (
    <Sheet title={f.name} onClose={onClose}>
      <Card tone="hero">
        {look.stop ? <><h2 className="font-bold">Not this one</h2><p className="mt-1 text-sm">{look.stop}</p></> : (
          <><h2 className="font-bold">{look.good.length ? 'Good for' : 'What it does for you'}</h2>
            {look.good.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{look.good.map((x) => <Badge key={x} tone="accent">{x[0].toUpperCase() + x.slice(1)}</Badge>)}</div>}
            <p className="mt-2 text-sm">{look.text}</p></>
        )}
      </Card>
      <Card>
        <h2 className="font-bold">Allergens</h2>
        <p className="mt-1 text-sm">{has.length ? `The label names ${listed(has)}.` : 'None are listed here. That does not mean there are none.'} Always read the label.</p>
        {hasAllergy(p) && !look.stop && <div className="mt-2"><FoodAllergy food={f} scanned /></div>}
      </Card>
      {!look.stop && (
        <Card><HowMuch food={f} grams={grams} onGrams={setGrams} />{over && <p role="status" className="mt-3 text-sm font-semibold">{over}</p>}</Card>
      )}
      {!look.stop && (
        <div className="grid gap-2">
          <Button block onClick={() => { setFood((x) => eatFood(x, date, f, grams, p, units)); done(`${f.name} added to today.${over ? ` ${over}` : ''}`) }}>{isLiquid(f) ? 'I drank this' : 'I ate this'}</Button>
          <Button block variant="secondary" onClick={() => { setFood((x) => addShopping(x, [{ name: f.name, amount: grams, unit: isLiquid(f) ? 'ml' : 'g' }])); done('On your shopping list.') }}>Shopping list</Button>
        </div>
      )}
      {!look.stop && state.products.some((x) => x.id === f.id) && <UseInShakes key={f.id} food={f} p={p} hide />}
      <Card>
        <p className="text-sm"><span className="font-semibold">Is something wrong?</span> {f.off && !f.fixed ? 'Volunteers typed this product in, so it can have mistakes.' : 'You added this one from the label.'}</p>
        <Button variant="secondary" size="sm" className="mt-3" icon="edit" onClick={() => setFixing(true)}>Fix the label</Button>
        {f.off && <OffCredit code={f.code} />}
      </Card>
    </Sheet>
  )
}
