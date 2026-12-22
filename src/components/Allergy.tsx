import { avoidText, blockedBy, hasAllergy, listed, togetherNotes } from '../lib/allergens'
import type { Food } from '../data/foods'
import type { Profile } from '../lib/types'
import { useStore } from '../store'
import { Button, Card, LinkButton, Why } from './ui'

/** "May have milk." under anything they can still find or scan. Shows nothing when it looks fine. */
export function AllergyNote({ text, tags }: { text: string; tags?: readonly string[] }) {
  const p = useStore((s) => s.profile), bad = blockedBy(text, p, tags)
  return bad.length ? <span className="block text-sm font-semibold text-danger">May have {listed(bad)}. Check the label.</span> : null
}
/** The same for a food, and an honest line when nobody typed in the allergens of a scanned product. */
export function FoodAllergy({ food, scanned }: { food: Food; scanned?: boolean }) {
  const { profile: p, food: saved } = useStore()
  if (!hasAllergy(p)) return null
  const r = saved.recipes.find((x) => x.id === food.id), text = r ? `${r.name} ; ${r.items.map((i) => i.name).join(' ; ')}` : food.name
  if (blockedBy(text, p, food.has).length) return <AllergyNote text={text} tags={food.has} />
  return scanned && food.code ? <span className="block text-sm font-semibold">{food.has?.length ? 'We did not find your allergens in the data, but volunteers typed it in. Read the label.' : 'Its allergens are not listed here. Read the label.'}</span> : null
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
