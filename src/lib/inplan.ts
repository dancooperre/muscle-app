import { EXERCISE_BY_ID, type Exercise } from '../data/exercises'
import { workWeek, type WorkSource } from './fullplan'
import { listOf } from './ownday'
import type { DDay } from './plandraft'
import type { Profile } from './types'
import { ymd, type DayPlan } from './week'

const known = (ids: readonly string[]): Exercise[] => [...new Set(ids)].map((id) => EXERCISE_BY_ID[id]).filter(Boolean)
const ofDay = (d: DDay | undefined): string[] => d?.blocks.filter((b) => b.part === 'workout').flatMap((b) => b.items.flatMap((x) => ('exId' in x ? [x.exId] : []))) ?? []

/** Every exercise of a usual week, each one once: from their own plan, or else from the app's. */
export function planLifts(p: Profile, s: WorkSource, today: Date): Exercise[] {
  return known(s.customPlan ? s.customPlan.days.flatMap(ofDay) : workWeek(p, s, undefined, ymd(today)).flatMap((d) => d.list.map((x) => x.exId)))
}
/** The picture for the workout of this day. `sure` is only true when the list of the day is already made, so we never name an exercise that is not in it. */
export function dayPicture(p: Profile, s: WorkSource, day: DayPlan, today: Date): { ex: Exercise; sure: boolean } | undefined {
  const made = known(s.sessions[day.date]?.exercises.map((x) => x.exId) ?? []), own = day.custom ? known(ofDay(listOf(s.customPlan, s.myWorkouts ?? [], day.custom))) : []
  if (made.length || own.length) return { ex: made[0] ?? own[0], sure: true }
  if (day.custom) return undefined
  const usual = workWeek(p, { ...s, customPlan: undefined }, undefined, ymd(today)).find((d) => d.name === day.name)
  const ex = known(usual?.list.map((x) => x.exId) ?? [])[0]
  return ex && { ex, sure: false }
}
