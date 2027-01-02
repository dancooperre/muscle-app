import { useStore } from '../store'
import { ownOn } from '../lib/ownday'
import { LinkButton } from './ui'

/** The way in to "Use my own workout" (pages/OwnDay.tsx), for one day. */
export default function OwnDayButton({ date, className }: { date: string; className?: string }) {
  const { planner, myWorkouts } = useStore()
  return <LinkButton to={`/day?d=${date}`} block icon="edit" data-help="ownday" className={className}>{ownOn(planner.own, myWorkouts, date) ? 'Change my own workout' : 'Use my own workout'}</LinkButton>
}
