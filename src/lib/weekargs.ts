import { isAbs } from './abs'
import { isRecovery } from './recovery'
import { customSchedule, type CustomPlan } from './plandraft'
import { isStarted, type SessionLog } from './session'
import { holidaysOff, type HolidayPrefs } from './holidays'
import type { SavedWorkout } from './myworkouts'
import { ownWeek, type OwnDays } from './ownday'
import type { Tuning } from './tuning'
import { movesForWeek, type ActivityLog, type WeekInput, type WeekOverride } from './week'

/** The saved things that shape a week. Every screen that plans a week goes through here, so they always agree. A quick ab workout or recovery never shapes it. */
export interface WeekSource { logs: ActivityLog[]; weeks: Record<string, WeekOverride>; moves: Record<string, string>; sessions: Record<string, SessionLog>; customPlan?: CustomPlan; tuning?: Tuning; planner?: { holidays?: HolidayPrefs; own?: OwnDays }; myWorkouts?: SavedWorkout[] }
export const weekArgs = (s: WeekSource, key: string): Pick<WeekInput, 'key' | 'logs' | 'rest' | 'moves' | 'customDays' | 'doneDates' | 'cardioAdj' | 'stepsAdj' | 'holidays' | 'own' | 'ownRest'> => ({
  ...ownWeek(s.planner?.own, s.myWorkouts ?? [], key),
  key, logs: s.logs.filter((l) => !isAbs(l) && !isRecovery(l)), rest: s.weeks[key]?.rest, moves: movesForWeek(s.moves, key), customDays: customSchedule(s.customPlan),
  cardioAdj: s.tuning?.cardio, stepsAdj: s.tuning?.steps, holidays: holidaysOff(key, s.planner?.holidays),
  doneDates: Object.values(s.sessions).filter((x) => isStarted(x) && (x.no ?? 1) === 1).map((x) => x.date),
})
