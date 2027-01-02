import { saveLog, type Book } from './history'
import { finishSession, isStarted, type SessionLog } from './session'
import { groupsOfDay, type DayPlan } from './week'

/**
 * "Just in case it did not register" (Dan, December 30, 2026): the box in Today's list checks something off by hand.
 * A workout with logged sets is ended, the way Finish does. Without sets it becomes a log that counts as the planned workout.
 */
const logId = (date: string) => `tick-${date}`
/** Kept in planner.asked: the workout they ended with the box, so the box can open it again. */
export const endedKey = (date: string) => `tickend:${date}`
/** Kept in planner.asked: the protein goal, checked off by hand. */
export const proteinKey = (date: string) => `tickprotein:${date}`

export type Asked = Record<string, string>
export interface HandState { done: boolean; /** the box can take the check mark off again */ undo: boolean }

export function workoutState(b: Pick<Book, 'sessions' | 'logs'>, day: DayPlan, asked: Asked): HandState {
  const s = b.sessions[day.date], mine = b.logs.some((l) => l.id === logId(day.date))
  if (s?.finishedAt) return { done: true, undo: !!asked[endedKey(day.date)] }
  return { done: !!day.doneBy, undo: mine }
}

const hasSets = (s?: SessionLog) => isStarted(s) && !!s && s.exercises.some((e) => e.sets.length > 0)

export function tickWorkout(b: Book, day: DayPlan, asked: Asked, now: number): { book: Partial<Book>; asked: Asked; ended?: SessionLog } {
  const { date } = day, s = b.sessions[date], at = workoutState(b, day, asked)
  if (at.done) {
    if (!at.undo) return { book: {}, asked }
    if (!s?.finishedAt) return { book: saveLog(b, logId(date), undefined), asked }
    const rest = { ...asked }
    delete rest[endedKey(date)]
    return { book: { sessions: { ...b.sessions, [date]: { ...s, finishedAt: undefined } } }, asked: rest }
  }
  if (s && hasSets(s)) {
    const ended = finishSession(s, now)
    return { book: { sessions: { ...b.sessions, [date]: ended } }, asked: { ...asked, [endedKey(date)]: date }, ended }
  }
  const log = { date, activity: 'Lifting', feel: 'okay' as const, adjust: false, lift: { what: day.label ?? day.focus, groups: groupsOfDay(day), counts: true } }
  return { book: saveLog(b, logId(date), log), asked }
}
