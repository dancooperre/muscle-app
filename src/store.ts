import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Profile, Units } from './lib/types'

interface State {
  profile: Partial<Profile>
  step: number
  done: boolean
  units: Units
  setAnswer: <K extends keyof Profile>(k: K, v: Profile[K]) => void
  setStep: (n: number) => void
  finish: () => void
  setUnits: (u: Units) => void
  reset: () => void
}

const initial = { profile: {} as Partial<Profile>, step: 0, done: false, units: 'metric' as Units }

// zustand persist writes to localStorage synchronously on every state change.
export const useStore = create<State>()(
  persist(
    (set) => ({
      ...initial,
      setAnswer: (k, v) => set((s) => ({ profile: { ...s.profile, [k]: v } })),
      setStep: (step) => set({ step }),
      finish: () => set({ done: true, step: 0 }),
      setUnits: (units) => set({ units }),
      reset: () => {
        set({ ...initial })
        localStorage.removeItem('muscle-app')
      },
    }),
    { name: 'muscle-app', version: 1 },
  ),
)

export function isComplete(p: Partial<Profile>): p is Profile {
  return ['sex', 'age', 'heightCm', 'weightKg', 'goal', 'level', 'daysPerWeek'].every(
    (k) => p[k as keyof Profile] !== undefined,
  )
}
