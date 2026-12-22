import { awayFor, workoutDates } from '../lib/milestones'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import { Card } from './ui'

/** After 2 weeks or more away. Coming back is worth as much as any badge. */
export default function WelcomeBack() {
  const { sessions, logs } = useStore()
  if (awayFor({ sessions, logs }, ymd(new Date())) === undefined) return null
  const n = workoutDates({ sessions, logs }).length
  return (
    <Card tone="hero">
      <h2 className="font-bold">Good to see you again</h2>
      <p className="mt-1 text-sm">{n === 1 ? 'Your first workout still counts.' : `All ${n.toLocaleString()} of your workouts still count.`} Start with an easy one, and make it lighter if it feels heavy.</p>
    </Card>
  )
}
