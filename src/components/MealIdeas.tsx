import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { mealsOfTheDay, pickMeals } from '../lib/library'
import type { Profile } from '../lib/types'
import { useStore } from '../store'
import { DishCard, DishGrid, useLibrary } from './Dish'
import { LinkButton, SectionTitle } from './ui'

/** Four meals on the Eat tab, other ones every day. */
export default function MealIdeas({ p, hide }: { p: Profile; hide: boolean }) {
  const lib = useLibrary(), food = useStore((s) => s.food), nav = useNavigate()
  const { likes, hidden, ideas, prices, money } = food
  const [first] = useState(likes) // a new star does not shuffle the cards while they look
  const list = useMemo(() => (lib ? mealsOfTheDay(pickMeals(lib.meals, p, { likes: first, hidden, ideas, prices, money }).filter((m) => !m.side), new Date().getDate()) : []), [lib, p, first, hidden, ideas, prices, money])
  if (lib && !list.length) return null
  return (
    <div data-help="meals">
      <SectionTitle>Meal ideas</SectionTitle>
      {lib ? <DishGrid label="Meal ideas for today">{list.map((m) => <DishCard key={m.id} d={m} hide={hide} onOpen={() => nav(`/meals?r=${m.id}`)} onHide={() => {}} />)}</DishGrid> : <p className="text-sm text-muted">Loading meals.</p>}
      <LinkButton to="/meals" block className="mt-3">See all meals</LinkButton>
    </div>
  )
}
