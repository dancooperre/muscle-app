export type Sex = 'male' | 'female'
/** hard = gain weight, lean = build muscle and stay lean, cut = build muscle and lose fat */
export type Goal = 'lean' | 'hard' | 'cut'
export type Level = 'new' | 'beginner' | 'intermediate' | 'advanced'
export type Units = 'metric' | 'imperial'
/** What an exercise needs. 'bodyweight' needs nothing, so everyone can do it. */
export type Equipment = 'barbell' | 'dumbbells' | 'machines' | 'cables' | 'bands' | 'kettlebells' | 'pullup' | 'bodyweight'
export type Phone = 'iphone' | 'android' | 'other'
export type CalendarKind = 'google' | 'apple' | 'outlook' | 'none' | 'other'
export type RemindMethod = 'push' | 'calendar' | 'inapp' | 'other' | 'off'
export type LiftOnTop = 'yes' | 'lighter' | 'no'
export type RemindCount = 'morning' | 'workouts' | 'everything'
export type BodyFocus = 'upper' | 'lower' | 'both'
export type Activity = 'lifting' | 'running' | 'sports' | 'bodyweight' | 'classes' | 'other'

export interface Profile {
  name: string
  sex: Sex
  age: number
  heightCm: number
  weightKg: number
  goal: Goal
  level: Level
  focus: BodyFocus
  daysPerWeek: number
  sessionMins: number
  /** minutes for warm-up, workout and cool-down (sessionMins is their total) */
  warmupMins: number
  workoutMins: number
  cooldownMins: number
  /** ask about these times every Sunday */
  checkTimes: boolean
  activeNow: boolean
  activities: Activity[]
  activityOther: string
  activeDays: number
  activeWhich: number[] // 0 = Mon ... 6 = Sun, optional
  activeMins: number
  liftOnTop: LiftOnTop
  equipment: Equipment[]
  platesKg: number[]
  dumbbellsKg: number[]
  kettlebellsKg: number[]
  injuries: string[]
  appetite: 'small' | 'normal' | 'big'
  meals: number
  budget: 'low' | 'medium' | 'high'
  dairyFree: boolean
  dislikes: string
  phone: Phone
  phoneOther: string
  calendar: CalendarKind
  calendarOther: string
  remindMethods: RemindMethod[]
  remindOther: string
  remindCount: RemindCount
}
