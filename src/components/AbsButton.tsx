import { useNavigate } from 'react-router-dom'
import { ROUNDS } from '../lib/abs'
import { unlockAudio } from '../lib/audio'
import { useStore } from '../store'
import { Button, Card, LinkButton } from './ui'

/** One tap and it starts. The tap also lets the phone play the beeps. */
export function AbsButton({ size = 'md', label = 'Quick abs' }: { size?: 'sm' | 'md'; label?: string }) {
  const go = useNavigate(), left = useStore((s) => !!s.abs)
  return <Button variant="secondary" size={size} block icon="bolt" onClick={() => { unlockAudio(); go('/abs', { state: { go: true } }) }}>{left ? 'Go on with abs' : label}</Button>
}

/** On the Workout tab, on every day of the week. */
export function AbsCard() {
  return (
    <Card help="abs">
      <AbsButton label={`Quick ab workout, ${ROUNDS} rounds`} />
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3">
        <p className="min-w-0 flex-1 basis-40 text-sm text-muted">No equipment, any time. Starts the one that fits you best today.</p>
        <LinkButton to="/abs" size="sm" variant="ghost">See all options</LinkButton>
      </div>
    </Card>
  )
}

/** Next to it: rest days and days that feel off (Dan, December 30, 2026). */
export function RecoveryCard() {
  const left = useStore((s) => !!s.recovery)
  return (
    <Card help="recovery">
      <LinkButton to="/recovery" block icon="moon">{left ? 'Go on with recovery' : 'Recovery and stretching'}</LinkButton>
      <p className="mt-2 text-sm text-muted">For a rest day, or when something feels off. Picked from what you trained lately.</p>
    </Card>
  )
}
