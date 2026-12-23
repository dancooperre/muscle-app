import { useState } from 'react'
import { useStore } from '../store'
import { ymd } from '../lib/week'
import BirthField from './BirthField'
import { toast } from '../lib/toast'
import { Button, Card, LinkButton, Why } from './ui'

const NEWS = {
  14: 'You can now pick "Gain weight" or "Max bulk" as your goal.',
  18: 'The adult goals, food logging, the food score and creatine are open to you now. Your daily calories may have moved a little, because adult plans add more.',
}
/** People from before we asked get the question once. And the day they turn 14 or 18, what opened up. */
export default function BirthdayCard() {
  const { profile, grown, clearGrown, setBirth, planner, setPlanner } = useStore()
  const [birth, setNew] = useState<string>()
  if (grown) return (
    <Card tone="hero">
      <h2 className="font-bold">You are {grown} now. Happy birthday!</h2>
      <p className="mt-1 text-sm">{NEWS[grown]}</p>
      <div className="mt-3 flex flex-wrap gap-2"><LinkButton to="/quiz?edit=goal" variant="primary" size="sm" onClick={clearGrown}>See my goals</LinkButton><Button size="sm" variant="secondary" onClick={clearGrown}>Got it</Button></div>
    </Card>
  )
  if (profile.birth || planner.asked.birth) return null
  return (
    <Card>
      <h2 className="font-bold">When were you born?</h2>
      <p className="mb-3 mt-1 text-sm text-muted">Then your plan keeps up with your age by itself. It stays on your phone.</p>
      <BirthField onChange={setNew} />
      <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" disabled={!birth} onClick={() => { if (birth) { setBirth(birth); toast('Birth date saved') } }}>Save</Button><Button size="sm" variant="ghost" onClick={() => setPlanner((x) => ({ asked: { ...x.asked, birth: ymd(new Date()) } }))}>Not now</Button></div>
      <Why>Calories, goals and some foods and supplements depend on your age. We work out your age on your phone and never send your birth date anywhere. You can add or change it later under Your answers.</Why>
    </Card>
  )
}
