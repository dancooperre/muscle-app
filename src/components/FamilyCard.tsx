import { listed } from '../lib/allergens'
import { useStore } from '../store'
import { Card, LinkButton } from './ui'

/** Who eats along, on the meal plan. */
export default function FamilyCard() {
  const people = useStore((s) => s.food.family?.people) ?? []
  return (
    <Card help="family">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1 basis-40"><h2 className="text-lg font-bold leading-snug">{people.length ? 'Dinner together' : 'Cooking for more people?'}</h2><p className="mt-1 break-words text-sm text-muted">{people.length ? `With ${listed(people.map((x) => x.name))}. Every shared dinner fits everyone.` : 'Add your family, and dinners fit everyone, with one shopping list.'}</p></div>
        <LinkButton to="/family" size="sm" variant="secondary">{people.length ? 'Change' : 'Add people'}</LinkButton>
      </div>
    </Card>
  )
}
