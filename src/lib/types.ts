import type { AllergenId } from './allergens'
import type { GearId } from '../data/gear'
import type { SportPick } from './sportplan'
export type Sex = 'male' | 'female'
/** hard = gain weight, lean = build muscle and stay lean, cut = build muscle and lose fat, same = gain muscle at the same weight */
export type Goal = 'lean' | 'hard' | 'cut' | 'max' | 'same'
export type Level = 'new' | 'beginner' | 'intermediate' | 'advanced'
export type Units = 'metric' | 'imperial'
/** What an exercise needs. 'bodyweight' needs nothing, so everyone can do it. */
export type Equipment = 'barbell' | 'dumbbells' | 'machines' | 'cables' | 'bands' | 'kettlebells' | 'pullup' | 'bodyweight'
export type Phone = 'iphone' | 'android' | 'other'
export type CalendarKind = 'google' | 'apple' | 'outlook' | 'none' | 'other'
export type RemindMethod = 'push' | 'calendar' | 'inapp' | 'other' | 'off'
export type RemindCount = 'morning' | 'workouts' | 'everything'
export type BodyFocus = 'upper' | 'lower' | 'both'
export type Activity = 'lifting' | 'running' | 'sports' | 'bodyweight' | 'classes' | 'other'

export type TrainTime = 'morning' | 'afternoon' | 'evening' | 'night' | 'any'

export interface Profile {
  name: string
  sex: Sex
  /** YYYY-MM-DD, only on this phone. Missing for people who typed their age before we asked. */
  birth: string
  /** whole years, kept up to date from the birth date when there is one */
  age: number
  heightCm: number
  weightKg: number
  goal: Goal
  level: Level
  focus: BodyFocus
  daysPerWeek: number
  /** when they like to train; 'any' means they don't care. Not there yet counts as any time. */
  trainTimes?: TrainTime[]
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
  /** their sport and position. null means they skipped the question. */
  sport?: SportPick | null
  equipment: Equipment[]
  /** the detailed equipment list. Missing for people who only answered the older, shorter question. */
  gear: GearId[]
  /** where they train */
  trainAt: 'gym' | 'home' | 'both'
  /** running weights: saved for later, nothing is planned with them yet */
  vestKg: number
  ankleKg: number
  /** days they can usually work out (0 = Mon). Missing means any day. */
  availableDays: number[]
  platesKg: number[]
  dumbbellsKg: number[]
  kettlebellsKg: number[]
  injuries: string[]
  appetite: 'small' | 'normal' | 'big'
  meals: number
  budget: 'low' | 'medium' | 'high'
  /** under 18: they use protein powder. Under 14 a parent said it is OK first. Never asked = undefined, and false is a no. */
  teenPowder?: boolean
  /** how they eat. Never asked = undefined */
  eats?: import('./diet').Eats
  dairyFree: boolean
  dislikes: string
  /** most foods, or only some: the meal plan then stays with `foodsLiked` (ids of data/tastes.ts). Never asked = undefined */
  tastes?: 'most' | 'some'
  foodsLiked?: string[]
  /** food allergies they ticked. Not there yet means we never asked, and [] means none. */
  allergies?: AllergenId[]
  /** other allergies, in their own words */
  allergyOther?: string
  phone: Phone
  phoneOther: string
  calendar: CalendarKind
  calendarOther: string
  remindMethods: RemindMethod[]
  remindOther: string
  remindCount: RemindCount
}
