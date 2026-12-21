import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Profile, Units } from './lib/types'
import type { ConnectionResult, Target } from './lib/connect'
import type { ActivityLog, WeekOverride } from './lib/week'
import { migrateState } from './lib/migrate'

interface State {
  profile: Partial<Profile>
  step: number
  done: boolean
  units: Units
  unitsSet: boolean
  connections: Partial<Record<Target, ConnectionResult>>
  logs: ActivityLog[]
  weeks: Record<string, WeekOverride>
  setAnswer: <K extends keyof Profile>(k: K, v: Profile[K]) => void
  setStep: (n: number) => void
  finish: () => void
  setUnits: (u: Units) => void
  setConnection: (t: Target, r: ConnectionResult | undefined) => void
  addLog: (l: Omit<ActivityLog, 'id'>) => void
  removeLog: (id: string) => void
  saveWeek: (key: string, w: WeekOverride) => void
  reset: () => void
}

const initial = {
  profile: {} as Partial<Profile>,
  step: 0,
  done: false,
  units: 'metric' as Units,
  unitsSet: false,
  connections: {} as Partial<Record<Target, ConnectionResult>>,
  logs: [] as ActivityLog[],
  weeks: {} as Record<string, WeekOverride>,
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
      addLog: (l) => set((s) => ({ logs: [...s.logs, { ...l, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}` }] })),
      removeLog: (id) => set((s) => ({ logs: s.logs.filter((x) => x.id !== id) })),
      saveWeek: (key, w) => set((s) => ({ weeks: { ...s.weeks, [key]: w } })),
      reset: () => {
        set({ ...initial })
        localStorage.removeItem('muscle-app')
      },
    }),
    {
      name: 'muscle-app',
      version: 3,
      // keeps every saved answer when the app is updated (see lib/migrate.ts)
      migrate: (old, version) => migrateState(old, version) as unknown as State,
    },
  ),
)

export function isComplete(p: Partial<Profile>): p is Profile {
  return ['sex', 'age', 'heightCm', 'weightKg', 'goal', 'level', 'daysPerWeek'].every(
    (k) => p[k as keyof Profile] !== undefined,
  )
}
