import { avoidText, blockedBy, hasAllergy, listed, togetherNotes } from '../lib/allergens'
import { DIET_NAME, dietBlocks, dietText, EATS, hasDiet, isVegan } from '../lib/diet'
import type { Food } from '../data/foods'
import type { Profile } from '../lib/types'
import { toast } from '../lib/toast'
import { useStore } from '../store'
import { Button, Card, LinkButton, Why } from './ui'

/** "May have milk." under anything they can still find or scan. Shows nothing when it looks fine. */
export function AllergyNote({ text, tags }: { text: string; tags?: readonly string[] }) {
  const p = useStore((s) => s.profile), bad = blockedBy(text, p, tags), not = dietBlocks(text, p, tags)
  return bad.length || not.length ? <>
    {bad.length > 0 && <span className="block text-sm font-semibold text-danger">May have {listed(bad)}. Check the label.</span>}
    {not.length > 0 && p.eats && p.eats !== 'all' && <span className="block text-sm font-semibold">Not {DIET_NAME[p.eats]}: it has {listed(not)}.</span>}
  </> : null
}
/** The same for a food, and an honest line when nobody typed in the allergens of a scanned product. */
export function FoodAllergy({ food, scanned }: { food: Food; scanned?: boolean }) {
  const { profile: p, food: saved } = useStore()
  if (!hasAllergy(p) && !hasDiet(p)) return null
  const r = saved.recipes.find((x) => x.id === food.id), text = r ? `${r.name} ; ${r.items.map((i) => i.name).join(' ; ')}` : food.name
  if (blockedBy(text, p, food.has).length) return <AllergyNote text={text} tags={food.has} />
  if (dietBlocks(text, p, food.has).length) return <AllergyNote text={text} tags={food.has} />
  return hasAllergy(p) && scanned && food.code ? <span className="block text-sm font-semibold">{food.has?.length ? 'We did not find your allergens in the data, but volunteers typed it in. Read the label.' : 'Its allergens are not listed here. Read the label.'}</span> : null
}

/** Asked once of people who were here before the question existed. */
export function AllergyAsk({ p }: { p: Partial<Profile> }) {
  const set = useStore((s) => s.setAnswer)
  if (p.allergies !== undefined) return null
  return (
    <Card>
      <h2 className="font-bold">Do you have any food allergies?</h2>
      <p className="mt-1 text-sm text-muted">We leave them out of every shake, meal and tip, and pick something else for you.</p>
      <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2"><LinkButton to="/quiz?edit=allergies" variant="primary" size="sm">Yes, pick them</LinkButton><Button size="sm" variant="secondary" onClick={() => set('allergies', [])}>No allergies</Button></div>
    </Card>
  )
}
/** What we leave out, on the Eat tab. */
export function AllergyInfo({ p }: { p: Partial<Profile> }) {
  if (!hasAllergy(p)) return null
  const notes = togetherNotes(p)
  return (
    <Card>
      <div className="flex items-start justify-between gap-2"><h2 className="font-bold">Your allergies</h2><LinkButton to="/quiz?edit=allergies" size="sm">Change</LinkButton></div>
      <p className="mt-1 text-sm">We leave out {avoidText(p)}. Recipes and labels change, so always read the label.</p>
      <Why label="How this works">We look at the words in every food, ingredient and recipe, and leave it out when it may have one of yours. We can not see how something was made, or if it touched another food in the kitchen. {notes.join(' ')} {notes.length > 0 && 'Ask your doctor what is safe for you.'}</Why>
    </Card>
  )
}

/** Asked once of people who were here before the question existed. The old quiz sent vegans to "dairy-free". */
export function EatsAsk({ p }: { p: Partial<Profile> }) {
  const set = useStore((s) => s.setAnswer)
  if (p.eats !== undefined || p.allergies === undefined) return null
  return (
    <Card>
      <h2 className="font-bold">How do you eat?</h2>
      <p className="mt-1 text-sm text-muted">New: real vegetarian and vegan meals. Every shake, meal, snack and tip follows your answer.</p>
      <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2">{EATS.map((x) => <Button key={x.value} size="sm" variant="secondary" onClick={() => { set('eats', x.value); toast(x.value === 'all' ? 'Saved. Nothing changes.' : 'Saved. Your shakes, meals and tips fit now.') }}>{x.label}</Button>)}</div>
    </Card>
  )
}
/** What we leave out because of how they eat, on the Eat tab. */
export function EatsInfo({ p }: { p: Partial<Profile> }) {
  if (!p.eats || p.eats === 'all') return null
  return (
    <Card>
      <div className="flex items-start justify-between gap-2"><h2 className="font-bold">You eat {p.eats === 'fish' ? 'fish, but no meat' : DIET_NAME[p.eats]}</h2><LinkButton to="/quiz?edit=eats" size="sm">Change</LinkButton></div>
      <p className="mt-1 text-sm">We leave out {dietText(p)}. The meals you see are made without it from the start.</p>
      {isVegan(p) && <p className="mt-2 text-sm">Plants have no vitamin B12. Look for soy milk or cereal with B12 added, and ask your doctor if you get enough.</p>}
      <Why label="How this works">We read the name and the ingredients of every food and recipe. Labels can still surprise you: some cheese is made with animal rennet, and some bread has milk or egg in it. Beans, lentils, tofu and soy milk bring the protein.</Why>
    </Card>
  )
}
