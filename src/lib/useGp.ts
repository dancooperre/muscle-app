import { useStore } from '../store'
import type { Loadout } from './loading'
import type { GenProfile } from './program'
import { sportFocus, sportWork } from './sportplan'
import { volumeFor } from './season'
import type { Profile } from './types'
import { ymd } from './week'

/** What this person can do and load, for lists of exercises outside a workout. */
export function useGp(p: Profile): { gp: GenProfile; loadout: Loadout } {
  const units = useStore((s) => s.units)
  return {
    gp: { sex: p.sex, weightKg: p.weightKg, level: p.level, focus: sportFocus(p), equipment: p.equipment ?? [], gear: p.gear, injuries: p.injuries ?? [], sessionMins: p.sessionMins, work: sportWork(p), volume: volumeFor(p, ymd(new Date())) },
    loadout: { units, platesKg: p.platesKg ?? [], dumbbellsKg: p.dumbbellsKg ?? [], kettlebellsKg: p.kettlebellsKg ?? [] },
  }
}
