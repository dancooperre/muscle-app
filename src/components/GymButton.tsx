import { atGym, gymLabel } from '../lib/atgym'
import { unlockAudio } from '../lib/audio'
import type { Profile } from '../lib/types'
import { useStore } from '../store'
import { LinkButton } from './ui'

/** The one button for today's workout on Plan: ready to start, back into it, or a look at what they did. */
export default function GymButton({ p, date, rest }: { p: Profile; date: string; /** a rest day with cardio or sport: a quieter button for an extra workout */ rest?: boolean }) {
  const s = useStore(), go = atGym(s, p, date)
  if (go.do === 'look') return rest ? null : <div className="clear-both pt-4"><LinkButton to="/workout" size="lg" block icon={go.done ? 'check' : 'workout'}>{go.done ? 'See what I did' : 'See the workout'}</LinkButton></div>
  return (
    <div className="clear-both grid gap-1 pt-4">
      <LinkButton to="/workout?go=1" onClick={() => unlockAudio()} variant={rest ? 'secondary' : 'primary'} size={rest ? 'md' : 'lg'} block icon="bolt">{go.do === 'resume' ? 'Keep going' : gymLabel(p)}</LinkButton>
      {go.do === 'start' && (rest ? <p className="text-sm text-muted">Want to lift too? This is an extra workout, and your week stays the same.</p> : <LinkButton to="/workout" variant="ghost" size="sm" block>See the workout first</LinkButton>)}
    </div>
  )
}
