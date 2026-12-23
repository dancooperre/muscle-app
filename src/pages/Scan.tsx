import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import FoodSheet from '../components/FoodSheet'
import ScanFood from '../components/ScanFood'
import TeenFood from '../components/TeenFood'
import { LinkButton, Screen } from '../components/ui'
import type { Food } from '../data/foods'
import type { Profile } from '../lib/types'
import { useEat } from '../lib/useEat'
import { isComplete, useStore } from '../store'

export default function Scan() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <Scanner p={profile} /> : <Navigate to="/quiz" replace />
}

function Scanner({ p }: { p: Profile }) {
  const { date, hide, minor } = useEat(p)
  const nav = useNavigate()
  const [open, setOpen] = useState<Food>(), [said, setSaid] = useState<string>()
  return (
    <Screen title="Scan a food" action={minor ? <LinkButton to="/eat" size="sm" icon="back">Eat</LinkButton> : <LinkButton to="/log" size="sm" icon="back">Log</LinkButton>}>
      <ScanFood hide={hide} said={said} onFood={(f) => { setSaid(undefined); setOpen(f) }} onRecipe={(r) => nav('/recipes', { state: { shared: r } })} />
      {open && minor && <TeenFood food={open} p={p} date={date} onClose={() => setOpen(undefined)} />}
      {open && !minor && <FoodSheet food={open} p={p} date={date} hide={hide} onClose={() => setOpen(undefined)} onAdded={(f) => setSaid(`${f.name} added.`)} />}
    </Screen>
  )
}
