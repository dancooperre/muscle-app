import { useNavigate } from 'react-router-dom'
import { ABS_MINS } from '../lib/abs'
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
  const mins = useStore((s) => s.prefs.abs?.mins ?? ABS_MINS[0])
  return (
    <Card help="abs">
      <AbsButton label={`Quick ab workout, ${mins} min`} />
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3">
        <p className="min-w-0 flex-1 basis-40 text-sm text-muted">No equipment, any time. It starts right away.</p>
        <LinkButton to="/abs" size="sm" variant="ghost">All ab workouts</LinkButton>
      </div>
    </Card>
  )
}
