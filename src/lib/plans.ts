import { goalsFor, tooLight } from './goals'
import { sizeUp } from './sportplan'
import type { Goal, Profile } from './types'

type P = Pick<Profile, 'age' | 'weightKg' | 'heightCm' | 'level' | 'goal'> & Partial<Profile>
export interface PlanInfo { who: string; /** what they have to do for it, so nobody picks it blind */ todo: string[] }
export const PLAN_INFO: Record<Goal, PlanInfo> = {
  hard: { who: 'You are skinny, or you eat a lot and the scale does not move.', todo: ['Eat more than you burn, every day.', 'Lift 2 to 6 days a week.', 'Weigh in on a few mornings a week.'] },
  max: { who: 'You want to get big and strong, and you can eat a lot.', todo: ['Eat the most of all our plans, with lots of carbs.', 'Lift hard, with all your sets.', 'Accept a little extra fat, and check your waist.'] },
  lean: { who: 'You want muscle and do not want to gain much fat.', todo: ['Eat a little more than you burn.', 'Be patient: the scale moves slowly.', 'Lift 2 to 6 days a week.'] },
  same: { who: 'You like your weight but want more muscle. Works best if you are new or coming back.', todo: ['Eat what you burn, with a lot of protein.', 'Lift 3 or 4 days a week.', 'Watch your waist and your lifts, not the scale.'] },
  cut: { who: 'You carry extra weight and want to lose fat without losing muscle.', todo: ['Eat a little less than you burn, with a lot of protein.', 'Lift 3 or 4 days a week, plus easy cardio.', 'Walk more, step by step.'] },
}
const BIG_BUT_YOUNG = 'You are still growing, and this gives steady muscle with enough food.'

export const bmiOf = (p: Pick<Profile, 'weightKg' | 'heightCm'>): number => p.weightKg / (p.heightCm / 100) ** 2
/** The weight range the CDC calls healthy for an adult of this height (BMI 18.5 to 24.9). */
export const healthyRange = (cm: number): [number, number] => [18.5, 24.9].map((b) => b * (cm / 100) ** 2) as [number, number]

/** The plan we would pick, and why. Their own goal always wins: this is only a badge on the list. */
export function bestPlan(p: P): { goal: Goal; why: string } {
  if (p.age < 18) return { goal: 'lean', why: BIG_BUT_YOUNG }
  const bmi = bmiOf(p), fresh = p.level === 'new' || p.level === 'beginner'
  if (bmi < 18.5) return { goal: 'hard', why: 'You weigh less than what is healthy for your height, so gaining comes first.' }
  if (bmi >= 30 && fresh) return { goal: 'cut', why: 'You weigh a lot for your height and you are new to lifting. You can lose fat and build muscle at the same time.' }
  const size = sizeUp(p)
  if (size && size.short > 5 && bmi < 27) return { goal: 'hard', why: 'Players of your position are usually heavier, so more food and more muscle help.' }
  if (bmi >= 27 && fresh) return { goal: 'same', why: 'You are new to lifting and have some weight to work with, so you can build muscle without gaining.' }
  return { goal: 'lean', why: 'Your weight is fine for your height, so slow and steady gains keep you lean.' }
}
export interface PlanRow extends PlanInfo { goal: Goal; best: boolean; now: boolean; /** why we do not offer it to them */ no?: string }
/** Every plan for their age, the one they use first. */
export function allPlans(p: P): PlanRow[] {
  const best = bestPlan(p).goal
  return goalsFor(p.age).map((goal) => ({ goal, ...PLAN_INFO[goal], best: goal === best, now: goal === p.goal, ...(goal === 'cut' && goal !== p.goal && tooLight(p) ? { no: 'You already weigh less than what is healthy for your height, so losing weight is not a plan we offer you. If you feel you must lose weight, please talk to a doctor.' } : {}) }))
    .sort((a, b) => Number(b.now) - Number(a.now))
}
