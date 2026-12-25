import { useState } from 'react'
import { moneyDue } from '../lib/prices'
import type { Profile } from '../lib/types'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import MoneyChips from './MoneyChips'
import { Card } from './ui'

/** Once a month, on the first Sunday: how is money for food? The card stays after the answer, so they see what it does. */
export default function MoneyCheck({ p }: { p: Profile }) {
  const money = useStore((s) => s.food.money), [due] = useState(() => moneyDue(ymd(new Date()), money))
  return due ? <Card help="money-check"><h2 className="text-lg font-bold leading-snug">How is money for food this month?</h2><p className="mt-1 text-sm text-muted">We ask once a month. It changes how cheap the meals are that we suggest, and it stays on this phone.</p><MoneyChips p={p} /></Card> : null
}
