export type Sex = 'male' | 'female'
export type Goal = 'lean' | 'hard'
export type Level = 'new' | 'beginner' | 'intermediate' | 'advanced'
export type Units = 'metric' | 'imperial'
export type Equipment = 'barbell' | 'dumbbells' | 'machines' | 'bodyweight'
export type Phone = 'iphone' | 'android' | 'other'
export type CalendarKind = 'google' | 'apple' | 'outlook' | 'none'
export type RemindStyle = 'push' | 'calendar' | 'inapp' | 'off'
export type RemindCount = 'morning' | 'workouts' | 'everything'

export interface Profile {
  sex: Sex
  age: number
  heightCm: number
  weightKg: number
  goal: Goal
  level: Level
  daysPerWeek: number
  sessionMins: number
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
  calendar: CalendarKind
  remindStyle: RemindStyle
  remindCount: RemindCount
}
