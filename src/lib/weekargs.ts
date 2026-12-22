import { customSchedule, type CustomPlan } from './plandraft'
import { isStarted, type SessionLog } from './session'
import type { Tuning } from './tuning'
import { movesForWeek, type ActivityLog, type WeekInput, type WeekOverride } from './week'

/** The saved things that shape a week. Every screen that plans a week goes through here, so they always agree. */
export interface WeekSource { logs: ActivityLog[]; weeks: Record<string, WeekOverride>; moves: Record<string, string>; sessions: Record<string, SessionLog>; customPlan?: CustomPlan; tuning?: Tuning }
export const weekArgs = (s: WeekSource, key: string): Pick<WeekInput, 'key' | 'logs' | 'rest' | 'moves' | 'customDays' | 'doneDates' | 'cardioAdj' | 'stepsAdj'> => ({
  key, logs: s.logs, rest: s.weeks[key]?.rest, moves: movesForWeek(s.moves, key), customDays: customSchedule(s.customPlan),
  cardioAdj: s.tuning?.cardio, stepsAdj: s.tuning?.steps,
  doneDates: Object.values(s.sessions).filter((x) => isStarted(x) && (x.no ?? 1) === 1).map((x) => x.date),
})
