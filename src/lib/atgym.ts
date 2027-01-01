import { dayCap, extrasOn } from './another'
import { weekDays } from './daytarget'
import { isStarted, type SessionLog } from './session'
import type { Profile } from './types'
import { parseYmd, weekKey } from './week'

/**
 * "I'm at the gym" (Dan, January 1, 2027): one tap opens today's workout ready to start. No location, no account, every age.
 * `/workout?go=1` does it, and src/pages/Workout.tsx follows this answer.
 */
export type GymGo =
  | { do: 'resume'; no: number } // one is going: straight back into gym mode
  | { do: 'start'; no: number } // the start screen of today's workout, or of an extra one on a rest day
  | { do: 'look'; done: boolean } // nothing to start without asking: the Workout tab shows what there is

type Source = Parameters<typeof weekDays>[0] & { sessions: Record<string, SessionLog> }

export function atGym(s: Source, p: Profile, date: string): GymGo {
  const main = s.sessions[date], extras = extrasOn(s.sessions, date).filter(isStarted)
  const going = [...extras, ...(isStarted(main) ? [main] : [])].find((x) => !x.finishedAt)
  if (going) return { do: 'resume', no: going.no ?? 1 }
  const { days } = weekDays(s, p, weekKey(parseYmd(date)), date), day = days.find((d) => d.date === date)
  const done = isStarted(main) || !!day?.doneBy || extras.length > 0
  // a holiday asks first, and under 14 a workout on a rest day moves the next one, so that is asked too
  const extra = day?.focus === 'Rest', ask = extra && (!!day.holiday || dayCap(p) < 2 || days.every((d) => d.focus === 'Rest'))
  const no = extra ? 2 : 1, draft = s.sessions[extra ? `${date}#2` : date]
  if (!day || done || ask || (draft && !draft.exercises.length)) return { do: 'look', done }
  return { do: 'start', no }
}
/** People who only train at home are never told that they are at a gym. */
export const gymLabel = (p: Pick<Profile, 'trainAt'>): string => (p.trainAt === 'home' ? 'Start workout' : "I'm at the gym")
