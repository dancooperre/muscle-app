import { useStore } from '../store'
import type { Loadout } from './loading'
import type { GenProfile } from './program'
import { sportWork } from './sportplan'
import type { Profile } from './types'

/** What this person can do and load, for lists of exercises outside a workout. */
export function useGp(p: Profile): { gp: GenProfile; loadout: Loadout } {
  const units = useStore((s) => s.units)
  return {
    gp: { sex: p.sex, weightKg: p.weightKg, level: p.level, focus: p.focus, equipment: p.equipment ?? [], gear: p.gear, injuries: p.injuries ?? [], sessionMins: p.sessionMins, work: sportWork(p) },
    loadout: { units, platesKg: p.platesKg ?? [], dumbbellsKg: p.dumbbellsKg ?? [], kettlebellsKg: p.kettlebellsKg ?? [] },
  }
}
