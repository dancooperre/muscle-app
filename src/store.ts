import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Profile, Units } from './lib/types'
import type { ConnectionResult, Target } from './lib/connect'

interface State {
  profile: Partial<Profile>
  step: number
  done: boolean
  units: Units
  unitsSet: boolean
  connections: Partial<Record<Target, ConnectionResult>>
  setAnswer: <K extends keyof Profile>(k: K, v: Profile[K]) => void
  setStep: (n: number) => void
  finish: () => void
  setUnits: (u: Units) => void
  setConnection: (t: Target, r: ConnectionResult | undefined) => void
  reset: () => void
}

const initial = {
  profile: {} as Partial<Profile>,
  step: 0,
  done: false,
  units: 'metric' as Units,
  unitsSet: false,
  connections: {} as Partial<Record<Target, ConnectionResult>>,
}

// zustand persist writes to localStorage synchronously on every state change.
export const useStore = create<State>()(
  persist(
    (set) => ({
      ...initial,
      setAnswer: (k, v) => set((s) => ({ profile: { ...s.profile, [k]: v } })),
      setStep: (step) => set({ step }),
      finish: () => set({ done: true, step: 0 }),
      setUnits: (units) => set({ units, unitsSet: true }),
      setConnection: (t, r) =>
        set((s) => {
          const connections = { ...s.connections }
          if (r) connections[t] = r
          else delete connections[t]
          return { connections }
        }),
      reset: () => {
        set({ ...initial })
        localStorage.removeItem('muscle-app')
      },
    }),
    {
      name: 'muscle-app',
      version: 2,
      // v1 -> v2: new first quiz question (units), new fields. Keep every saved answer.
      migrate: (old, version) => {
        const s = (old ?? {}) as Record<string, unknown>
        if (version < 2) {
          s.unitsSet = !!s.done
          s.connections = {}
          if (!s.done) s.step = 0
        }
        return s as unknown as State
      },
    },
  ),
)

export function isComplete(p: Partial<Profile>): p is Profile {
  return ['sex', 'age', 'heightCm', 'weightKg', 'goal', 'level', 'daysPerWeek'].every(
    (k) => p[k as keyof Profile] !== undefined,
  )
}
