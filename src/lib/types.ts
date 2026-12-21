export type Sex = 'male' | 'female'
export type Goal = 'lean' | 'hard'
export type Level = 'new' | 'beginner' | 'intermediate' | 'advanced'
export type Units = 'metric' | 'imperial'
export type Equipment = 'barbell' | 'dumbbells' | 'machines' | 'bodyweight'
export type Phone = 'iphone' | 'android' | 'other'
export type CalendarKind = 'google' | 'apple' | 'outlook' | 'none' | 'other'
export type RemindStyle = 'push' | 'calendar' | 'inapp' | 'off' | 'other'
export type RemindCount = 'morning' | 'workouts' | 'everything'
export type BodyFocus = 'upper' | 'lower' | 'both'
export type Activity = 'lifting' | 'running' | 'sports' | 'bodyweight' | 'classes' | 'other'

export interface Profile {
  sex: Sex
  age: number
  heightCm: number
  weightKg: number
  goal: Goal
  level: Level
  focus: BodyFocus
  daysPerWeek: number
  sessionMins: number
  activeNow: boolean
  activities: Activity[]
  activityOther: string
  activeDays: number
  activeWhich: number[] // 0 = Mon ... 6 = Sun, optional
  activeMins: number
  equipment: Equipment[]
  platesKg: number[]
  dumbbellsKg: number[]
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
  remindStyle: RemindStyle
  remindOther: string
  remindCount: RemindCount
}
