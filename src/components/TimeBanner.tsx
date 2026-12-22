import { useStore } from '../store'
import { Button, Card } from './ui'
import { activeTimes, describeOverride, overrideState, shortDate, totalOf, type Times } from '../lib/timeset'
import { ymd } from '../lib/week'
import { buildIcs, downloadIcs } from '../lib/ics'
import { endDateEvent } from '../lib/reminders'

/**
 * Shows the times in use and any temporary change ("Busy week times until Jan 4"),
 * and asks what to do once a change has ended. No answer means the default.
 */
export function TimeBanner({ compact, short }: { compact?: boolean; /** a shorter version for one day, to fit their calendar */ short?: Times }) {
  const { profile, timeOverride, setTimeOverride, setAnswer } = useStore()
  const today = ymd(new Date())
  const state = overrideState(timeOverride, today)
  const t = activeTimes(profile, timeOverride, today)
  const set = setAnswer as (k: string, v: unknown) => void

  if (state === 'ended' && timeOverride) {
    const keep = () => {
      const k = timeOverride.times
      set('warmupMins', k.warmup); set('workoutMins', k.workout); set('cooldownMins', k.cooldown); set('sessionMins', totalOf(k))
      setTimeOverride(undefined)
    }
    return (
      <Card tone="hero">
        <p className="font-bold">Your changed times ended on {shortDate(timeOverride.until)}</p>
        <p className="mt-1 text-sm text-muted">Go back to your default, or keep these times? ({timeOverride.times.warmup} + {timeOverride.times.workout} + {timeOverride.times.cooldown} min). If you do nothing, your default applies.</p>
        <div className="mt-3 flex gap-2">
          <Button block onClick={() => setTimeOverride(undefined)}>Go back to default</Button>
          <Button block variant="secondary" onClick={keep}>Keep these times</Button>
        </div>
      </Card>
    )
  }
  if ((state === 'active' || state === 'upcoming') && timeOverride) {
    return (
      <Card tone="flat">
        <p className="font-semibold">{describeOverride(timeOverride)}{state === 'upcoming' ? ` (starts ${shortDate(timeOverride.from)})` : ''}</p>
        <p className="text-sm text-muted">Warm-up {timeOverride.times.warmup} · workout {timeOverride.times.workout} · cool-down {timeOverride.times.cooldown} min</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => setTimeOverride(undefined)}>Go back to default</Button>
          {!compact && profile.calendar !== 'none' && <Button variant="secondary" size="sm" icon="calendar" onClick={() => downloadIcs('muscle-app-times.ics', buildIcs([endDateEvent(timeOverride.until)]))}>Put the end date in my calendar</Button>}
        </div>
      </Card>
    )
  }
  if (short) return <p className="text-sm text-muted">Short version, to fit your calendar: warm-up {short.warmup} · workout {short.workout} · cool-down {short.cooldown} min</p>
  if (compact) return null
  return <p className="text-sm text-muted">Today: warm-up {t.warmup} · workout {t.workout} · cool-down {t.cooldown} min</p>
}
