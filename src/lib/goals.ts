import type { Goal, Profile } from './types'

export const GOALS: Goal[] = ['hard', 'max', 'lean', 'same', 'cut']
const TEEN_GOALS: Goal[] = ['hard', 'max', 'lean']

/** The goals a person can pick. Under 18 there is no fat-loss or same-weight plan, because a growing body should gain, and under 14 nothing but steady growth. */
export function goalsFor(age?: number): Goal[] {
  if (age === undefined || age >= 18) return GOALS
  return age >= 14 ? TEEN_GOALS : ['lean']
}

/** Below the healthy weight range for their height: losing fat is not a plan to offer. Only for adults, because children use other charts. */
export const tooLight = (p: Partial<Pick<Profile, 'age' | 'weightKg' | 'heightCm'>>): boolean =>
  (p.age ?? 0) >= 18 && !!p.weightKg && !!p.heightCm && p.weightKg / (p.heightCm / 100) ** 2 < 18.5

/** Swaps a goal that does not fit the person's age for the closest one that does. */
export function withGoal<T extends Partial<Pick<Profile, 'goal' | 'age'>>>(p: T): T {
  return p.goal && !goalsFor(p.age).includes(p.goal) ? { ...p, goal: 'lean' } : p
}
