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

/** What someone can choose now. A goal they already have always stays. */
export const openGoals = (p: Partial<Pick<Profile, 'age' | 'weightKg' | 'heightCm' | 'goal'>>): Goal[] => goalsFor(p.age).filter((g) => g !== 'cut' || p.goal === 'cut' || !tooLight(p))
/** Why a goal is closed for them, or nothing when it is open. Every goal is always named in the list of plans, so none can seem to be gone. */
export function closedWhy(g: Goal, p: Partial<Pick<Profile, 'age' | 'weightKg' | 'heightCm' | 'goal'>>): string | undefined {
  if (openGoals(p).includes(g)) return undefined
  if (goalsFor(p.age).includes(g)) return 'You already weigh less than what is healthy for your height, so losing weight is not a plan we offer you. If you feel you must lose weight, please talk to a doctor.'
  if (g === 'cut') return 'This plan opens at 18. You are still growing, and eating less can get in the way of that. Lifting, good meals and moving more build muscle at your age. Worried about your weight? A doctor can help you with a plan that is safe for you.'
  return `This plan opens at ${TEEN_GOALS.includes(g) ? 14 : 18}. You are still growing, so your body needs a little more food than it burns.`
}

/** Swaps a goal that does not fit the person's age for the closest one that does. */
export function withGoal<T extends Partial<Pick<Profile, 'goal' | 'age'>>>(p: T): T {
  return p.goal && !goalsFor(p.age).includes(p.goal) ? { ...p, goal: 'lean' } : p
}
